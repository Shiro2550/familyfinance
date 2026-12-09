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
 * Devuelve un mensaje de error o null si es válido.
 */
export function parentError(
  child: { ownerUserId: string | null; type: "INCOME" | "EXPENSE" },
  parent: CategoryLike,
  userId: string,
): string | null {
  if (parent.parentId !== null) return "Solo hay dos niveles: elige un grupo, no una subcategoría.";
  if (parent.type !== child.type) return "El grupo debe ser del mismo tipo (gasto o ingreso).";
  if (!canUse(parent, userId)) return "Grupo no válido.";
  // Una categoría de la familia no puede colgar de un grupo personal (los demás no lo verían).
  if (child.ownerUserId === null && parent.ownerUserId !== null) {
    return "Una categoría de la familia debe ir en un grupo de la familia.";
  }
  return null;
}

/** "Casa › Seguro" o solo "Supermercado". */
export function categoryLabel(c: { name: string; parent?: { name: string } | null }): string {
  return c.parent ? `${c.parent.name} › ${c.name}` : c.name;
}

/** Ordena en árbol: cada grupo seguido de sus categorías, por nombre. */
export function toTree<T extends { id: string; name: string; parentId: string | null }>(items: T[]) {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "es");
  const roots = items.filter((c) => c.parentId === null || !items.some((p) => p.id === c.parentId)).sort(byName);
  return roots.map((root) => ({ ...root, children: items.filter((c) => c.parentId === root.id).sort(byName) }));
}
