import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { MonthNav } from "@/components/month-nav";
import { EXPENSE_COLOR, INCOME_COLOR, TrendChart } from "@/components/report-charts";
import { Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { MONTH_RE, formatCents, formatMonth, monthRange, todayIn } from "@/lib/money";
import {
  type CategoryRow,
  type GroupRow,
  getAllocationShares,
  getByCategory,
  getByCounterparty,
  getByPaymentMethod,
  getMonthlyTrend,
  getReportableOwners,
  resolveSubject,
} from "@/services/reports";

export const metadata: Metadata = { title: "Reportes · FamilyFinance" };

const shortMonth = new Intl.DateTimeFormat("es", { month: "short", timeZone: "UTC" });
const pct = new Intl.NumberFormat("es", { style: "percent", maximumFractionDigits: 0 });
const MUTED = "#a1a1aa";

export default async function ReportsPage({ searchParams }: PageProps<"/panel/reportes">) {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const sp = await searchParams;
  const month = typeof sp.mes === "string" && MONTH_RE.test(sp.mes) ? sp.mes : todayIn(membership.family.timezone).slice(0, 7);
  const vista = typeof sp.vista === "string" ? sp.vista : "familia";

  // Sin permiso vigente de reportes → 404 (no revela si la persona existe).
  const subject = await resolveSubject(familyId, user, vista);
  if (!subject) notFound();

  const [owners, trend, expenses, incomes, methods, payees, payers, shares] = await Promise.all([
    getReportableOwners(familyId, user.id),
    getMonthlyTrend(familyId, subject, month, 6),
    getByCategory(familyId, subject, month, "EXPENSE"),
    getByCategory(familyId, subject, month, "INCOME"),
    getByPaymentMethod(familyId, subject, month, "EXPENSE"),
    getByCounterparty(familyId, subject, month, "EXPENSE"),
    getByCounterparty(familyId, subject, month, "INCOME"),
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
  const family = subject.kind === "family";
  const who = family ? "la familia" : subject.isMe ? "tus movimientos privados" : `los movimientos privados de ${subject.name}`;
  const sharedNote = family ? "Solo movimientos compartidos." : undefined;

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

      {/* En pantallas grandes: gráfico a la izquierda y desglose principal a la derecha. */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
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

        <Section title="Gastos por grupo" note={sharedNote}>
          <GroupBreakdown rows={expenses} color={EXPENSE_COLOR} empty="No hay gastos este mes." />
        </Section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 2xl:grid-cols-4">
        <Section title="Ingresos por grupo" note={sharedNote}>
          <GroupBreakdown rows={incomes} color={INCOME_COLOR} empty="No hay ingresos este mes." />
        </Section>
        <Section title="Gastos por método de pago" note={sharedNote}>
          <Breakdown rows={methods.map((r) => ({ ...r, muted: r.name === "Sin indicar" }))} color={EXPENSE_COLOR} empty="No hay gastos este mes." />
        </Section>
        <Section title="¿A quién se pagó?" note={family ? "Compartidos con «Para quién»." : "Gastos con «Para quién»."}>
          <Breakdown rows={payees} color={EXPENSE_COLOR} empty="Ningún gasto indica para quién fue." />
        </Section>
        {family ? (
          <Section title="Reparto de los gastos compartidos" note="Cuánto le toca a cada integrante.">
            <Breakdown
              rows={shares.map((r) => ({ ...r, muted: r.name === "Sin repartir" }))}
              color={EXPENSE_COLOR}
              empty="No hay gastos compartidos este mes."
            />
          </Section>
        ) : (
          <Section title="¿De quién se recibió?" note="Ingresos con «De quién».">
            <Breakdown rows={payers} color={INCOME_COLOR} empty="Ningún ingreso indica de quién fue." />
          </Section>
        )}
      </div>

      <p className="mt-4 text-xs text-zinc-500">
        {family
          ? "La evolución mensual incluye los movimientos privados de cada integrante, solo como total. Los desgloses usan únicamente los compartidos."
          : "Para ver los reportes de otra persona necesitas su permiso (en Privacidad)."}
      </p>
    </>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="font-semibold text-zinc-900">{title}</h2>
      {note && <p className="text-xs text-zinc-500">{note}</p>}
      {children}
    </Card>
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

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div className="mt-1 h-2 rounded-full bg-zinc-100" aria-hidden>
      <div className="h-2 rounded-full" style={{ width: `${Math.max(2, (value / max) * 100)}%`, background: color }} />
    </div>
  );
}

function Amount({ row }: { row: CategoryRow }) {
  return (
    <span className="shrink-0 tabular-nums text-zinc-700">
      {formatCents(row.cents)} <span className="text-xs text-zinc-500">· {pct.format(row.share)}</span>
    </span>
  );
}

/** Barras horizontales en HTML: legibles, accesibles y con valor siempre visible. */
function Breakdown({ rows, color, empty }: { rows: (CategoryRow & { muted?: boolean })[]; color: string; empty: string }) {
  if (rows.length === 0) return <p className="mt-3 text-sm text-zinc-600">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.cents));
  return (
    <ul className="mt-3 flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-zinc-800">{r.name}</span>
            <Amount row={r} />
          </div>
          <Bar value={r.cents} max={max} color={r.muted ? MUTED : color} />
        </li>
      ))}
    </ul>
  );
}

/** Grupo con su total y, debajo, el detalle de sus categorías. */
function GroupBreakdown({ rows, color, empty }: { rows: GroupRow[]; color: string; empty: string }) {
  if (rows.length === 0) return <p className="mt-3 text-sm text-zinc-600">{empty}</p>;
  const max = rows[0].cents;
  return (
    <ul className="mt-3 flex flex-col gap-3">
      {rows.map((g) => (
        <li key={g.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-zinc-900">{g.name}</span>
            <Amount row={g} />
          </div>
          <Bar value={g.cents} max={max} color={g.name === "Sin categoría" ? MUTED : color} />
          {g.children.length > 0 && (
            <ul className="ml-3 mt-1.5 flex flex-col gap-0.5 border-l border-zinc-200 pl-3 text-xs">
              {g.children.map((c) => (
                <li key={c.name} className="flex justify-between gap-3 text-zinc-600">
                  <span className="truncate">{c.name}</span>
                  <span className="shrink-0 tabular-nums">{formatCents(c.cents)}</span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
