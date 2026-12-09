import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, decrypt } from "@/lib/session";

// Capa de acceso a datos: toda página o acción protegida
// obtiene al usuario desde aquí, nunca desde datos del cliente.

export const getSessionUserId = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await decrypt(token);
  return session?.userId ?? null;
});

export const getCurrentUser = cache(async () => {
  const userId = await getSessionUserId();
  if (!userId) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      membership: {
        select: {
          id: true,
          role: true,
          status: true,
          family: { select: { id: true, name: true, currency: true, timezone: true } },
        },
      },
    },
  });

  if (!user) redirect("/login");
  return user;
});

export class AccessError extends Error {}

/**
 * Devuelve el usuario y su membresía ACTIVA. Lanza AccessError si
 * no pertenece a una familia o su acceso está desactivado.
 * Usar en Server Actions (las páginas usan getCurrentUser + redirect).
 */
export async function requireActiveMember() {
  const user = await getCurrentUser();
  const m = user.membership;
  if (!m) throw new AccessError("No perteneces a ninguna familia.");
  if (m.status !== "ACTIVE") throw new AccessError("Tu acceso a la familia está desactivado.");
  return { user, membership: m, familyId: m.family.id };
}

/** Para páginas: si no es integrante activo, vuelve al panel. */
export async function requireActiveMemberPage() {
  const user = await getCurrentUser();
  const m = user.membership;
  if (!m || m.status !== "ACTIVE") redirect("/panel");
  return { user, membership: m, familyId: m.family.id };
}

/** Igual que requireActiveMember, pero además exige rol de padre/madre. */
export async function requireParent() {
  const ctx = await requireActiveMember();
  if (ctx.membership.role !== "PARENT") {
    throw new AccessError("Solo un padre o madre de la familia puede hacer esto.");
  }
  return ctx;
}
