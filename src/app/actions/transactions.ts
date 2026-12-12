"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { AccessError, requireActiveMember } from "@/lib/dal";
import { type Allocation, parseAllocations } from "@/lib/allocations";
import { centsToDecimalString, dateFromInput, dateToInput, toCents } from "@/lib/money";
import { usableWhere } from "@/services/catalog";
import { canEditTransaction } from "@/services/transactions";
import { type Messages, translateError, translateFieldErrors } from "@/i18n";
import { getT } from "@/i18n/server";
import {
  transactionSchema,
  type TransactionFormState,
  type TransactionFormValues,
} from "@/lib/validations/transaction";


function readValues(formData: FormData): TransactionFormValues {
  const allocations: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("alloc_")) allocations[key.slice(6)] = String(value);
  }
  return {
    type: String(formData.get("type") ?? ""),
    scope: String(formData.get("scope") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    transactionDate: String(formData.get("transactionDate") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    description: String(formData.get("description") ?? ""),
    paymentMethodId: String(formData.get("paymentMethodId") ?? ""),
    counterparty: String(formData.get("counterparty") ?? ""),
    distribute: formData.get("distribute") === "on",
    allocations,
  };
}

/**
 * Valida el formulario y las reglas que dependen de la base de datos
 * (categoría de la familia, integrantes válidos, suma del reparto).
 */
async function validate(values: TransactionFormValues, familyId: string, userId: string, t: Messages) {
  const parsed = transactionSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: { errors: translateFieldErrors(t, z.flattenError(parsed.error).fieldErrors), values } as TransactionFormState,
    };
  }
  const data = parsed.data;
  const fail = (field: keyof TransactionFormValues | "allocations", msg: string) => ({
    error: { errors: { [field]: [msg] }, values } as TransactionFormState,
  });

  if (data.categoryId) {
    // De la familia o personal del usuario; nunca personal de otro integrante.
    const cat = await prisma.category.findFirst({
      where: { id: data.categoryId, ...usableWhere(familyId, userId) },
      select: { type: true },
    });
    if (!cat) return fail("categoryId", t.errors.catInvalid);
    if (cat.type !== data.type) {
      return fail("categoryId", cat.type === "INCOME" ? t.errors.catIsIncome : t.errors.catIsExpense);
    }
  }

  if (data.paymentMethodId) {
    const pm = await prisma.paymentMethod.findFirst({
      where: { id: data.paymentMethodId, ...usableWhere(familyId, userId) },
      select: { id: true },
    });
    if (!pm) return fail("paymentMethodId", t.errors.pmInvalid);
  }

  // El reparto solo existe en movimientos compartidos y es opcional.
  let allocations: Allocation[] = [];
  if (data.scope === "SHARED" && data.distribute) {
    const parsedAlloc = parseAllocations(values.allocations, data.amount);
    if (!parsedAlloc.ok) {
      const e = parsedAlloc.error;
      if (e.code !== "allocMismatch") return fail("allocations", t.errors[e.code]);
      const diff = e.totalCents - e.sumCents;
      return fail(
        "allocations",
        t.tx.allocMismatch(
          centsToDecimalString(e.sumCents),
          centsToDecimalString(e.totalCents),
          centsToDecimalString(Math.abs(diff)),
          diff > 0,
        ),
      );
    }
    allocations = parsedAlloc.allocations;

    const validMembers = await prisma.familyMember.count({
      where: { familyId, userId: { in: allocations.map((a) => a.userId) } },
    });
    if (validMembers !== allocations.length) return fail("allocations", t.errors.allocOutsider);
  } else {
    allocations = [];
  }

  return { data, allocations };
}

// ───────────── Crear ─────────────

