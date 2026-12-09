import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

// Permisos de consulta de movimientos individuales (sección 5.3):
// - Ser padre NO da acceso automático.
// - Autoriza el propietario o un padre activo de la misma familia.
// - Nadie puede autorizarse a sí mismo (quien decide ≠ quien recibe el acceso).
// - Un permiso revocado, denegado o caducado no permite consultar nada.
// - Cada consulta se valida en el servidor.

/** Filtro de permisos vigentes en este momento. */
export function activePermissionWhere(now = new Date()): Prisma.AccessPermissionWhereInput {
  return { status: "APPROVED", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
}

/** Ids de los integrantes cuyos movimientos privados puede ver el usuario. */
export async function getViewableOwnerIds(
  familyId: string,
  userId: string,
  what: "movements" | "reports" = "movements",
): Promise<string[]> {
  const rows = await prisma.accessPermission.findMany({
    where: {
      familyId,
      granteeUserId: userId,
      ...(what === "movements" ? { canViewMovements: true } : { canViewReports: true }),
      ...activePermissionWhere(),
    },
    select: { ownerUserId: true },
    distinct: ["ownerUserId"],
  });
  return rows.map((r) => r.ownerUserId);
}

type Actor = { userId: string; role: "PARENT" | "MEMBER"; status: "PENDING" | "ACTIVE" | "INACTIVE" };

/** ¿Puede este integrante aprobar, denegar o conceder un permiso owner → grantee? */
export function canAuthorize(actor: Actor, ownerUserId: string, granteeUserId: string): boolean {
  if (actor.status !== "ACTIVE") return false;
  if (actor.userId === granteeUserId) return false; // sin autoautorización
  return actor.userId === ownerUserId || actor.role === "PARENT";
}

/** Revocar: el propietario, un padre activo o el propio beneficiario (renunciar). */
export function canRevoke(actor: Actor, ownerUserId: string, granteeUserId: string): boolean {
  if (actor.status !== "ACTIVE") return false;
  return actor.userId === ownerUserId || actor.userId === granteeUserId || actor.role === "PARENT";
}

export function isExpired(p: { expiresAt: Date | null }, now = new Date()) {
  return p.expiresAt !== null && p.expiresAt <= now;
}
