import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { Alert, Badge, Card, inputClass } from "@/components/ui";
import { categoryLabel, toTree } from "@/lib/catalog-rules";
import { getUsableCategories, getUsablePaymentMethods } from "@/services/catalog";
import { requireActiveMemberPage } from "@/lib/dal";
import { MONTH_RE, formatCents, monthRange, shiftMonth, toCents, todayIn } from "@/lib/money";
import { formatDay, formatMonth } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { pmName } from "@/i18n";
import { prisma } from "@/lib/prisma";
import { canRequestDeletion } from "@/services/deletions";
import { canEditTransaction, getVisibleWhere } from "@/services/transactions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.tx.metaTitle} · FamilyFinance` };
}

export default async function TransactionsPage({ searchParams }: PageProps<"/panel/movimientos">) {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const sp = await searchParams;
  const { t: tr, locale } = await getT();
  const OK_MESSAGES: Record<string, string> = {
    creado: tr.tx.okCreated,
    editado: tr.tx.okEdited,
    "sin-cambios": tr.tx.okUnchanged,
  };
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

  const month = MONTH_RE.test(str(sp.mes)) ? str(sp.mes) : todayIn(membership.family.timezone).slice(0, 7);
  const tipo = ["ingreso", "gasto"].includes(str(sp.tipo)) ? str(sp.tipo) : "";
  const alcance = ["mio", "compartido"].includes(str(sp.alcance)) ? str(sp.alcance) : "";
  const ok = OK_MESSAGES[str(sp.ok)];
  const q = str(sp.q).trim().slice(0, 100);
  const [categories, methods] = await Promise.all([
    getUsableCategories(familyId, user.id, tr),
    getUsablePaymentMethods(familyId, user.id, tr),
  ]);
  const cat = categories.find((c) => c.id === str(sp.cat));
  const metodo = methods.find((m) => m.id === str(sp.metodo));
  // Filtrar por un grupo incluye también sus categorías.
  const catIds = cat ? [cat.id, ...categories.filter((c) => c.parentId === cat.id).map((c) => c.id)] : [];

  const { start, end } = monthRange(month);
  const where: Prisma.TransactionWhereInput = {
    AND: [
      await getVisibleWhere(familyId, user.id),
      { transactionDate: { gte: start, lt: end } },
      tipo ? { type: tipo === "ingreso" ? "INCOME" : "EXPENSE" } : {},
      alcance ? { scope: alcance === "mio" ? "INDIVIDUAL" : "SHARED" } : {},
      cat ? { categoryId: { in: catIds } } : {},
      metodo ? { paymentMethodId: metodo.id } : {},
      q
        ? {
            OR: [
              { description: { contains: q, mode: "insensitive" } },
              { counterparty: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const transactions = await prisma.transaction.findMany({
    where,
    orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      type: true,
      scope: true,
      amount: true,
      description: true,
      transactionDate: true,
      createdById: true,
      ownerUserId: true,
      counterparty: true,
      category: { select: { name: true, systemKey: true, parent: { select: { name: true, systemKey: true } } } },
      paymentMethod: { select: { name: true, systemKey: true } },
      createdBy: { select: { name: true } },
      owner: { select: { name: true } },
      deletionRequests: { where: { status: "PENDING" }, select: { id: true } },
      allocations: { select: { amount: true, user: { select: { name: true } } } },
    },
  });

  const totalIn = transactions.filter((t) => t.type === "INCOME").reduce((a, t) => a + toCents(t.amount), 0);
  const totalOut = transactions.filter((t) => t.type === "EXPENSE").reduce((a, t) => a + toCents(t.amount), 0);
  const filtered = Boolean(q || cat || metodo || tipo || alcance);

  const link = (changes: Record<string, string>) => {
    const q2 = new URLSearchParams({ mes: month, tipo, alcance, q, cat: cat?.id ?? "", metodo: metodo?.id ?? "", ...changes });
    const qs = q2;
    for (const [k, v] of [...qs.entries()]) if (!v) qs.delete(k);
    return `/panel/movimientos?${qs}`;
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-zinc-900">{tr.tx.metaTitle}</h1>
        <Link
          href="/panel/movimientos/nuevo"
          className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {tr.tx.newButton}
        </Link>
      </div>

      {ok && (
        <div className="mt-4">
          <Alert kind="success">{ok}</Alert>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link href={link({ mes: shiftMonth(month, -1) })} aria-label={tr.common.prevMonth} className="rounded-lg px-2.5 py-1.5 text-zinc-600 hover:bg-zinc-200">
            ←
          </Link>
          <p className="min-w-40 text-center font-medium text-zinc-900">{formatMonth(month, locale)}</p>
          <Link href={link({ mes: shiftMonth(month, 1) })} aria-label={tr.common.nextMonth} className="rounded-lg px-2.5 py-1.5 text-zinc-600 hover:bg-zinc-200">
            →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <FilterGroup
            current={tipo}
            options={[
              ["", tr.tx.all],
              ["gasto", tr.tx.expenses],
              ["ingreso", tr.tx.incomes],
            ]}
            href={(v) => link({ tipo: v })}
          />
          <FilterGroup
            current={alcance}
            options={[
              ["", tr.tx.all],
              ["mio", tr.tx.mine],
              ["compartido", tr.tx.shared],
            ]}
            href={(v) => link({ alcance: v })}
          />
        </div>
      </div>

      <form action="/panel/movimientos" className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1.2fr_auto_auto]">
        <input type="hidden" name="mes" value={month} />
        {tipo && <input type="hidden" name="tipo" value={tipo} />}
        {alcance && <input type="hidden" name="alcance" value={alcance} />}
        <input
          name="q"
          defaultValue={q}
          aria-label={tr.tx.search}
          placeholder={tr.tx.searchPh}
          className={inputClass}
        />
        <select name="cat" defaultValue={cat?.id ?? ""} aria-label={tr.tx.category} className={inputClass}>
          <option value="">{tr.tx.allCategories}</option>
          {toTree(categories, locale).map((g) => (
            <optgroup key={g.id} label={tr.tx.groupType(g.name, g.type === "INCOME")}>
              <option value={g.id}>{g.children.length ? tr.tx.wholeGroup(g.name) : g.name}</option>
              {g.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select name="metodo" defaultValue={metodo?.id ?? ""} aria-label={tr.tx.paymentMethod} className={inputClass}>
          <option value="">{tr.tx.allMethods}</option>
          {methods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <button className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700">{tr.tx.filter}</button>
        {(q || cat || metodo) && (
          <Link href={link({ q: "", cat: "", metodo: "" })} className="self-center px-2 text-sm text-zinc-600 hover:underline">
            {tr.tx.clearFilters}
          </Link>
        )}
      </form>

      {filtered && transactions.length > 0 && (
        <p className="mt-3 text-sm text-zinc-600">
          {tr.common.movements(transactions.length)} ·{" "}
          {totalIn > 0 && <span className="text-emerald-700">{tr.tx.incomeTotal(formatCents(totalIn))}</span>}
          {totalIn > 0 && totalOut > 0 && " · "}
          {totalOut > 0 && <span className="text-red-700">{tr.tx.expenseTotal(formatCents(totalOut))}</span>}
        </p>
      )}

      <Card className="mt-4 overflow-hidden p-0">
        {transactions.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-zinc-600">{tr.tx.emptyMonth(formatMonth(month, locale))}</p>
            <Link href="/panel/movimientos/nuevo" className="mt-2 inline-block text-sm font-medium text-emerald-700 hover:underline">
              {tr.tx.addFirst}
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {transactions.map((t) => {
              const cents = toCents(t.amount);
              const isIncome = t.type === "INCOME";
              const pendingDeletion = t.deletionRequests.length > 0;
              const editable = canEditTransaction(t, user.id) && !pendingDeletion;
              const deletable =
                !pendingDeletion &&
                canRequestDeletion({ ...t, deletedAt: null }, { userId: user.id, role: membership.role, status: membership.status });
              return (
                <li key={t.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-zinc-900">
                      {t.description || (t.category && categoryLabel(t.category, tr)) || t.counterparty || (isIncome ? tr.common.income : tr.common.expense)}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-500">
                      <span>{formatDay(t.transactionDate, locale)}</span>
                      {t.description && t.category && <span>· {categoryLabel(t.category, tr)}</span>}
                      {t.counterparty && (t.description || t.category) && (
                        <span>
                          · {isIncome ? tr.tx.from : tr.tx.to}: <span className="text-zinc-700">{t.counterparty}</span>
                        </span>
                      )}
                      {t.paymentMethod && <span>· {pmName(t.paymentMethod, tr)}</span>}
                      {t.scope === "SHARED" ? (
                        <Badge tone="sky">{tr.tx.sharedBy(t.createdById === user.id ? tr.common.you : t.createdBy.name)}</Badge>
                      ) : t.ownerUserId === user.id ? (
                        <Badge>{tr.tx.minePrivate}</Badge>
                      ) : (
                        <Badge tone="amber">{tr.tx.privateOf(t.owner?.name ?? "")}</Badge>
                      )}
                      {t.deletionRequests.length > 0 && <Badge tone="red">{tr.tx.pendingDeletion}</Badge>}
                    </p>
                    {t.allocations.length > 0 && (
                      <p className="mt-1 text-xs text-zinc-500">
                        {tr.tx.split}{" "}
                        {t.allocations
                          .map((a) => `${a.user.name.split(" ")[0]} ${formatCents(toCents(a.amount))}`)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <p className={`font-semibold tabular-nums ${isIncome ? "text-emerald-700" : "text-red-700"}`}>
                      {isIncome ? "+" : "−"}
                      {formatCents(cents)}
                    </p>
                    {editable && (
                      <Link
                        href={`/panel/movimientos/${t.id}/editar`}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
                      >
                        {tr.common.edit}
                      </Link>
                    )}
                    {deletable && (
                      <Link
                        href={`/panel/movimientos/${t.id}/eliminar`}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        {tr.common.delete}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <p className="mt-3 text-xs text-zinc-500">
        {tr.tx.footnote}
      </p>
    </>
  );
}

function FilterGroup({
  current,
  options,
  href,
}: {
  current: string;
  options: [string, string][];
  href: (v: string) => string;
}) {
  return (
    <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5">
      {options.map(([value, label]) => (
        <Link
          key={value}
          href={href(value)}
          aria-current={current === value ? "true" : undefined}
          className={`rounded-md px-2.5 py-1 ${current === value ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"}`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
