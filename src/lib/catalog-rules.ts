import { type ErrorKey, type Messages, catName } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { compareNames } from "@/i18n/format";
// Reglas de categorías y métodos de pago (funciones puras, fáciles de probar).
//
// - De la familia (ownerUserId nulo): la ven todos; la gestionan los padres.
// - Personal (ownerUserId = usuario): solo la ve y gestiona su dueño.
// - Dos niveles como máximo: grupo → categoría.

type Actor = { userId: string; role: "PARENT" | "MEMBER" };
type Owned = { ownerUserId: string | null };
type CategoryLike = Owned & { type: "INCOME" | "EXPENSE"; parentId: string | null };

/** ¿Puede este integrante ver/usar este elemento? */
export function canUse(item: Owned, userId: string): boolean {
  return item.ownerUserId === null || item.ownerUserId === userId;
}

/** ¿Puede renombrarlo o borrarlo? */
export function canManage(item: Owned, actor: Actor): boolean {
  return item.ownerUserId === null ? actor.role === "PARENT" : item.ownerUserId === actor.userId;
}

/** ¿Puede crear uno en ese ámbito? ("family" solo padres; "personal" cualquiera). */
export function canCreateIn(scope: "family" | "personal", actor: Actor): boolean {
  return scope === "personal" || actor.role === "PARENT";
}

/**
 * Comprueba que `parent` sirva como grupo de una categoría nueva.
 * Devuelve la clave del error (t.errors) o null si es válido.
 */
export function parentError(
  child: { ownerUserId: string | null; type: "INCOME" | "EXPENSE" },
  parent: CategoryLike,
  userId: string,
): ErrorKey | null {
  if (parent.parentId !== null) return "twoLevels";
  if (parent.type !== child.type) return "sameType";
  if (!canUse(parent, userId)) return "groupInvalid";
  // Una categoría de la familia no puede colgar de un grupo personal (los demás no lo verían).
  if (child.ownerUserId === null && parent.ownerUserId !== null) {
    return "familyGroup";
  }
  return null;
}

type Named = { name: string; systemKey?: string | null };

/** "Casa › Seguro" o solo "Supermercado", en el idioma del usuario. */
export function categoryLabel(c: Named & { parent?: Named | null }, t: Messages): string {
  return c.parent ? `${catName(c.parent, t)} › ${catName(c, t)}` : catName(c, t);
}

/** Ordena en árbol: cada grupo seguido de sus categorías, por nombre. */
export function toTree<T extends { id: string; name: string; parentId: string | null }>(items: T[], locale: Locale = "es") {
  const byName = (a: T, b: T) => compareNames(a.name, b.name, locale);
  const roots = items.filter((c) => c.parentId === null || !items.some((p) => p.id === c.parentId)).sort(byName);
  return roots.map((root) => ({ ...root, children: items.filter((c) => c.parentId === root.id).sort(byName) }));
}
