import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

// Categorías y métodos de pago que puede usar un integrante:
// los de la familia + los suyos personales (nunca los personales de otros).

export function usableWhere(familyId: string, userId: string) {
  return { familyId, OR: [{ ownerUserId: null }, { ownerUserId: userId }] } satisfies Prisma.CategoryWhereInput &
    Prisma.PaymentMethodWhereInput;
}

export function getUsableCategories(familyId: string, userId: string) {
  return prisma.category.findMany({
    where: usableWhere(familyId, userId),
    orderBy: [{ type: "asc" }, { name: "asc" }],
    select: { id: true, name: true, type: true, parentId: true, ownerUserId: true },
  });
}

export function getUsablePaymentMethods(familyId: string, userId: string) {
  return prisma.paymentMethod.findMany({
    where: usableWhere(familyId, userId),
    orderBy: { name: "asc" },
    select: { id: true, name: true, ownerUserId: true },
  });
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

export const DEFAULT_PAYMENT_METHODS = [
  "Efectivo",
  "Yappy",
  "Tarjeta de débito",
  "Tarjeta de crédito",
  "Transferencia bancaria",
  "Cheque",
];

/** Categorías iniciales de una familia nueva: grupos con sus categorías. */
export const DEFAULT_CATEGORY_TREE: Record<"INCOME" | "EXPENSE", Record<string, string[]>> = {
  INCOME: { Salario: [], Negocio: [], Regalos: [], "Otros ingresos": [] },
  EXPENSE: {
    Casa: ["Alquiler o hipoteca", "Seguro", "Membresías", "Mantenimiento"],
    Servicios: ["Agua", "Luz", "Internet y teléfono"],
    Supermercado: [],
    Transporte: ["Combustible", "Pasajes"],
    Salud: [],
    Educación: [],
    Entretenimiento: [],
    "Otros gastos": [],
  },
};
