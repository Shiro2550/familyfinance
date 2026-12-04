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
          role: true,
          status: true,
          family: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!user) redirect("/login");
  return user;
});
