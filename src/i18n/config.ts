// Idiomas de la interfaz. Se guarda en la cuenta (User.locale) y, para las
// páginas sin sesión, en la cookie ff_lang.

export const LOCALES = ["es", "en", "zh"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es";
export const LOCALE_COOKIE = "ff_lang";

/** Nombre de cada idioma escrito en ese mismo idioma (para el selector). */
export const LOCALE_NAMES: Record<Locale, string> = { es: "Español", en: "English", zh: "简体中文" };

/** Código para Intl (fechas, números) y para <html lang>. */
export const INTL_LOCALE: Record<Locale, string> = { es: "es", en: "en-US", zh: "zh-CN" };
export const HTML_LANG: Record<Locale, string> = { es: "es", en: "en", zh: "zh-Hans" };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

/**
 * Elige el idioma a partir de la cabecera Accept-Language del navegador
 * (p. ej. "zh-CN,zh;q=0.9,en;q=0.8"). Si no hay ninguno soportado, español.
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = Number(params.find((p) => p.trim().startsWith("q="))?.split("=")[1] ?? 1);
      return { base: tag.split("-")[0], q: Number.isFinite(q) ? q : 0, i };
    })
    .filter((x) => x.base && x.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i);
  return ranked.map((x) => x.base).find(isLocale) ?? DEFAULT_LOCALE;
}
