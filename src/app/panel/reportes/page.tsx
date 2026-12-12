import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { MonthNav } from "@/components/month-nav";
import {
  EXPENSE_COLOR,
  INCOME_COLOR,
  TrendChart,
} from "@/components/report-charts";
import { Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { MONTH_RE, formatCents, todayIn } from "@/lib/money";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n";
import { formatMonth, formatPercent, formatShortMonth } from "@/i18n/format";
import { getT } from "@/i18n/server";
import {
  type CategoryRow,
  type GroupRow,
  REPORT_KEYS,
  getAllocationShares,
  getByCategory,
  getByCounterparty,
  getByPaymentMethod,
  getMonthlyTrend,
  getReportableOwners,
  resolveSubject,
} from "@/services/reports";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.reports.metaTitle} · FamilyFinance` };
}
const MUTED = "#a1a1aa";

export default async function ReportsPage({
  searchParams,
}: PageProps<"/panel/reportes">) {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const sp = await searchParams;
  const { t, locale } = await getT();
  const R = t.reports;
  const fx = { t, locale };
  const month =
    typeof sp.mes === "string" && MONTH_RE.test(sp.mes)
      ? sp.mes
      : todayIn(membership.family.timezone).slice(0, 7);
  const vista = typeof sp.vista === "string" ? sp.vista : "familia";

  // Sin permiso vigente de reportes → 404 (no revela si la persona existe).
  const subject = await resolveSubject(familyId, user, vista);
  if (!subject) notFound();

  const [owners, trend, expenses, incomes, methods, payees, payers, shares] =
    await Promise.all([
      getReportableOwners(familyId, user.id),
      getMonthlyTrend(familyId, subject, month, 6),
      getByCategory(familyId, subject, month, "EXPENSE", t),
      getByCategory(familyId, subject, month, "INCOME", t),
      getByPaymentMethod(familyId, subject, month, "EXPENSE", t),
      getByCounterparty(familyId, subject, month, "EXPENSE"),
      getByCounterparty(familyId, subject, month, "INCOME"),
      subject.kind === "family"
        ? getAllocationShares(familyId, month)
        : Promise.resolve([]),
    ]);

  const href = (m: string, v = vista) =>
    `/panel/reportes?vista=${encodeURIComponent(v)}&mes=${m}`;
  const current = trend[trend.length - 1];
  const chartData = trend.map((p) => ({
    label: formatShortMonth(p.month, locale),
    income: p.incomeCents,
    expense: p.expenseCents,
  }));
  const tabs = [
    { v: "familia", label: R.tabFamily },
    { v: "mio", label: R.tabMine },
    ...owners.map((o) => ({ v: o.id, label: o.name })),
  ];
  const family = subject.kind === "family";
  const who = family
    ? R.whoFamily
    : subject.isMe
      ? R.whoMine
      : R.whoOther(subject.name);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">
            {R.metaTitle}
          </h1>
          <p className="mt-1 text-zinc-600">{R.statsOf(who)}</p>
        </div>
        <MonthNav month={month} href={(m) => href(m)} />
      </div>

      <nav aria-label={R.whatToSee} className="mt-4 flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <Link
            key={tab.v}
            href={href(month, tab.v)}
            aria-current={tab.v === vista ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${
              tab.v === vista
                ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-800"
                : "border-zinc-300 text-zinc-600 hover:bg-zinc-100"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat
          label={`${t.common.incomes} · ${formatMonth(month, locale)}`}
          cents={current.incomeCents}
        />
        <Stat
          label={`${t.common.expenses} · ${formatMonth(month, locale)}`}
          cents={current.expenseCents}
        />
        <Stat label={t.common.balance} cents={current.balanceCents} signed />
      </div>

      {/* En pantallas grandes: gráfico a la izquierda y desglose principal a la derecha. */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <h2 className="font-semibold text-zinc-900">{R.trend}</h2>
          <div className="mt-3">
            <TrendChart data={chartData} />
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-zinc-600 hover:text-zinc-900">
              {R.asTable}
            </summary>
            <table className="mt-2 w-full text-left tabular-nums">
              <thead className="text-xs text-zinc-500">
                <tr>
                  <th className="py-1 font-medium">{R.month}</th>
                  <th className="py-1 text-right font-medium">
                    {t.common.incomes}
                  </th>
                  <th className="py-1 text-right font-medium">
                    {t.common.expenses}
                  </th>
                  <th className="py-1 text-right font-medium">
                    {t.common.balance}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-zinc-800">
                {trend.map((p) => (
                  <tr key={p.month}>
                    <td className="py-1.5">{formatMonth(p.month, locale)}</td>
                    <td className="py-1.5 text-right">
                      {formatCents(p.incomeCents)}
                    </td>
                    <td className="py-1.5 text-right">
                      {formatCents(p.expenseCents)}
                    </td>
                    <td
                      className={`py-1.5 text-right ${p.balanceCents < 0 ? "text-red-700" : ""}`}
                    >
                      {formatCents(p.balanceCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Card>

        <Section title={R.expenseByGroup}>
          <GroupBreakdown
            rows={expenses}
            color={EXPENSE_COLOR}
            empty={R.noExpenses}
            fx={fx}
          />
        </Section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 2xl:grid-cols-4">
        <Section title={R.incomeByGroup}>
          <GroupBreakdown
            rows={incomes}
            color={INCOME_COLOR}
            empty={R.noIncomes}
            fx={fx}
          />
        </Section>
        <Section title={R.byMethod}>
          <Breakdown
            rows={methods.map((r) => ({
              ...r,
              muted: r.name === REPORT_KEYS.unspecified,
            }))}
            color={EXPENSE_COLOR}
            empty={R.noExpenses}
            fx={fx}
          />
        </Section>
        <Section title={R.paidTo} note={R.paidToNote}>
          <Breakdown
            rows={payees}
            color={EXPENSE_COLOR}
            empty={R.noPayee}
            fx={fx}
          />
        </Section>
        {family ? (
          <Section title={R.shares} note={R.sharesNote}>
            <Breakdown
              rows={shares.map((r) => ({
                ...r,
                muted: r.name === REPORT_KEYS.unallocated,
              }))}
              color={EXPENSE_COLOR}
              empty={R.noShared}
              fx={fx}
            />
          </Section>
        ) : (
          <Section title={R.receivedFrom} note={R.receivedFromNote}>
            <Breakdown
              rows={payers}
              color={INCOME_COLOR}
              empty={R.noPayer}
              fx={fx}
            />
          </Section>
        )}
      </div>

      <p className="mt-4 text-xs text-zinc-500">
        {family ? R.footFamily : subject.isMe ? R.footMine : R.footOther}
      </p>
    </>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <h2 className="font-semibold text-zinc-900">{title}</h2>
      {note && <p className="text-xs text-zinc-500">{note}</p>}
      {children}
    </Card>
  );
}

function Stat({
  label,
  cents,
  signed,
}: {
  label: string;
  cents: number;
  signed?: boolean;
}) {
  return (
    <Card>
      <p className="text-xs text-zinc-500">{label}</p>
      <p
        className={`mt-1 text-xl font-semibold tabular-nums ${signed && cents < 0 ? "text-red-700" : "text-zinc-900"}`}
      >
        {formatCents(cents)}
      </p>
    </Card>
  );
}

function Bar({
  value,
  max,
  color,
}: {
  value: number;
  max: number;
  color: string;
}) {
  return (
    <div className="mt-1 h-2 rounded-full bg-zinc-100" aria-hidden>
      <div
        className="h-2 rounded-full"
        style={{
          width: `${Math.max(2, (value / max) * 100)}%`,
          background: color,
        }}
      />
    </div>
  );
}

type Fx = { t: Messages; locale: Locale };

/** Traduce los nombres especiales (REPORT_KEYS); el resto se muestra tal cual. */
function rowName(name: string, t: Messages) {
  const entry = Object.entries(REPORT_KEYS).find(([, v]) => v === name);
  return entry ? t.reports[entry[0] as keyof typeof REPORT_KEYS] : name;
}

function Amount({ row, locale }: { row: CategoryRow; locale: Locale }) {
  return (
    <span className="shrink-0 tabular-nums text-zinc-700">
      {formatCents(row.cents)}{" "}
      <span className="text-xs text-zinc-500">
        · {formatPercent(row.share, locale)}
      </span>
    </span>
  );
}

/** Barras horizontales en HTML: legibles, accesibles y con valor siempre visible. */
function Breakdown({
  rows,
  color,
  empty,
  fx,
}: {
  rows: (CategoryRow & { muted?: boolean })[];
  color: string;
  empty: string;
  fx: Fx;
}) {
  if (rows.length === 0)
    return <p className="mt-3 text-sm text-zinc-600">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.cents));
  return (
    <ul className="mt-3 flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-zinc-800">
              {rowName(r.name, fx.t)}
            </span>
            <Amount row={r} locale={fx.locale} />
          </div>
          <Bar value={r.cents} max={max} color={r.muted ? MUTED : color} />
        </li>
      ))}
    </ul>
  );
}

/** Grupo con su total y, debajo, el detalle de sus categorías. */
function GroupBreakdown({
  rows,
  color,
  empty,
  fx,
}: {
  rows: GroupRow[];
  color: string;
  empty: string;
  fx: Fx;
}) {
  if (rows.length === 0)
    return <p className="mt-3 text-sm text-zinc-600">{empty}</p>;
  const max = rows[0].cents;
  return (
    <ul className="mt-3 flex flex-col gap-3">
      {rows.map((g) => (
        <li key={g.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-zinc-900">
              {rowName(g.name, fx.t)}
            </span>
            <Amount row={g} locale={fx.locale} />
          </div>
          <Bar
            value={g.cents}
            max={max}
            color={g.name === REPORT_KEYS.uncategorized ? MUTED : color}
          />
          {g.children.length > 0 && (
            <ul className="ml-3 mt-1.5 flex flex-col gap-0.5 border-l border-zinc-200 pl-3 text-xs">
              {g.children.map((c) => (
                <li
                  key={c.name}
                  className="flex justify-between gap-3 text-zinc-600"
                >
                  <span className="truncate">{rowName(c.name, fx.t)}</span>
                  <span className="shrink-0 tabular-nums">
                    {formatCents(c.cents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
