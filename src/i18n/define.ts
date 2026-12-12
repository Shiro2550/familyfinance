import type { Locale } from "./config";

/**
 * Define los textos de una sección en los tres idiomas. La forma la marca el
 * español: si al inglés o al chino les falta (o les sobra) una clave, o una
 * función recibe otros parámetros, TypeScript da error al compilar.
 */
export function defineMessages<T>(m: { es: T; en: NoInfer<T>; zh: NoInfer<T> }): Record<Locale, T> {
  return m;
}
