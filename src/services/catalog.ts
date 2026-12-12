import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { Locale } from "@/i18n/config";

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

// Valores iniciales de una familia nueva, en el idioma de quien la crea.
// Después son datos normales: cada familia los renombra o borra a su gusto.

export const DEFAULT_PAYMENT_METHODS: Record<Locale, string[]> = {
  es: ["Efectivo", "Yappy", "Tarjeta de débito", "Tarjeta de crédito", "Transferencia bancaria", "Cheque"],
  en: ["Cash", "Yappy", "Debit card", "Credit card", "Bank transfer", "Check"],
  zh: ["现金", "Yappy", "借记卡", "信用卡", "银行转账", "支票"],
};

type Tree = Record<"INCOME" | "EXPENSE", Record<string, string[]>>;

/** Categorías iniciales: grupos con sus categorías. */
export const DEFAULT_CATEGORY_TREE: Record<Locale, Tree> = {
  es: {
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
  },
  en: {
    INCOME: { Salary: [], Business: [], Gifts: [], "Other income": [] },
    EXPENSE: {
      Home: ["Rent or mortgage", "Insurance", "Memberships", "Maintenance"],
      Utilities: ["Water", "Electricity", "Internet and phone"],
      Groceries: [],
      Transportation: ["Fuel", "Fares"],
      Health: [],
      Education: [],
      Entertainment: [],
      "Other expenses": [],
    },
  },
  zh: {
    INCOME: { 工资: [], 生意: [], 礼金: [], 其他收入: [] },
    EXPENSE: {
      住房: ["房租或房贷", "保险", "会员费", "维修保养"],
      水电网: ["水费", "电费", "网络和电话"],
      超市购物: [],
      交通: ["燃油", "车费"],
      医疗: [],
      教育: [],
      娱乐: [],
      其他支出: [],
    },
  },
};
