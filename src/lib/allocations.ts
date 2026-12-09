import { centsToDecimalString, parseCents } from "@/lib/money";

// Reparto de un movimiento compartido (sección 6): opcional, pero si existe
// la suma de las partes debe ser EXACTAMENTE el total (en centavos).

export type Allocation = { userId: string; cents: number };

export type AllocationResult = { ok: true; allocations: Allocation[] } | { ok: false; error: string };

/** Convierte { userId: "12.50" } en partes en centavos y comprueba la suma. */
export function parseAllocations(raw: Record<string, string>, totalCents: number): AllocationResult {
  const allocations: Allocation[] = [];
  for (const [userId, value] of Object.entries(raw)) {
    if (!value.trim()) continue;
    const cents = parseCents(value);
    if (cents === null) return { ok: false, error: "Hay un importe del reparto que no es válido." };
    if (cents === 0) continue;
    allocations.push({ userId, cents });
  }
  if (allocations.length === 0) return { ok: false, error: "Escribe cuánto le corresponde a cada integrante." };

  const sum = allocations.reduce((s, a) => s + a.cents, 0);
  if (sum !== totalCents) {
    const diff = totalCents - sum;
    return {
      ok: false,
      error:
        `El reparto suma ${centsToDecimalString(sum)} y el total es ${centsToDecimalString(totalCents)} ` +
        `(${diff > 0 ? "faltan" : "sobran"} ${centsToDecimalString(Math.abs(diff))}).`,
    };
  }
  return { ok: true, allocations };
}
