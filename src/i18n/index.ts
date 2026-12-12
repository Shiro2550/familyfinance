// Diccionarios de la interfaz. Puro: sirve en el servidor y en el navegador.

import type { Locale } from "./config";
import { common } from "./messages/common";
import { errors } from "./messages/errors";
import { auth, join, nav, notFound, settings } from "./messages/shell";
import { email, family, home } from "./messages/family";
import { cal, tx } from "./messages/movements";
import { privacy, requests } from "./messages/access";
import { cat as catalog, history, reports } from "./messages/insights";
import { defaults } from "./messages/defaults";

const sections = { common, errors, nav, settings, auth, join, notFound, home, family, email, tx, cal, requests, privacy, cat: catalog, history, reports, defaults };

export type Messages = { [K in keyof typeof sections]: (typeof sections)[K]["es"] };

const built = new Map<Locale, Messages>();

export function getMessages(locale: Locale): Messages {
  let m = built.get(locale);
  if (!m) {
    m = Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, v[locale]])) as Messages;
    built.set(locale, m);
  }
  return m;
}

export type ErrorKey = keyof Messages["errors"];

/** Traduce una clave de error ("emailInvalid"); si no es una clave, la deja igual. */
export function translateError(t: Messages, msg: string): string {
  return (t.errors as Record<string, string>)[msg] ?? msg;
}

/** Traduce los errores por campo que devuelve Zod (z.flattenError(...).fieldErrors). */
export function translateFieldErrors<K extends string>(
  t: Messages,
  fieldErrors: Partial<Record<K, string[]>>,
): Partial<Record<K, string[]>> {
  const out: Partial<Record<K, string[]>> = {};
  for (const [k, v] of Object.entries(fieldErrors) as [K, string[] | undefined][]) {
    if (v) out[k] = v.map((m) => translateError(t, m));
  }
  return out;
}

type Named = { name: string; systemKey?: string | null };

/** Nombre de una categoría: las iniciales (con systemKey) salen en el idioma del usuario. */
export function catName(c: Named, t: Messages): string {
  return (c.systemKey && (t.defaults.cat as Record<string, string>)[c.systemKey]) || c.name;
}

/** Nombre de un método de pago (igual que catName). */
export function pmName(m: Named, t: Messages): string {
  return (m.systemKey && (t.defaults.pm as Record<string, string>)[m.systemKey]) || m.name;
}
