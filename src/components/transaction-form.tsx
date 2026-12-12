"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { toTree } from "@/lib/catalog-rules";
import { centsToDecimalString, parseCents } from "@/lib/money";
import type {
  TransactionFormState,
  TransactionFormValues,
} from "@/lib/validations/transaction";
import { Alert, Button, FieldError, inputClass } from "@/components/ui";
import { useLocale, useT } from "@/i18n/client";

type Props = {
  action: (
    state: TransactionFormState,
    formData: FormData,
  ) => Promise<TransactionFormState>;
  members: { userId: string; name: string }[];
  categories: {
    id: string;
    name: string;
    type: "INCOME" | "EXPENSE";
    parentId: string | null;
    ownerUserId: string | null;
  }[];
  paymentMethods: { id: string; name: string; ownerUserId: string | null }[];
  /** Nombres ya usados en "Para / De quién" (sugerencias). */
  counterparties: string[];
  initial: TransactionFormValues;
  /** Al editar no se puede cambiar el alcance (individual/compartido). */
  lockScope?: boolean;
  submitLabel: string;
};

export function TransactionForm({
  action,
  members,
  categories,
  paymentMethods,
  counterparties,
  initial,
  lockScope,
  submitLabel,
}: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const t = useT();
  const locale = useLocale();
  const v = state?.values ?? initial;
  const err = state?.errors ?? {};

  const [type, setType] = useState(v.type || "EXPENSE");
  const [scope, setScope] = useState(v.scope || "SHARED");
  const [amount, setAmount] = useState(v.amount);
  const [distribute, setDistribute] = useState(v.distribute);
  const [allocs, setAllocs] = useState<Record<string, string>>(v.allocations);
  const [categoryId, setCategoryId] = useState(v.categoryId);

  const totalCents = parseCents(amount) ?? 0;
  const sumCents = Object.values(allocs).reduce(
    (s, x) => s + (parseCents(x) ?? 0),
    0,
  );
  const diff = totalCents - sumCents;
  const categoryTree = toTree(
    categories.filter((c) => c.type === type),
    locale,
  );
  const mine = (c: { ownerUserId: string | null }) =>
    c.ownerUserId ? t.tx.onlyMeTag : "";

  function splitEqually() {
    if (!totalCents || members.length === 0) return;
    const base = Math.floor(totalCents / members.length);
    let rest = totalCents - base * members.length;
    const next: Record<string, string> = {};
    for (const m of members) {
      next[m.userId] = centsToDecimalString(base + (rest-- > 0 ? 1 : 0));
    }
    setAllocs(next);
  }

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state?.message && <Alert kind="error">{state.message}</Alert>}

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-zinc-800">
          {t.tx.type}
        </legend>
        <Segmented
          name="type"
          value={type}
          onChange={(nt) => {
            setType(nt);
            if (!categories.some((c) => c.id === categoryId && c.type === nt))
              setCategoryId("");
          }}
          options={[
            { value: "EXPENSE", label: t.common.expense, tone: "red" },
            { value: "INCOME", label: t.common.income, tone: "emerald" },
          ]}
        />
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-zinc-800">
          {t.tx.whose}
        </legend>
        <Segmented
          name="scope"
          value={scope}
          onChange={setScope}
          disabled={lockScope}
          options={[
            { value: "SHARED", label: t.tx.sharedOne, hint: t.tx.sharedHint },
            {
              value: "INDIVIDUAL",
              label: t.tx.onlyMine,
              hint: t.tx.onlyMineHint,
            },
          ]}
        />
        {lockScope && (
          <p className="mt-1 text-xs text-zinc-500">{t.tx.scopeLocked}</p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="amount"
            className="mb-1.5 block text-sm font-medium text-zinc-800"
          >
            {t.tx.amount}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-500">
              $
            </span>
            <input
              id="amount"
              name="amount"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={err.amount ? true : undefined}
              aria-describedby="amount-error"
              className={`${inputClass} pl-7 tabular-nums`}
            />
          </div>
          <FieldError id="amount-error" errors={err.amount} />
        </div>
        <div>
          <label
            htmlFor="transactionDate"
            className="mb-1.5 block text-sm font-medium text-zinc-800"
          >
            {t.tx.date}
          </label>
          <input
            id="transactionDate"
            name="transactionDate"
            type="date"
            defaultValue={v.transactionDate}
            aria-invalid={err.transactionDate ? true : undefined}
            aria-describedby="date-error"
            className={inputClass}
          />
          <FieldError id="date-error" errors={err.transactionDate} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="categoryId"
            className="mb-1.5 block text-sm font-medium text-zinc-800"
          >
            {t.tx.category}
          </label>
          <select
            id="categoryId"
            name="categoryId"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-invalid={err.categoryId ? true : undefined}
            aria-describedby="category-error"
            className={inputClass}
          >
            <option value="">{t.tx.noCategory}</option>
            {categoryTree.map((g) =>
              g.children.length === 0 ? (
                <option key={g.id} value={g.id}>
                  {g.name}
                  {mine(g)}
                </option>
              ) : (
                <optgroup key={g.id} label={g.name}>
                  <option value={g.id}>
                    {g.name} {t.tx.general}
                    {mine(g)}
                  </option>
                  {g.children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {mine(c)}
                    </option>
                  ))}
                </optgroup>
              ),
            )}
          </select>
          <FieldError id="category-error" errors={err.categoryId} />
        </div>
        <div>
          <label
            htmlFor="description"
            className="mb-1.5 block text-sm font-medium text-zinc-800"
          >
            {t.tx.description}{" "}
            <span className="font-normal text-zinc-500">
              {t.common.optional}
            </span>
          </label>
          <input
            id="description"
            name="description"
            maxLength={200}
            placeholder={
              type === "INCOME" ? t.tx.descIncomePh : t.tx.descExpensePh
            }
            defaultValue={v.description}
            aria-invalid={err.description ? true : undefined}
            className={inputClass}
          />
          <FieldError id="description-error" errors={err.description} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="paymentMethodId"
            className="mb-1.5 block text-sm font-medium text-zinc-800"
          >
            {t.tx.paymentMethod}{" "}
            <span className="font-normal text-zinc-500">
              {t.common.optional}
            </span>
          </label>
          <select
            id="paymentMethodId"
            name="paymentMethodId"
            defaultValue={v.paymentMethodId}
            aria-invalid={err.paymentMethodId ? true : undefined}
            aria-describedby="pm-error"
            className={inputClass}
          >
            <option value="">{t.tx.notSpecified}</option>
            {paymentMethods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {mine(m)}
              </option>
            ))}
          </select>
          <FieldError id="pm-error" errors={err.paymentMethodId} />
        </div>
        <div>
          <label
            htmlFor="counterparty"
            className="mb-1.5 block text-sm font-medium text-zinc-800"
          >
            {type === "INCOME" ? t.tx.fromWhom : t.tx.forWhom}{" "}
            <span className="font-normal text-zinc-500">
              {t.common.optional}
            </span>
          </label>
          <input
            id="counterparty"
            name="counterparty"
            list="counterparty-list"
            maxLength={100}
            autoComplete="off"
            placeholder={type === "INCOME" ? t.tx.fromPh : t.tx.forPh}
            defaultValue={v.counterparty}
            aria-invalid={err.counterparty ? true : undefined}
            aria-describedby="counterparty-error"
            className={inputClass}
          />
          <datalist id="counterparty-list">
            {counterparties.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <FieldError id="counterparty-error" errors={err.counterparty} />
        </div>
      </div>

      {scope === "SHARED" && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <label className="flex items-center gap-2 text-sm font-medium text-zinc-800">
            <input
              type="checkbox"
              name="distribute"
              checked={distribute}
              onChange={(e) => setDistribute(e.target.checked)}
              className="size-4 accent-emerald-600"
            />
            {t.tx.distribute}{" "}
            <span className="font-normal text-zinc-500">
              {t.common.optional}
            </span>
          </label>

          {distribute && (
            <div className="mt-4 flex flex-col gap-2">
              {members.map((m) => (
                <div key={m.userId} className="flex items-center gap-3">
                  <label
                    htmlFor={`alloc-${m.userId}`}
                    className="flex-1 truncate text-sm text-zinc-700"
                  >
                    {m.name}
                  </label>
                  <div className="relative w-36">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-500">
                      $
                    </span>
                    <input
                      id={`alloc-${m.userId}`}
                      name={`alloc_${m.userId}`}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={allocs[m.userId] ?? ""}
                      onChange={(e) =>
                        setAllocs({ ...allocs, [m.userId]: e.target.value })
                      }
                      className={`${inputClass} pl-7 text-right tabular-nums`}
                    />
                  </div>
                </div>
              ))}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-sm">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={splitEqually}
                  className="px-2.5 py-1 text-xs"
                >
                  {t.tx.splitEqually}
                </Button>
                <p
                  className={`tabular-nums ${diff === 0 ? "text-emerald-700" : "text-amber-700"}`}
                  aria-live="polite"
                >
                  {t.tx.distributed(
                    centsToDecimalString(sumCents),
                    centsToDecimalString(totalCents),
                  )}
                  {diff !== 0 &&
                    totalCents > 0 &&
                    (diff > 0 ? t.tx.missing : t.tx.extra)(
                      centsToDecimalString(Math.abs(diff)),
                    )}
                  {diff === 0 && totalCents > 0 && " ✓"}
                </p>
              </div>
              <p className="text-xs text-zinc-500">{t.tx.splitNote}</p>
            </div>
          )}
          {err.allocations && (
            <div className="mt-3">
              <Alert kind="error">{err.allocations[0]}</Alert>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Link
          href="/panel/movimientos"
          className="rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
        >
          {t.common.cancel}
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? t.common.saving : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Segmented({
  name,
  value,
  onChange,
  options,
  disabled,
}: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: {
    value: string;
    label: string;
    hint?: string;
    tone?: "red" | "emerald";
  }[];
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {disabled && <input type="hidden" name={name} value={value} />}
      {options.map((o) => {
        const checked = value === o.value;
        const tone =
          o.tone === "red"
            ? "has-checked:border-red-400 has-checked:bg-red-50"
            : "has-checked:border-emerald-500 has-checked:bg-emerald-50";
        return (
          <label
            key={o.value}
            className={`flex cursor-pointer flex-col rounded-lg border border-zinc-300 bg-white px-3 py-2 transition has-focus-visible:ring-2 has-focus-visible:ring-emerald-500/30 has-disabled:cursor-not-allowed has-disabled:opacity-60 ${tone}`}
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name={disabled ? undefined : name}
                value={o.value}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(o.value)}
                aria-label={o.hint ? `${o.label}. ${o.hint}` : o.label}
                className="sr-only"
              />
              <span className="text-sm font-medium text-zinc-900">
                {o.label}
              </span>
            </span>
            {o.hint && <span className="text-xs text-zinc-500">{o.hint}</span>}
          </label>
        );
      })}
    </div>
  );
}
