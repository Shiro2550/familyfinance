import { categoryLabel } from "@/lib/catalog-rules";
import type { Metadata } from "next";
import { FinanceCalendar, type CalendarItem } from "@/components/finance-calendar";
import { requireActiveMemberPage } from "@/lib/dal";
import { MONTH_RE, dateToInput, monthRange, toCents, todayIn } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { canEditTransaction, getVisibleWhere } from "@/services/transactions";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.cal.metaTitle} · FamilyFinance` };
}

export default async function CalendarPage({ searchParams }: PageProps<"/panel/calendario">) {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const sp = await searchParams;
  const { t: tr } = await getT();
  const today = todayIn(membership.family.timezone);
  const month = typeof sp.mes === "string" && MONTH_RE.test(sp.mes) ? sp.mes : today.slice(0, 7);

  // La cuadrícula del mes muestra también días del mes anterior y siguiente.
  const { start, end } = monthRange(month);
  const gridStart = new Date(start.getTime() - 7 * 86_400_000);
  const gridEnd = new Date(end.getTime() + 14 * 86_400_000);

  // El calendario usa transactionDate (fecha del movimiento), no createdAt.
  const rows = await prisma.transaction.findMany({
    where: { AND: [await getVisibleWhere(familyId, user.id), { transactionDate: { gte: gridStart, lt: gridEnd } }] },
    orderBy: [{ transactionDate: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      type: true,
      scope: true,
      amount: true,
      description: true,
      transactionDate: true,
      createdById: true,
      ownerUserId: true,
      category: { select: { name: true, systemKey: true, parent: { select: { name: true, systemKey: true } } } },
    },
  });

  const items: CalendarItem[] = rows.map((t) => ({
    id: t.id,
    date: dateToInput(t.transactionDate),
    type: t.type,
    scope: t.scope,
    cents: toCents(t.amount),
    label: t.description || (t.category && categoryLabel(t.category, tr)) || (t.type === "INCOME" ? tr.common.income : tr.common.expense),
    category: (t.category ? categoryLabel(t.category, tr) : null),
    editable: canEditTransaction(t, user.id),
  }));

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold text-zinc-900">{tr.cal.metaTitle}</h1>
      <p className="mb-5 text-sm text-zinc-600">
        {tr.cal.intro}
      </p>
      <FinanceCalendar month={month} today={today} items={items} />
    </>
  );
}
