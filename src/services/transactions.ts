import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getViewableOwnerIds } from "@/services/permissions";

// Reglas de acceso a movimientos:
// - Los COMPARTIDOS son visibles para todos los integrantes activos.
// - Los INDIVIDUALES los ve su propietario y quien tenga un permiso
//   vigente de consulta concedido por el propietario o un padre activo.
// - Los eliminados lógicamente (deletedAt) nunca aparecen en vistas activas.

export function visibleTransactionsWhere(
  familyId: string,
  userId: string,
  viewableOwnerIds: string[] = [],
): Prisma.TransactionWhereInput {
  return {
    familyId,
    deletedAt: null,
    OR: [{ scope: "SHARED" }, { scope: "INDIVIDUAL", ownerUserId: { in: [userId, ...viewableOwnerIds] } }],
  };
}

/** Igual que visibleTransactionsWhere, consultando los permisos vigentes. */
export async function getVisibleWhere(familyId: string, userId: string) {
  return visibleTransactionsWhere(familyId, userId, await getViewableOwnerIds(familyId, userId));
}

type EditCheck = { scope: "INDIVIDUAL" | "SHARED"; ownerUserId: string | null; createdById: string };

/**
 * Individual: solo el propietario. Compartido: solo quien lo registró.
 * Tener permiso de consulta NO permite editar.
 */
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
