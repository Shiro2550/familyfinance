import "server-only";
import { prisma } from "@/lib/prisma";
import { canEditTransaction } from "@/services/transactions";

// Eliminación con aprobación (sección 5.5):
// 1. Un usuario autorizado la solicita (con motivo opcional).
// 2. Un padre activo la revisa y la aprueba o rechaza.
// 3. Si se aprueba, el movimiento se elimina lógicamente (deletedAt).
// - El solicitante no puede aprobar su propia solicitud.
// - Máx. una solicitud pendiente por movimiento (índice único en la BD).
// - Si el ÚNICO padre activo es quien la pide, decide el propietario.

type Tx = { scope: "INDIVIDUAL" | "SHARED"; ownerUserId: string | null; createdById: string; deletedAt: Date | null };
type Actor = { userId: string; role: "PARENT" | "MEMBER"; status: "PENDING" | "ACTIVE" | "INACTIVE" };

/** Puede pedir la eliminación quien puede editarlo, o un padre si el movimiento es compartido. */
export function canRequestDeletion(t: Tx, actor: Actor): boolean {
  if (t.deletedAt || actor.status !== "ACTIVE") return false;
  return canEditTransaction(t, actor.userId) || (t.scope === "SHARED" && actor.role === "PARENT");
}

/** Dueño "responsable" del movimiento: propietario si es individual, quien lo registró si es compartido. */
export function responsibleUserId(t: Tx) {
  return t.ownerUserId ?? t.createdById;
}

export function canReviewDeletion(
  request: { requestedById: string },
  t: Tx,
  actor: Actor,
  activeParentIds: string[],
): boolean {
  if (actor.status !== "ACTIVE") return false;
  if (actor.userId === request.requestedById) return false; // sin autoaprobación
  if (actor.role === "PARENT") return true;
  // Excepción: el único padre activo es el solicitante → decide el propietario.
  const soleParentIsRequester = activeParentIds.length === 1 && activeParentIds[0] === request.requestedById;
  return soleParentIsRequester && actor.userId === responsibleUserId(t);
}

/** ¿Habrá alguien que pueda revisar una solicitud hecha por este usuario? */
export function someoneCanReview(t: Tx, requesterId: string, activeParentIds: string[]): boolean {
  if (activeParentIds.some((id) => id !== requesterId)) return true;
  const soleParentIsRequester = activeParentIds.length === 1 && activeParentIds[0] === requesterId;
  return soleParentIsRequester && responsibleUserId(t) !== requesterId;
}

export async function getActiveParentIds(familyId: string) {
  const rows = await prisma.familyMember.findMany({
    where: { familyId, role: "PARENT", status: "ACTIVE" },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}
