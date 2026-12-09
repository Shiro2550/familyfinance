import { describe, expect, it } from "vitest";
import { centsToDecimalString, formatCents, monthRange, parseCents, shiftMonth, toCents } from "@/lib/money";

describe("importes en centavos", () => {
  it("acepta importes válidos", () => {
    expect(parseCents("25")).toBe(2500);
    expect(parseCents("25.5")).toBe(2550);
    expect(parseCents("0.01")).toBe(1);
    expect(parseCents("12,50")).toBe(1250); // coma decimal
  });

  it("rechaza importes mal escritos o con más de 2 decimales", () => {
    for (const bad of ["", "abc", "1.234", "-5", "1e3", "12..3"]) expect(parseCents(bad)).toBeNull();
  });

  it("convierte sin errores de coma flotante", () => {
    expect(toCents("0.10")).toBe(10);
    expect(toCents("0.20") + toCents("0.10")).toBe(30); // 0.1 + 0.2 sin el clásico 0.30000000000000004
    expect(centsToDecimalString(123456)).toBe("1234.56");
    expect(centsToDecimalString(5)).toBe("0.05");
  });

  it("formatea en dólares", () => {
    expect(formatCents(150000)).toBe("$1,500.00");
  });
});

describe("meses", () => {
  it("calcula el rango del mes en UTC", () => {
    const { start, end } = monthRange("2026-12");
    expect(start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("cambia de año correctamente", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});
