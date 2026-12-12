import { describe, expect, it } from "vitest";
import { parseAllocations } from "@/lib/allocations";

describe("reparto de movimientos compartidos", () => {
  it("acepta una suma exacta", () => {
    const r = parseAllocations({ ana: "110", luis: "100" }, 21000);
    expect(r).toEqual({ ok: true, allocations: [{ userId: "ana", cents: 11000 }, { userId: "luis", cents: 10000 }] });
  });

  it("rechaza una suma menor o mayor al total", () => {
    const menos = parseAllocations({ ana: "100", luis: "100" }, 21000);
    expect(menos.ok).toBe(false);
    if (!menos.ok) expect(menos.error).toEqual({ code: "allocMismatch", sumCents: 20000, totalCents: 21000 });
    const mas = parseAllocations({ ana: "150", luis: "100" }, 21000);
    if (!mas.ok) expect(mas.error).toEqual({ code: "allocMismatch", sumCents: 25000, totalCents: 21000 });
    expect(mas.ok).toBe(false);
  });

  it("es exacto con centavos (sin errores de redondeo)", () => {
    expect(parseAllocations({ a: "33.33", b: "33.33", c: "33.34" }, 10000).ok).toBe(true);
  });

  it("ignora partes vacías o en cero, pero exige al menos una", () => {
    expect(parseAllocations({ a: "", b: "0" }, 1000).ok).toBe(false);
    expect(parseAllocations({ a: "10", b: "" }, 1000).ok).toBe(true);
  });

  it("rechaza importes no válidos", () => {
    expect(parseAllocations({ a: "diez" }, 1000).ok).toBe(false);
  });
});