export async function createTransaction(_s: TransactionFormState, formData: FormData): Promise<TransactionFormState> {
  let ctx;
  try {
    ctx = await requireActiveMember();
  } catch (e) {
    if (e instanceof AccessError) return { message: translateError((await getT()).t, e.message) };
    throw e;
  }
  const { user, familyId } = ctx;
  const { t } = await getT();
  const values = readValues(formData);
  const result = await validate(values, familyId, user.id, t);
  if ("error" in result) return result.error;
  const { data, allocations } = result;

  await prisma.$transaction(async (tx) => {
    const t = await tx.transaction.create({
      data: {
        familyId,
        createdById: user.id,
        // Individual: pertenece a quien lo registra. Compartido: a la familia.
        ownerUserId: data.scope === "INDIVIDUAL" ? user.id : null,
        categoryId: data.categoryId,
        paymentMethodId: data.paymentMethodId,
        counterparty: data.counterparty,
        type: data.type,
        scope: data.scope,
        amount: centsToDecimalString(data.amount),
        description: data.description,
        transactionDate: dateFromInput(data.transactionDate),
        allocations: {
          create: allocations.map((a) => ({ userId: a.userId, amount: centsToDecimalString(a.cents) })),
        },
      },
      select: { id: true },
    });
    await audit(tx, {
      familyId,
      actorId: user.id,
      action: "TRANSACTION_CREATED",
      entityType: "Transaction",
      entityId: t.id,
      details: {
        type: data.type,
        scope: data.scope,
        amount: centsToDecimalString(data.amount),
        transactionDate: data.transactionDate,
        allocations: allocations.length,
      },
    });
  });

  revalidatePath("/panel", "layout");
  redirect(`/panel/movimientos?mes=${data.transactionDate.slice(0, 7)}&ok=creado`);
}

// ───────────── Editar ─────────────

export async function updateTransaction(
  transactionId: string,
  _s: TransactionFormState,
  formData: FormData,
): Promise<TransactionFormState> {
  let ctx;
  try {
    ctx = await requireActiveMember();
  } catch (e) {
    if (e instanceof AccessError) return { message: translateError((await getT()).t, e.message) };
    throw e;
  }
  const { user, familyId } = ctx;

  const current = await prisma.transaction.findFirst({
    where: { id: transactionId, familyId, deletedAt: null },
    include: { allocations: true, deletionRequests: { where: { status: "PENDING" }, select: { id: true } } },
  });
  if (!current || !canEditTransaction(current, user.id)) {
    return { message: (await getT()).t.errors.txNoPermission };
  }
  if (current.deletionRequests.length > 0) {
    return { message: (await getT()).t.errors.txPendingDeletion };
  }

  const { t } = await getT();
  const values = readValues(formData);
  values.scope = current.scope; // el alcance no se cambia al editar
  const result = await validate(values, familyId, user.id, t);
  if ("error" in result) return result.error;
  const { data, allocations } = result;

  const before = {
    type: current.type,
    amount: current.amount.toFixed(2),
    transactionDate: dateToInput(current.transactionDate),
    categoryId: current.categoryId,
    description: current.description,
    paymentMethodId: current.paymentMethodId,
    counterparty: current.counterparty,
    allocations: current.allocations.map((a) => ({ userId: a.userId, amount: a.amount.toFixed(2) })),
  };
  const after = {
    type: data.type,
    amount: centsToDecimalString(data.amount),
    transactionDate: data.transactionDate,
    categoryId: data.categoryId,
    description: data.description,
    paymentMethodId: data.paymentMethodId,
    counterparty: data.counterparty,
    allocations: allocations.map((a) => ({ userId: a.userId, amount: centsToDecimalString(a.cents) })),
  };

  // Compara en centavos para que "12.5" y "12.50" cuenten como iguales.
  const normalize = (s: typeof before) =>
    JSON.stringify({
      ...s,
      amount: toCents(s.amount),
      allocations: s.allocations.map((a) => `${a.userId}:${toCents(a.amount)}`).sort(),
    });
  const unchanged = normalize(before) === normalize(after);

  if (!unchanged) {
    // Movimiento y reparto se guardan juntos: el total y la suma siempre coinciden.
    await prisma.$transaction(async (tx) => {
      await tx.transaction.update({
        where: { id: current.id },
        data: {
          type: data.type,
          amount: after.amount,
          transactionDate: dateFromInput(data.transactionDate),
          categoryId: data.categoryId,
          description: data.description,
          paymentMethodId: data.paymentMethodId,
          counterparty: data.counterparty,
        },
      });
      await tx.transactionAllocation.deleteMany({ where: { transactionId: current.id } });
      if (allocations.length) {
        await tx.transactionAllocation.createMany({
          data: allocations.map((a) => ({
            transactionId: current.id,
            userId: a.userId,
            amount: centsToDecimalString(a.cents),
          })),
        });
      }
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "TRANSACTION_UPDATED",
        entityType: "Transaction",
        entityId: current.id,
        details: { before, after },
      });
    });
  }

  revalidatePath("/panel", "layout");
  redirect(`/panel/movimientos?mes=${data.transactionDate.slice(0, 7)}&ok=${unchanged ? "sin-cambios" : "editado"}`);
}
