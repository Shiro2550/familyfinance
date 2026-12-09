// Reglas puras del límite de intentos (sin base de datos, fáciles de probar).

export const WINDOW_MS = 15 * 60_000; // ventana de 15 minutos
export const MAX_FAILS_PER_EMAIL = 5; // por cuenta
export const MAX_FAILS_PER_IP = 20; // por dirección IP (varias cuentas)

/**
 * Dados los fallos recientes (más nuevo primero), devuelve cuántos minutos
 * faltan para poder intentarlo otra vez, o 0 si se permite.
 * El bloqueo dura hasta que el fallo número `limit` (contando desde el más
 * reciente) sale de la ventana.
 */
export function minutesLocked(failuresNewestFirst: Date[], limit: number, now = new Date(), windowMs = WINDOW_MS): number {
  const recent = failuresNewestFirst.filter((d) => now.getTime() - d.getTime() < windowMs);
  if (recent.length < limit) return 0;
  const oldestThatCounts = recent[limit - 1];
  const ms = oldestThatCounts.getTime() + windowMs - now.getTime();
  return Math.max(1, Math.ceil(ms / 60_000));
}

/** Primera IP de x-forwarded-for (la del cliente real en Vercel). */
export function clientIpFrom(forwardedFor: string | null, realIp: string | null): string {
  const first = forwardedFor?.split(",")[0]?.trim();
  return (first || realIp?.trim() || "local").slice(0, 64);
}
