import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MonthNav } from "@/components/month-nav";
import { EXPENSE_COLOR, INCOME_COLOR, TrendChart } from "@/components/report-charts";
import { Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { MONTH_RE, formatCents, formatMonth, monthRange, todayIn } from "@/lib/money";
import {
  type CategoryRow,
  getAllocationShares,
  getByCategory,
  getMonthlyTrend,
  getReportableOwners,
  resolveSubject,
} from "@/services/reports";

export const metadata: Metadata = { title: "Reportes · FamilyFinance" };

const shortMonth = new Intl.DateTimeFormat("es", { month: "short", timeZone: "UTC" });
const pct = new Intl.NumberFormat("es", { style: "percent", maximumFractionDigits: 0 });

export default async function ReportsPage({ searchParams }: PageProps<"/panel/reportes">) {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const sp = await searchParams;
  const month = typeof sp.mes === "string" && MONTH_RE.test(sp.mes) ? sp.mes : todayIn(membership.family.timezone).slice(0, 7);
  const vista = typeof sp.vista === "string" ? sp.vista : "familia";

  // Sin permiso vigente de reportes → 404 (no revela si la persona existe).
  const subject = await resolveSubject(familyId, user, vista);
  if (!subject) notFound();

  const [owners, trend, expenses, incomes, shares] = await Promise.all([
    getReportableOwners(familyId, user.id),
    getMonthlyTrend(familyId, subject, month, 6),
    getByCategory(familyId, subject, month, "EXPENSE"),
    getByCategory(familyId, subject, month, "INCOME"),
    subject.kind === "family" ? getAllocationShares(familyId, month) : Promise.resolve([]),
  ]);

  const href = (m: string, v = vista) => `/panel/reportes?vista=${encodeURIComponent(v)}&mes=${m}`;
  const current = trend[trend.length - 1];
  const chartData = trend.map((p) => ({
    label: shortMonth.format(monthRange(p.month).start).replace(".", ""),
    income: p.incomeCents,
    expense: p.expenseCents,
  }));
  const tabs = [
    { v: "familia", label: "Familia" },
    { v: "mio", label: "Mis movimientos" },
    ...owners.map((o) => ({ v: o.id, label: o.name })),
  ];
  const who =
    subject.kind === "family" ? "la familia" : subject.isMe ? "tus movimientos privados" : `los movimientos privados de ${subject.name}`;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Reportes</h1>
          <p className="mt-1 text-zinc-600">Estadísticas de {who}.</p>
        </div>
        <MonthNav month={month} href={(m) => href(m)} />
      </div>

      <nav aria-label="Qué ver" className="mt-4 flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <Link
            key={t.v}
            href={href(month, t.v)}
            aria-current={t.v === vista ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${
              t.v === vista
                ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-800"
                : "border-zinc-300 text-zinc-600 hover:bg-zinc-100"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label={`Ingresos · ${formatMonth(month)}`} cents={current.incomeCents} />
        <Stat label={`Gastos · ${formatMonth(month)}`} cents={current.expenseCents} />
        <Stat label="Balance" cents={current.balanceCents} signed />
      </div>

      <Card className="mt-4">
        <h2 className="font-semibold text-zinc-900">Ingresos y gastos de los últimos 6 meses</h2>
        <div className="mt-3">
          <TrendChart data={chartData} />
        </div>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-zinc-600 hover:text-zinc-900">Ver como tabla</summary>
          <table className="mt-2 w-full text-left tabular-nums">
            <thead className="text-xs text-zinc-500">
              <tr>
                <th className="py-1 font-medium">Mes</th>
                <th className="py-1 text-right font-medium">Ingresos</th>
                <th className="py-1 text-right font-medium">Gastos</th>
                <th className="py-1 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-800">
              {trend.map((p) => (
                <tr key={p.month}>
                  <td className="py-1.5">{formatMonth(p.month)}</td>
                  <td className="py-1.5 text-right">{formatCents(p.incomeCents)}</td>
                  <td className="py-1.5 text-right">{formatCents(p.expenseCents)}</td>
                  <td className={`py-1.5 text-right ${p.balanceCents < 0 ? "text-red-700" : ""}`}>{formatCents(p.balanceCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold text-zinc-900">Gastos por categoría</h2>
          {subject.kind === "family" && <p className="text-xs text-zinc-500">Solo movimientos compartidos.</p>}
          <Breakdown rows={expenses} color={EXPENSE_COLOR} empty="No hay gastos este mes." />
        </Card>
        <Card>
          <h2 className="font-semibold text-zinc-900">Ingresos por categoría</h2>
          {subject.kind === "family" && <p className="text-xs text-zinc-500">Solo movimientos compartidos.</p>}
          <Breakdown rows={incomes} color={INCOME_COLOR} empty="No hay ingresos este mes." />
        </Card>
      </div>

      {subject.kind === "family" && (
        <Card className="mt-4">
          <h2 className="font-semibold text-zinc-900">Reparto de los gastos compartidos</h2>
          <p className="text-xs text-zinc-500">Cuánto le toca a cada integrante según los repartos del mes.</p>
          <Breakdown rows={shares.map((r) => ({ ...r, muted: r.name === "Sin repartir" }))} color={EXPENSE_COLOR} empty="No hay gastos compartidos este mes." />
        </Card>
      )}

      <p className="mt-4 text-xs text-zinc-500">
        {subject.kind === "family"
          ? "La evolución mensual incluye los movimientos privados de cada integrante, solo como total. Los desgloses usan únicamente los compartidos."
          : "Para ver los reportes de otra persona necesitas su permiso (en Privacidad)."}
      </p>
    </>
  );
}

function Stat({ label, cents, signed }: { label: string; cents: number; signed?: boolean }) {
  return (
    <Card>
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${signed && cents < 0 ? "text-red-700" : "text-zinc-900"}`}>
        {formatCents(cents)}
      </p>
    </Card>
  );
}

/** Barras horizontales en HTML: legibles, accesibles y con valor siempre visible. */
function Breakdown({ rows, color, empty }: { rows: (CategoryRow & { muted?: boolean })[]; color: string; empty: string }) {
  if (rows.length === 0) return <p className="mt-3 text-sm text-zinc-600">{empty}</p>;
  const max = rows[0].cents;
  return (
    <ul className="mt-3 flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-zinc-800">{r.name}</span>
            <span className="tabular-nums text-zinc-700">
              {formatCents(r.cents)} <span className="text-xs text-zinc-500">· {pct.format(r.share)}</span>
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-zinc-100" aria-hidden>
            <div className="h-2 rounded-full" style={{ width: `${Math.max(2, (r.cents / max) * 100)}%`, background: r.muted ? "#a1a1aa" : color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
