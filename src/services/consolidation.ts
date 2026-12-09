import "server-only";
import { prisma } from "@/lib/prisma";
import { toCents } from "@/lib/money";

// Consolidación financiera (sección 11 del documento):
//   Balance = Total de ingresos − Total de gastos
// Se suman SOLO los movimientos originales activos (sin deletedAt).
// Las asignaciones del reparto NO se suman otra vez: solo explican
// quién pone cuánto de un movimiento compartido.
//
// El resumen familiar incluye los movimientos privados de todos, pero
// solo como totales: nunca se muestran sus detalles a otros integrantes.

type Range = { start: Date; end: Date };

export type Totals = { incomeCents: number; expenseCents: number; balanceCents: number; count: number };

function emptyTotals(): Totals {
  return { incomeCents: 0, expenseCents: 0, balanceCents: 0, count: 0 };
}

async function sumByType(where: Parameters<typeof prisma.transaction.groupBy>[0]["where"]): Promise<Totals> {
  const rows = await prisma.transaction.groupBy({
    by: ["type"],
    where,
    _sum: { amount: true },
    _count: { _all: true },
  });
  const t = emptyTotals();
  for (const r of rows) {
    const cents = r._sum.amount ? toCents(r._sum.amount) : 0;
    if (r.type === "INCOME") t.incomeCents += cents;
    else t.expenseCents += cents;
    t.count += r._count._all;
  }
  t.balanceCents = t.incomeCents - t.expenseCents;
  return t;
}

/** Totales de toda la familia en el periodo. */
export function getFamilyTotals(familyId: string, { start, end }: Range) {
  return sumByType({ familyId, deletedAt: null, transactionDate: { gte: start, lt: end } });
}

/** Totales de los movimientos privados del usuario. */
export function getMyIndividualTotals(familyId: string, userId: string, { start, end }: Range) {
  return sumByType({
    familyId,
    deletedAt: null,
    scope: "INDIVIDUAL",
    ownerUserId: userId,
    transactionDate: { gte: start, lt: end },
  });
}

/** Totales de los movimientos compartidos de la familia. */
export function getSharedTotals(familyId: string, { start, end }: Range) {
  return sumByType({ familyId, deletedAt: null, scope: "SHARED", transactionDate: { gte: start, lt: end } });
}

/** Lo que al usuario le toca según los repartos de movimientos compartidos. */
export async function getMyAllocationTotals(familyId: string, userId: string, { start, end }: Range) {
  const rows = await prisma.transactionAllocation.findMany({
    where: {
      userId,
      transaction: { familyId, deletedAt: null, scope: "SHARED", transactionDate: { gte: start, lt: end } },
    },
    select: { amount: true, transaction: { select: { type: true } } },
  });
  let incomeCents = 0;
  let expenseCents = 0;
  for (const r of rows) {
    if (r.transaction.type === "INCOME") incomeCents += toCents(r.amount);
    else expenseCents += toCents(r.amount);
  }
  return { incomeCents, expenseCents, count: rows.length };
}
