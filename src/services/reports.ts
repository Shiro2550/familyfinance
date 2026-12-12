import "server-only";
import { dateToInput, monthRange, shiftMonth, toCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { type Messages, catName, pmName } from "@/i18n";
import { getViewableOwnerIds } from "@/services/permissions";

// Reportes (RF-13):
// - "familia": TODOS los movimientos de la familia (compartidos y los "Solo
//   mío" de cada integrante), en los totales y en todos los desgloses. Son
//   sumas: no dicen de quién es cada movimiento privado.
// - "mio": lo que es de esa persona = sus "Solo mío" + su parte de los
//   compartidos (según el reparto) + los compartidos sin reparto que registró.
// - otra persona: lo mismo, solo con permiso vigente de consulta de REPORTES
//   (canViewReports), validado aquí en el servidor.

export type ReportSubject =
  | { kind: "family" }
  | { kind: "owner"; ownerUserId: string; name: string; isMe: boolean };

export async function resolveSubject(
  familyId: string,
  user: { id: string; name: string },
  vista: string | undefined,
): Promise<ReportSubject | null> {
  if (!vista || vista === "familia") return { kind: "family" };
  if (vista === "mio")
    return { kind: "owner", ownerUserId: user.id, name: user.name, isMe: true };
  const allowed = await getViewableOwnerIds(familyId, user.id, "reports");
  if (!allowed.includes(vista)) return null;
  const owner = await prisma.user.findUnique({
    where: { id: vista },
    select: { name: true },
  });
  return owner
    ? { kind: "owner", ownerUserId: vista, name: owner.name, isMe: false }
    : null;
}

/** Personas cuyos reportes puede ver el usuario (además de los suyos). */
export async function getReportableOwners(familyId: string, userId: string) {
  const ids = await getViewableOwnerIds(familyId, userId, "reports");
  if (ids.length === 0) return [];
  return prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

/** Un movimiento del periodo con el importe que le corresponde al sujeto del reporte. */
type ReportRow = {
  type: "INCOME" | "EXPENSE";
  cents: number;
  transactionDate: Date;
  categoryId: string | null;
  paymentMethodId: string | null;
  counterparty: string | null;
};

const ROW_SELECT = {
  type: true,
  amount: true,
  transactionDate: true,
  categoryId: true,
  paymentMethodId: true,
  counterparty: true,
} as const;

/**
 * Movimientos del periodo para el reporte, ya con su importe:
 * - familia: todos, por su importe completo.
 * - una persona: sus "Solo mío" (completos), su parte de los compartidos con
 *   reparto y los compartidos sin reparto que registró ella (completos).
 */
async function loadRows(
  familyId: string,
  s: ReportSubject,
  start: Date,
  end: Date,
  type?: "INCOME" | "EXPENSE",
): Promise<ReportRow[]> {
  const base = {
    familyId,
    deletedAt: null,
    transactionDate: { gte: start, lt: end },
    ...(type ? { type } : {}),
  };
  if (s.kind === "family") {
    const rows = await prisma.transaction.findMany({
      where: base,
      select: ROW_SELECT,
    });
    return rows.map(({ amount, ...r }) => ({ ...r, cents: toCents(amount) }));
  }
  const me = s.ownerUserId;
  const rows = await prisma.transaction.findMany({
    where: {
      ...base,
      OR: [
        { scope: "INDIVIDUAL", ownerUserId: me },
        { scope: "SHARED", allocations: { some: { userId: me } } },
        { scope: "SHARED", allocations: { none: {} }, createdById: me },
      ],
    },
    select: {
      ...ROW_SELECT,
      scope: true,
      allocations: { where: { userId: me }, select: { amount: true } },
    },
  });
  return rows.map(({ amount, scope, allocations, ...r }) => ({
    ...r,
    cents: toCents(
      scope === "SHARED" && allocations.length ? allocations[0].amount : amount,
    ),
  }));
}

/** Suma los importes por una clave (null = sin dato). */
function sumBy(rows: ReportRow[], key: (r: ReportRow) => string | null) {
  const m = new Map<string | null, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + r.cents);
  return m;
}

export type MonthPoint = {
  month: string;
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
};

/** Ingresos y gastos de los últimos `months` meses terminando en `lastMonth`. */
export async function getMonthlyTrend(
  familyId: string,
  s: ReportSubject,
  lastMonth: string,
  months = 6,
) {
  const list = Array.from({ length: months }, (_, i) =>
    shiftMonth(lastMonth, i - months + 1),
  );
  const start = monthRange(list[0]).start;
  const end = monthRange(lastMonth).end;
  const rows = await loadRows(familyId, s, start, end);
  const byMonth = new Map<string, MonthPoint>(
    list.map((m) => [
      m,
      { month: m, incomeCents: 0, expenseCents: 0, balanceCents: 0 },
    ]),
  );
  for (const r of rows) {
    const p = byMonth.get(dateToInput(r.transactionDate).slice(0, 7));
    if (!p) continue;
    if (r.type === "INCOME") p.incomeCents += r.cents;
    else p.expenseCents += r.cents;
  }
  for (const p of byMonth.values())
    p.balanceCents = p.incomeCents - p.expenseCents;
  return list.map((m) => byMonth.get(m)!);
}

export type CategoryRow = { name: string; cents: number; share: number };

/**
 * Nombres especiales de las filas de reportes. Empiezan por \u0000 (que no
 * puede estar en un nombre guardado en la base de datos), así nunca chocan
 * con una categoría real; la página los traduce al idioma del usuario.
 */
export const REPORT_KEYS = {
  uncategorized: "\u0000uncategorized",
  general: "\u0000general",
  unspecified: "\u0000unspecified",
  others: "\u0000others",
  unallocated: "\u0000unallocated",
} as const;
export type GroupRow = CategoryRow & { children: CategoryRow[] };

/**
 * Gastos o ingresos del mes por GRUPO, con el detalle de sus categorías.
 * Un movimiento asignado al grupo directamente aparece como REPORT_KEYS.general.
 */
export async function getByCategory(
  familyId: string,
  s: ReportSubject,
  month: string,
  type: "INCOME" | "EXPENSE",
  t?: Messages,
): Promise<GroupRow[]> {
  const nameOf = (c: { name: string; systemKey: string | null }) =>
    t ? catName(c, t) : c.name;
  const { start, end } = monthRange(month);
  const groups = [
    ...sumBy(
      await loadRows(familyId, s, start, end, type),
      (r) => r.categoryId,
    ),
  ].map(([categoryId, cents]) => ({ categoryId, cents }));
  const ids = groups
    .map((g) => g.categoryId)
    .filter((id): id is string => id !== null);
  const cats = new Map(
    (
      await prisma.category.findMany({
        where: { id: { in: ids }, familyId },
        select: {
          id: true,
          name: true,
          systemKey: true,
          parent: { select: { id: true, name: true, systemKey: true } },
        },
      })
    ).map((c) => [c.id, c]),
  );

  const byGroup = new Map<
    string,
    { name: string; cents: number; children: Map<string, number> }
  >();
  for (const g of groups) {
    const cents = g.cents;
    const c = g.categoryId ? cats.get(g.categoryId) : undefined;
    const key = c ? (c.parent?.id ?? c.id) : "none";
    const name = c ? nameOf(c.parent ?? c) : REPORT_KEYS.uncategorized;
    const entry = byGroup.get(key) ?? {
      name,
      cents: 0,
      children: new Map<string, number>(),
    };
    entry.cents += cents;
    const child = c?.parent ? nameOf(c) : REPORT_KEYS.general;
    entry.children.set(child, (entry.children.get(child) ?? 0) + cents);
    byGroup.set(key, entry);
  }

  const total = [...byGroup.values()].reduce((sum, e) => sum + e.cents, 0);
  return [...byGroup.values()]
    .filter((e) => e.cents > 0)
    .sort((x, y) => y.cents - x.cents || x.name.localeCompare(y.name, "es"))
    .map((e) => {
      const kids = [...e.children.entries()].map(([name, cents]) => ({
        name,
        cents,
      }));
      // Si el grupo solo tiene la fila general no hace falta detalle.
      const children =
        kids.length === 1 && kids[0].name === REPORT_KEYS.general
          ? []
          : withShares(kids);
      return {
        name: e.name,
        cents: e.cents,
        share: total ? e.cents / total : 0,
        children,
      };
    });
}

/** Totales por método de pago. */
export async function getByPaymentMethod(
  familyId: string,
  s: ReportSubject,
  month: string,
  type: "INCOME" | "EXPENSE",
  t?: Messages,
) {
  const { start, end } = monthRange(month);
  const groups = [
    ...sumBy(
      await loadRows(familyId, s, start, end, type),
      (r) => r.paymentMethodId,
    ),
  ].map(([paymentMethodId, cents]) => ({ paymentMethodId, cents }));
  const ids = groups
    .map((g) => g.paymentMethodId)
    .filter((id): id is string => id !== null);
  const names = new Map(
    (
      await prisma.paymentMethod.findMany({
        where: { id: { in: ids }, familyId },
        select: { id: true, name: true, systemKey: true },
      })
    ).map((m) => [m.id, t ? pmName(m, t) : m.name]),
  );
  return withShares(
    groups.map((g) => ({
      name: g.paymentMethodId
        ? (names.get(g.paymentMethodId) ?? "—")
        : REPORT_KEYS.unspecified,
      cents: g.cents,
    })),
  );
}

/** Totales por "Para / De quién" (los 10 mayores; el resto se suma en REPORT_KEYS.others). */
export async function getByCounterparty(
  familyId: string,
  s: ReportSubject,
  month: string,
  type: "INCOME" | "EXPENSE",
) {
  const { start, end } = monthRange(month);
  const rows = withShares(
    [
      ...sumBy(
        await loadRows(familyId, s, start, end, type),
        (r) => r.counterparty,
      ),
    ]
      .filter(([name]) => name !== null)
      .map(([name, cents]) => ({ name: name!, cents })),
  );
  if (rows.length <= 10) return rows;
  const rest = rows.slice(10).reduce((a, r) => a + r.cents, 0);
  return withShares([
    ...rows.slice(0, 10),
    { name: REPORT_KEYS.others, cents: rest },
  ]).sort((x, y) =>
    x.name === REPORT_KEYS.others
      ? 1
      : y.name === REPORT_KEYS.others
        ? -1
        : y.cents - x.cents,
  );
}

/** Cuánto le toca a cada integrante de los gastos compartidos repartidos del mes. */
export async function getAllocationShares(familyId: string, month: string) {
  const { start, end } = monthRange(month);
  const [groups, unallocated] = await Promise.all([
    prisma.transactionAllocation.groupBy({
      by: ["userId"],
      where: {
        transaction: {
          familyId,
          deletedAt: null,
          scope: "SHARED",
          type: "EXPENSE",
          transactionDate: { gte: start, lt: end },
        },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        familyId,
        deletedAt: null,
        scope: "SHARED",
        type: "EXPENSE",
        transactionDate: { gte: start, lt: end },
        allocations: { none: {} },
      },
      _sum: { amount: true },
    }),
  ]);
  const users = new Map(
    (
      await prisma.user.findMany({
        where: { id: { in: groups.map((g) => g.userId) } },
        select: { id: true, name: true },
      })
    ).map((u) => [u.id, u.name]),
  );
  const rows = groups.map((g) => ({
    name: users.get(g.userId) ?? "—",
    cents: g._sum.amount ? toCents(g._sum.amount) : 0,
  }));
  const sinRepartir = unallocated._sum.amount
    ? toCents(unallocated._sum.amount)
    : 0;
  if (sinRepartir > 0)
    rows.push({ name: REPORT_KEYS.unallocated, cents: sinRepartir });
  return withShares(rows);
}

export function withShares(
  rows: { name: string; cents: number }[],
): CategoryRow[] {
  const total = rows.reduce((s, r) => s + r.cents, 0);
  return rows
    .filter((r) => r.cents > 0)
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name, "es"))
    .map((r) => ({ ...r, share: total ? r.cents / total : 0 }));
}
