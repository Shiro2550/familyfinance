/**
 * Valida una ruta de retorno (?next=...) para evitar redirecciones
 * a otros sitios. Solo se aceptan rutas internas como "/unirse?codigo=X".
 */
export function safeNext(value: unknown, fallback = "/panel"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
