"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { canCreateIn, canManage, parentError } from "@/lib/catalog-rules";
import { AccessError, requireActiveMember } from "@/lib/dal";
import { translateError, translateFieldErrors } from "@/i18n";
import { getT } from "@/i18n/server";
import type { FormState } from "@/lib/validations/family";

// Categorías y métodos de pago.
// - De la familia: los crean, renombran y borran los padres.
// - Personales: cada integrante gestiona los suyos y nadie más los ve.

const nameField = z.string().trim().min(2, "min2").max(40, "max40");
const scopeField = z.enum(["family", "personal"], "chooseScope");
const createCategorySchema = z.object({
  name: nameField,
  type: z.enum(["INCOME", "EXPENSE"], "chooseType"),
  scope: scopeField,
  parentId: z.string().trim().transform((s) => s || null),
});
const createMethodSchema = z.object({ name: nameField, scope: scopeField });
const renameSchema = z.object({ id: z.string().min(1), name: nameField });

async function guarded(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AccessError) return { message: translateError((await getT()).t, e.message) };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { message: (await getT()).t.errors.duplicateName };
    }
    throw e;
  }
}

async function actor() {
  const { user, membership, familyId } = await requireActiveMember();
  return { user, familyId, me: { userId: user.id, role: membership.role } };
}

function done(msg: string): FormState {
  revalidatePath("/panel", "layout");
  return { success: msg };
}

// ───────────── Categorías ─────────────

export async function createCategory(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId, me } = await actor();
    const values = {
      name: String(formData.get("name") ?? ""),
      type: String(formData.get("type") ?? "EXPENSE"),
      scope: String(formData.get("scope") ?? "personal"),
      parentId: String(formData.get("parentId") ?? ""),
    };
    const parsed = createCategorySchema.safeParse(values);
    if (!parsed.success) return { errors: translateFieldErrors((await getT()).t, z.flattenError(parsed.error).fieldErrors), values };
    const d = parsed.data;
    if (!canCreateIn(d.scope, me)) return { message: (await getT()).t.errors.catFamilyParentOnly };
    const ownerUserId = d.scope === "personal" ? user.id : null;

    if (d.parentId) {
      const parent = await prisma.category.findFirst({ where: { id: d.parentId, familyId } });
      const err = parent ? parentError({ ownerUserId, type: d.type }, parent, user.id) : "groupInvalid";
      if (err) return { message: (await getT()).t.errors[err], values };
    }

    await prisma.$transaction(async (tx) => {
      const c = await tx.category.create({ data: { familyId, ownerUserId, parentId: d.parentId, name: d.name, type: d.type } });
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "CATEGORY_CREATED",
        entityType: "Category",
        entityId: c.id,
        // De las personales no se guarda el nombre: el historial lo ven los padres.
        details: ownerUserId ? { personal: true } : { name: d.name, type: d.type },
      });
    });
    const { t } = await getT();
    return done(d.parentId ? t.cat.okCreatedInGroup : t.cat.okCreated);
  });
}

export async function renameCategory(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId, me } = await actor();
    const parsed = renameSchema.safeParse({ id: formData.get("id"), name: formData.get("name") });
    if (!parsed.success) return { message: translateError((await getT()).t, z.flattenError(parsed.error).fieldErrors.name?.[0] ?? "invalidData") };

    await prisma.$transaction(async (tx) => {
      const c = await tx.category.findFirst({ where: { id: parsed.data.id, familyId } });
      if (!c || !canManage(c, me)) throw new AccessError("catCantRename");
      if (c.name === parsed.data.name) return;
      // Al renombrarla deja de traducirse: se queda con el nombre escrito.
      await tx.category.update({ where: { id: c.id }, data: { name: parsed.data.name, systemKey: null } });
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "CATEGORY_RENAMED",
        entityType: "Category",
        entityId: c.id,
        details: c.ownerUserId ? { personal: true } : { from: c.name, to: parsed.data.name },
      });
    });
    return done((await getT()).t.cat.okRenamed);
  });
}

