import { categoryLabel } from "@/lib/catalog-rules";
import type { Metadata } from "next";
import Link from "next/link";
import { CreateFamilyForm, JoinFamilyForm } from "@/components/family-forms";
import { MonthNav } from "@/components/month-nav";
import { Badge, Card } from "@/components/ui";
import { getCurrentUser } from "@/lib/dal";
import { MONTH_RE, formatCents, formatDay, formatMonth, monthRange, toCents, todayIn } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import {
  getFamilyTotals,
  getMyAllocationTotals,
  getMyIndividualTotals,
  getSharedTotals,
} from "@/services/consolidation";
import { getVisibleWhere } from "@/services/transactions";

export const metadata: Metadata = { title: "Panel · FamilyFinance" };

export default async function PanelPage({ searchParams }: PageProps<"/panel">) {
  const user = await getCurrentUser();
  const m = user.membership;
  const firstName = user.name.split(" ")[0];

  // Sin familia: crear una o unirse con un código.
  if (!m) {
    return (
      <>
        <h1 className="text-2xl font-semibold text-zinc-900">Hola, {firstName}</h1>
        <p className="mt-1 text-zinc-600">Para empezar, crea tu familia o únete a una con un código.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Card>
            <h2 className="font-semibold text-zinc-900">Crear una familia</h2>
            <p className="mb-4 mt-1 text-sm text-zinc-600">Serás el padre o madre administrador e invitarás al resto.</p>
            <CreateFamilyForm />
          </Card>
          <Card>
            <h2 className="font-semibold text-zinc-900">Unirme con un código</h2>
            <p className="mb-4 mt-1 text-sm text-zinc-600">
              Usa el código que te envió un familiar. Debe ser para tu correo ({user.email}).
            </p>
            <JoinFamilyForm />
          </Card>
        </div>
      </>
    );
  }

  if (m.status !== "ACTIVE") {
    return (
      <Card>
        <h1 className="text-lg font-semibold text-zinc-900">Tu acceso está desactivado</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Un padre o madre de la familia <strong>{m.family.name}</strong> desactivó tu cuenta en la familia. Pídele que
          la reactive.
        </p>
      </Card>
    );
  }

  const sp = await searchParams;
  const familyId = m.family.id;
  const month =
    typeof sp.mes === "string" && MONTH_RE.test(sp.mes) ? sp.mes : todayIn(m.family.timezone).slice(0, 7);
  const range = monthRange(month);

  const [family, shared, mine, myShare, recent] = await Promise.all([
    getFamilyTotals(familyId, range),
    getSharedTotals(familyId, range),
    getMyIndividualTotals(familyId, user.id, range),
    getMyAllocationTotals(familyId, user.id, range),
    prisma.transaction.findMany({
      where: { AND: [await getVisibleWhere(familyId, user.id), { transactionDate: { gte: range.start, lt: range.end } }] },
      orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
      take: 8,
      select: {
        id: true,
        type: true,
        scope: true,
        amount: true,
        description: true,
        transactionDate: true,
        category: { select: { name: true, parent: { select: { name: true } } } },
      },
    }),
  ]);

  const balancePositive = family.balanceCents >= 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Hola, {firstName}</h1>
          <p className="mt-1 flex items-center gap-2 text-zinc-600">
            {m.family.name}
            <Badge tone={m.role === "PARENT" ? "emerald" : "zinc"}>{m.role === "PARENT" ? "Padre/Madre" : "Miembro"}</Badge>
          </p>
        </div>
        <MonthNav month={month} href={(mes) => `/panel?mes=${mes}`} />
      </div>

      {/* Pantallas grandes: resumen a la izquierda, últimos movimientos a la derecha. */}
      <div className="mt-6 grid gap-4 xl:grid-cols-3 xl:items-start">
        <div className="xl:col-span-2">
        {/* Resumen familiar */}
        <section aria-labelledby="family-summary" >
          <h2 id="family-summary" className="mb-2 text-sm font-medium text-zinc-500">
            Resumen de la familia · {formatMonth(month)}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Ingresos" value={formatCents(family.incomeCents)} tone="emerald" />
            <Stat label="Gastos" value={formatCents(family.expenseCents)} tone="red" />
            <Stat
              label="Balance"
              value={`${balancePositive ? "" : "−"}${formatCents(Math.abs(family.balanceCents))}`}
              tone={balancePositive ? "zinc" : "red"}
              hint={family.count === 0 ? "Sin movimientos este mes" : `${family.count} movimiento${family.count === 1 ? "" : "s"}`}
              strong
            />
          </div>
        </section>

        {/* Lo del usuario */}
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Card>
            <h2 className="text-sm font-medium text-zinc-500">Mis movimientos privados</h2>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
              <MiniStat label="Ingresos" cents={mine.incomeCents} />
              <MiniStat label="Gastos" cents={mine.expenseCents} />
              <MiniStat label="Balance" cents={mine.balanceCents} signed />
            </dl>
          </Card>
          <Card>
            <h2 className="text-sm font-medium text-zinc-500">Compartidos de la familia</h2>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
              <MiniStat label="Ingresos" cents={shared.incomeCents} />
              <MiniStat label="Gastos" cents={shared.expenseCents} />
              <MiniStat label="Mi parte de gastos" cents={myShare.expenseCents} />
            </dl>
            {myShare.count === 0 && shared.count > 0 && (
              <p className="mt-2 text-xs text-zinc-500">Ningún gasto compartido de este mes te tiene asignada una parte.</p>
            )}
          </Card>
        </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <QuickLink href="/panel/movimientos/nuevo?tipo=gasto" title="Registrar un gasto" hint="Solo tuyo o de la familia" />
          <QuickLink href="/panel/movimientos/nuevo?tipo=ingreso" title="Registrar un ingreso" hint="Salario, negocio, regalos…" />
          <QuickLink href={`/panel/calendario?mes=${month}`} title="Ver calendario" hint="Movimientos por fecha" />
        </div>

          </div>
        {/* Últimos movimientos */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-5 pt-5">
            <h2 className="font-semibold text-zinc-900">Últimos movimientos</h2>
            <Link href={`/panel/movimientos?mes=${month}`} className="text-sm font-medium text-emerald-700 hover:underline">
              Ver todos →
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-5 pb-5 pt-3 text-sm text-zinc-600">No hay movimientos visibles en este mes.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900">
                      {t.description || (t.category && categoryLabel(t.category)) || (t.type === "INCOME" ? "Ingreso" : "Gasto")}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {formatDay(t.transactionDate)} · {t.scope === "SHARED" ? "Compartido" : "Privado"}
                    </p>
                  </div>
                  <p className={`text-sm font-semibold tabular-nums ${t.type === "INCOME" ? "text-emerald-700" : "text-red-700"}`}>
                    {t.type === "INCOME" ? "+" : "−"}
                    {formatCents(toCents(t.amount))}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        </div>

      <p className="mt-4 text-xs text-zinc-500">
        El resumen de la familia suma todos los movimientos, incluidos los privados de cada integrante (solo como
        total). Un gasto repartido cuenta una sola vez.
      </p>
    </>
  );
}

function Stat({
  label,
  value,
  tone,
  hint,
  strong,
}: {
  label: string;
  value: string;
  tone: "emerald" | "red" | "zinc";
  hint?: string;
  strong?: boolean;
}) {
  const color = { emerald: "text-emerald-700", red: "text-red-700", zinc: "text-zinc-900" }[tone];
  return (
    <Card className={strong ? "border-zinc-300" : ""}>
      <p className="text-sm text-zinc-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums sm:text-3xl ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </Card>
  );
}

function MiniStat({ label, cents, signed }: { label: string; cents: number; signed?: boolean }) {
  const negative = signed && cents < 0;
  return (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className={`mt-0.5 font-semibold tabular-nums ${negative ? "text-red-700" : "text-zinc-900"}`}>
        {negative ? "−" : ""}
        {formatCents(Math.abs(cents))}
      </dd>
    </div>
  );
}

function QuickLink({ href, title, hint }: { href: string; title: string; hint: string }) {
  return (
    <Link
      href={href}
      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40"
    >
      <p className="font-medium text-zinc-900">{title} →</p>
      <p className="mt-0.5 text-sm text-zinc-500">{hint}</p>
    </Link>
  );
}
