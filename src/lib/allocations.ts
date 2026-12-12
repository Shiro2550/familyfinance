import { parseCents } from "@/lib/money";

// Reparto de un movimiento compartido (sección 6): opcional, pero si existe
// la suma de las partes debe ser EXACTAMENTE el total (en centavos).

export type Allocation = { userId: string; cents: number };

/** Por qué no vale un reparto (se traduce al mostrarlo). */
export type AllocationError =
  | { code: "allocInvalid" | "allocEmpty" }
  | { code: "allocMismatch"; sumCents: number; totalCents: number };

export type AllocationResult = { ok: true; allocations: Allocation[] } | { ok: false; error: AllocationError };

/** Convierte { userId: "12.50" } en partes en centavos y comprueba la suma. */
export function parseAllocations(raw: Record<string, string>, totalCents: number): AllocationResult {
  const allocations: Allocation[] = [];
  for (const [userId, value] of Object.entries(raw)) {
    if (!value.trim()) continue;
    const cents = parseCents(value);
    if (cents === null) return { ok: false, error: { code: "allocInvalid" } };
    if (cents === 0) continue;
    allocations.push({ userId, cents });
  }
  if (allocations.length === 0) return { ok: false, error: { code: "allocEmpty" } };

  const sum = allocations.reduce((s, a) => s + a.cents, 0);
  if (sum !== totalCents) return { ok: false, error: { code: "allocMismatch", sumCents: sum, totalCents } };
  return { ok: true, allocations };
}
