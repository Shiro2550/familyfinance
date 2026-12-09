"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { AccessError, requireParent } from "@/lib/dal";
import type { FormState } from "@/lib/validations/family";

const nameField = z.string().trim().min(2, "Mínimo 2 caracteres.").max(40, "Máximo 40 caracteres.");
const createSchema = z.object({ name: nameField, type: z.enum(["INCOME", "EXPENSE"], "Elige el tipo.") });
const renameSchema = z.object({ categoryId: z.string().min(1), name: nameField });

async function guarded(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AccessError) return { message: e.message };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { message: "Ya existe una categoría con ese nombre y tipo." };
    }
    throw e;
  }
}

export async function createCategory(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId } = await requireParent();
    const values = { name: String(formData.get("name") ?? ""), type: String(formData.get("type") ?? "EXPENSE") };
    const parsed = createSchema.safeParse(values);
    if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };

    await prisma.$transaction(async (tx) => {
      const c = await tx.category.create({ data: { familyId, ...parsed.data } });
      await audit(tx, { familyId, actorId: user.id, action: "CATEGORY_CREATED", entityType: "Category", entityId: c.id, details: parsed.data });
    });
    revalidatePath("/panel/categorias");
    return { success: "Categoría creada." };
  });
}

export async function renameCategory(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId } = await requireParent();
    const parsed = renameSchema.safeParse({ categoryId: formData.get("categoryId"), name: formData.get("name") });
    if (!parsed.success) return { message: z.flattenError(parsed.error).fieldErrors.name?.[0] ?? "Datos no válidos." };
    const { categoryId, name } = parsed.data;

    await prisma.$transaction(async (tx) => {
      const c = await tx.category.findFirst({ where: { id: categoryId, familyId } });
      if (!c) throw new AccessError("Categoría no encontrada.");
      if (c.name === name) return;
      await tx.category.update({ where: { id: c.id }, data: { name } });
      await audit(tx, { familyId, actorId: user.id, action: "CATEGORY_RENAMED", entityType: "Category", entityId: c.id, details: { from: c.name, to: name } });
    });
    revalidatePath("/panel", "layout");
    return { success: "Categoría renombrada." };
  });
}

export async function deleteCategory(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId } = await requireParent();
    const categoryId = String(formData.get("categoryId") ?? "");

    await prisma.$transaction(async (tx) => {
      const c = await tx.category.findFirst({
        where: { id: categoryId, familyId },
        include: { _count: { select: { transactions: true } } },
      });
      if (!c) throw new AccessError("Categoría no encontrada.");
      // Se conserva si tiene movimientos (incluso eliminados) para no perder historial.
      if (c._count.transactions > 0) {
        throw new AccessError("No se puede borrar porque tiene movimientos. Puedes renombrarla.");
      }
      await tx.category.delete({ where: { id: c.id } });
      await audit(tx, { familyId, actorId: user.id, action: "CATEGORY_DELETED", entityType: "Category", entityId: c.id, details: { name: c.name, type: c.type } });
    });
    revalidatePath("/panel/categorias");
    return { success: "Categoría eliminada." };
  });
}
