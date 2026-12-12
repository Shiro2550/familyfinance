import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { type Messages, catName, pmName } from "@/i18n";

// Categorías y métodos de pago que puede usar un integrante:
// los de la familia + los suyos personales (nunca los personales de otros).

export function usableWhere(familyId: string, userId: string) {
  return { familyId, OR: [{ ownerUserId: null }, { ownerUserId: userId }] } satisfies Prisma.CategoryWhereInput &
    Prisma.PaymentMethodWhereInput;
}

/** Con `t`, los nombres de las categorías iniciales salen en el idioma del usuario. */
export async function getUsableCategories(familyId: string, userId: string, t?: Messages) {
  const rows = await prisma.category.findMany({
    where: usableWhere(familyId, userId),
    orderBy: [{ type: "asc" }, { name: "asc" }],
    select: { id: true, name: true, systemKey: true, type: true, parentId: true, ownerUserId: true },
  });
  return t ? rows.map((c) => ({ ...c, name: catName(c, t) })) : rows;
}

export async function getUsablePaymentMethods(familyId: string, userId: string, t?: Messages) {
  const rows = await prisma.paymentMethod.findMany({
    where: usableWhere(familyId, userId),
    orderBy: { name: "asc" },
    select: { id: true, name: true, systemKey: true, ownerUserId: true },
  });
  if (!t) return rows;
  return rows.map((m) => ({ ...m, name: pmName(m, t) })).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Nombres ya usados en "Para / De quién", para sugerirlos al escribir.
 * Solo de movimientos que registró el propio usuario (no revela nada ajeno).
 */
export async function getCounterpartySuggestions(familyId: string, userId: string) {
  const rows = await prisma.transaction.groupBy({
    by: ["counterparty"],
    where: { familyId, createdById: userId, deletedAt: null, counterparty: { not: null } },
    _count: { _all: true },
    orderBy: { _count: { counterparty: "desc" } },
    take: 50,
  });
  return rows.map((r) => r.counterparty).filter((c): c is string => Boolean(c));
}

