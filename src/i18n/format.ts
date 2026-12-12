// Fechas y porcentajes según el idioma. Funciones puras: sirven en el
// servidor y en el navegador. El dinero se muestra igual en los tres idiomas
// ($1,234.50), así que sigue en lib/money.ts.

import { type Locale, INTL_LOCALE } from "./config";

const FAMILY_TZ = "America/Panama";
const cache = new Map<string, Intl.DateTimeFormat>();

function dtf(locale: Locale, opts: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(INTL_LOCALE[locale], opts);
    cache.set(key, f);
  }
  return f;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function monthStart(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}

/** Fecha de un movimiento (sin hora): "9 dic 2026", "Dec 9, 2026", "2026年12月9日". */
export function formatDay(d: Date, locale: Locale): string {
  return dtf(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

/** "2026-12" → "Diciembre de 2026", "December 2026", "2026年12月". */
export function formatMonth(month: string, locale: Locale): string {
  return capitalize(dtf(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(monthStart(month)));
}

/** "2026-12" → "dic", "Dec", "12月" (ejes de los gráficos). */
export function formatShortMonth(month: string, locale: Locale): string {
  return dtf(locale, { month: "short", timeZone: "UTC" }).format(monthStart(month)).replace(".", "");
}

/** "2026-12-09" → "Miércoles, 9 de diciembre" (título del día en el calendario). */
export function formatDayTitle(isoDay: string, locale: Locale): string {
  return capitalize(
    dtf(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${isoDay}T00:00:00Z`)),
  );
}

/** Fecha de un instante (creación, caducidad…) en la zona de la familia. */
export function formatDate(d: Date, locale: Locale): string {
  return dtf(locale, { day: "numeric", month: "short", year: "numeric", timeZone: FAMILY_TZ }).format(d);
}

/** Fecha y hora en la zona de la familia. */
export function formatDateTime(d: Date, locale: Locale, withYear = true): string {
  return dtf(locale, {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" as const } : {}),
    hour: "2-digit",
    minute: "2-digit",
    timeZone: FAMILY_TZ,
  }).format(d);
}

const pctCache = new Map<Locale, Intl.NumberFormat>();
export function formatPercent(x: number, locale: Locale): string {
  let f = pctCache.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(INTL_LOCALE[locale], { style: "percent", maximumFractionDigits: 0 });
    pctCache.set(locale, f);
  }
  return f.format(x);
}

/** Orden alfabético según el idioma (en chino, por pinyin). */
export function compareNames(a: string, b: string, locale: Locale): number {
  return a.localeCompare(b, INTL_LOCALE[locale]);
}
