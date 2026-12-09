// Utilidades de dinero y fechas. Los cálculos se hacen en CENTAVOS
// (enteros) para evitar errores de redondeo de los números decimales.

const AMOUNT_RE = /^\d{1,10}([.,]\d{1,2})?$/;

/** "12.5" -> 1250. Devuelve null si el texto no es un importe válido. */
export function parseCents(input: string): number | null {
  const s = input.trim().replace(/\s/g, "");
  if (!AMOUNT_RE.test(s)) return null;
  const [int, dec = ""] = s.replace(",", ".").split(".");
  return Number(int) * 100 + Number(dec.padEnd(2, "0"));
}

/** 1250 -> "12.50" (formato que acepta la base de datos). */
export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Decimal de Prisma / string -> centavos. */
export function toCents(value: { toString(): string } | string | number): number {
  const s = typeof value === "number" ? value.toFixed(2) : value.toString();
  const neg = s.startsWith("-");
  const [int, dec = ""] = s.replace("-", "").split(".");
  const cents = Number(int) * 100 + Number(dec.padEnd(2, "0").slice(0, 2));
  return neg ? -cents : cents;
}

const usd = new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });

/** 1250 -> "$12.50" */
export function formatCents(cents: number, currency = "USD"): string {
  if (currency === "USD") return usd.format(cents / 100);
  return new Intl.NumberFormat("es", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(cents / 100);
}

// ───────────── Fechas ─────────────
// transactionDate es una fecha sin hora (@db.Date). Se maneja como
// "YYYY-MM-DD" y se guarda a medianoche UTC para que no cambie de día.

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_RE = /^\d{4}-\d{2}$/;

export function dateFromInput(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

export function dateToInput(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Fecha de hoy en la zona horaria de la familia, como "YYYY-MM-DD". */
export function todayIn(timeZone = "America/Panama"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );
}

const dayFmt = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export function formatDay(d: Date): string {
  return dayFmt.format(d);
}

/** "2026-12" -> rango [1 dic, 1 ene) en UTC. */
export function monthRange(month: string): { start: Date; end: Date } {
  const [y, m] = month.split("-").map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 1)) };
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const monthFmt = new Intl.DateTimeFormat("es", { month: "long", year: "numeric", timeZone: "UTC" });
export function formatMonth(month: string): string {
  const s = monthFmt.format(monthRange(month).start);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
