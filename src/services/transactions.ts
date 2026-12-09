import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

// Reglas de acceso a movimientos (v1, antes del módulo de permisos):
// - Los movimientos COMPARTIDOS son visibles para todos los integrantes activos.
// - Los INDIVIDUALES solo los ve su propietario.
// - Los eliminados lógicamente (deletedAt) nunca aparecen en vistas activas.

export function visibleTransactionsWhere(familyId: string, userId: string): Prisma.TransactionWhereInput {
  return {
    familyId,
    deletedAt: null,
    OR: [{ scope: "SHARED" }, { scope: "INDIVIDUAL", ownerUserId: userId }],
  };
}

type EditCheck = { scope: "INDIVIDUAL" | "SHARED"; ownerUserId: string | null; createdById: string };

/** Individual: solo el propietario. Compartido: solo quien lo registró. */
export function canEditTransaction(t: EditCheck, userId: string): boolean {
  return t.scope === "INDIVIDUAL" ? t.ownerUserId === userId : t.createdById === userId;
}

/** Integrantes activos de la familia (para repartir movimientos compartidos). */
export function getActiveMembers(familyId: string) {
  return prisma.familyMember.findMany({
    where: { familyId, status: "ACTIVE" },
    orderBy: { joinedAt: "asc" },
    select: { userId: true, user: { select: { name: true } } },
  });
}

export function getCategories(familyId: string) {
  return prisma.category.findMany({
    where: { familyId },
    orderBy: [{ type: "asc" }, { name: "asc" }],
    select: { id: true, name: true, type: true },
  });
}
