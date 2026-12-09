import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { MAX_FAILS_PER_EMAIL, MAX_FAILS_PER_IP, WINDOW_MS, clientIpFrom, minutesLocked } from "@/lib/login-throttle";

export async function getClientIp() {
  const h = await headers();
  return clientIpFrom(h.get("x-forwarded-for"), h.get("x-real-ip"));
}

/** Minutos de espera si la cuenta o la IP superaron el límite; 0 si puede intentarlo. */
export async function loginWaitMinutes(email: string, ip: string): Promise<number> {
  const since = new Date(Date.now() - WINDOW_MS);
  // Por cuenta: solo cuentan los fallos posteriores al último acceso correcto.
  const lastOk = await prisma.loginAttempt.findFirst({
    where: { email, success: true, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const [byEmail, byIp] = await Promise.all([
    prisma.loginAttempt.findMany({
      where: { email, success: false, createdAt: { gt: lastOk?.createdAt ?? since } },
      orderBy: { createdAt: "desc" },
      take: MAX_FAILS_PER_EMAIL,
      select: { createdAt: true },
    }),
    prisma.loginAttempt.findMany({
      where: { ip, success: false, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: MAX_FAILS_PER_IP,
      select: { createdAt: true },
    }),
  ]);
  return Math.max(
    minutesLocked(byEmail.map((r) => r.createdAt), MAX_FAILS_PER_EMAIL),
    minutesLocked(byIp.map((r) => r.createdAt), MAX_FAILS_PER_IP),
  );
}

export async function recordLoginAttempt(email: string, ip: string, success: boolean) {
  await prisma.loginAttempt.create({ data: { email, ip, success } });
  // Limpieza: los intentos de más de 1 día ya no sirven.
  if (success) {
    await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } } });
  }
}