export async function deleteCategory(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId, me } = await actor();
    const id = String(formData.get("id") ?? "");

    await prisma.$transaction(async (tx) => {
      const c = await tx.category.findFirst({
        where: { id, familyId },
        include: { _count: { select: { transactions: true, children: true } } },
      });
      if (!c || !canManage(c, me)) throw new AccessError("catCantDelete");
      if (c._count.children > 0) throw new AccessError("catHasChildren");
      // Se conserva si tiene movimientos (incluso eliminados) para no perder historial.
      if (c._count.transactions > 0) throw new AccessError("catHasTx");
      await tx.category.delete({ where: { id: c.id } });
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "CATEGORY_DELETED",
        entityType: "Category",
        entityId: c.id,
        details: c.ownerUserId ? { personal: true } : { name: c.name, type: c.type },
      });
    });
    return done((await getT()).t.cat.okDeleted);
  });
}

// ───────────── Métodos de pago ─────────────

export async function createPaymentMethod(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId, me } = await actor();
    const values = { name: String(formData.get("name") ?? ""), scope: String(formData.get("scope") ?? "personal") };
    const parsed = createMethodSchema.safeParse(values);
    if (!parsed.success) return { errors: translateFieldErrors((await getT()).t, z.flattenError(parsed.error).fieldErrors), values };
    if (!canCreateIn(parsed.data.scope, me)) return { message: (await getT()).t.errors.pmFamilyParentOnly };
    const ownerUserId = parsed.data.scope === "personal" ? user.id : null;

    await prisma.$transaction(async (tx) => {
      const m = await tx.paymentMethod.create({ data: { familyId, ownerUserId, name: parsed.data.name } });
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "PAYMENT_METHOD_CREATED",
        entityType: "PaymentMethod",
        entityId: m.id,
        details: ownerUserId ? { personal: true } : { name: parsed.data.name },
      });
    });
    return done((await getT()).t.cat.okPmCreated);
  });
}

export async function renamePaymentMethod(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId, me } = await actor();
    const parsed = renameSchema.safeParse({ id: formData.get("id"), name: formData.get("name") });
    if (!parsed.success) return { message: translateError((await getT()).t, z.flattenError(parsed.error).fieldErrors.name?.[0] ?? "invalidData") };

    await prisma.$transaction(async (tx) => {
      const m = await tx.paymentMethod.findFirst({ where: { id: parsed.data.id, familyId } });
      if (!m || !canManage(m, me)) throw new AccessError("pmCantRename");
      if (m.name === parsed.data.name) return;
      await tx.paymentMethod.update({ where: { id: m.id }, data: { name: parsed.data.name, systemKey: null } });
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "PAYMENT_METHOD_RENAMED",
        entityType: "PaymentMethod",
        entityId: m.id,
        details: m.ownerUserId ? { personal: true } : { from: m.name, to: parsed.data.name },
      });
    });
    return done((await getT()).t.cat.okRenamed);
  });
}

export async function deletePaymentMethod(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId, me } = await actor();
    const id = String(formData.get("id") ?? "");

    await prisma.$transaction(async (tx) => {
      const m = await tx.paymentMethod.findFirst({ where: { id, familyId }, include: { _count: { select: { transactions: true } } } });
      if (!m || !canManage(m, me)) throw new AccessError("pmCantDelete");
      if (m._count.transactions > 0) throw new AccessError("pmHasTx");
      await tx.paymentMethod.delete({ where: { id: m.id } });
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "PAYMENT_METHOD_DELETED",
        entityType: "PaymentMethod",
        entityId: m.id,
        details: m.ownerUserId ? { personal: true } : { name: m.name },
      });
    });
    return done((await getT()).t.cat.okPmDeleted);
  });
}
