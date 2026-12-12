"use client";

import { useActionState, useRef, useState } from "react";
import { createCategory, createPaymentMethod, renameCategory, renamePaymentMethod } from "@/app/actions/categories";
import { Alert, Button, FieldError, inputClass } from "@/components/ui";
import type { FormState } from "@/lib/validations/family";
import { useT } from "@/i18n/client";

export type GroupOption = { id: string; name: string; type: "INCOME" | "EXPENSE"; personal: boolean };

/** Ámbito: los padres eligen "familia" o "solo yo"; los demás solo crean personales. */
function ScopePicker({ id, canFamily, value, onChange }: { id: string; canFamily: boolean; value: string; onChange: (v: string) => void }) {
  const t = useT();
  if (!canFamily) return <input type="hidden" name="scope" value="personal" />;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-zinc-600">
        {t.cat.forWhom}
      </label>
      <select id={id} name="scope" value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="family">{t.cat.wholeFamily}</option>
        <option value="personal">{t.cat.onlyMe}</option>
      </select>
    </div>
  );
}

export function CreateCategoryForm({ canFamily, groups }: { canFamily: boolean; groups: GroupOption[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const t = useT();
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [scope, setScope] = useState(canFamily ? "family" : "personal");
  const [state, action, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await createCategory(prev, formData);
    if (result?.success) {
      formRef.current?.reset();
      setType("EXPENSE");
    }
    return result;
  }, undefined);

  // Una categoría de la familia solo puede ir en un grupo de la familia.
  const options = groups.filter((g) => g.type === type && (scope === "personal" || !g.personal));

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1.5fr_1fr_auto] xl:items-end">
        <div>
          <label htmlFor="cat-name" className="mb-1 block text-xs font-medium text-zinc-600">
            {t.cat.name}
          </label>
          <input
            id="cat-name"
            name="name"
            placeholder={t.cat.namePh}
            aria-invalid={state?.errors?.name ? true : undefined}
            aria-describedby="cat-name-error"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="cat-type" className="mb-1 block text-xs font-medium text-zinc-600">
            {t.tx.type}
          </label>
          <select
            id="cat-type"
            name="type"
            value={type}
            onChange={(e) => setType(e.target.value as "INCOME" | "EXPENSE")}
            className={inputClass}
          >
            <option value="EXPENSE">{t.common.expense}</option>
            <option value="INCOME">{t.common.income}</option>
          </select>
        </div>
        <div>
          <label htmlFor="cat-parent" className="mb-1 block text-xs font-medium text-zinc-600">
            {t.cat.group}
          </label>
          <select id="cat-parent" name="parentId" defaultValue="" key={`${type}-${scope}`} className={inputClass}>
            <option value="">{t.cat.noGroup}</option>
            {options.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
                {g.personal ? t.cat.mineTag : ""}
              </option>
            ))}
          </select>
        </div>
        <ScopePicker id="cat-scope" canFamily={canFamily} value={scope} onChange={setScope} />
        <Button type="submit" disabled={pending} className="sm:py-2.5">
          {pending ? t.common.creating : t.common.add}
        </Button>
      </div>
      <FieldError id="cat-name-error" errors={state?.errors?.name} />
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      {state?.success && <Alert kind="success">{state.success}</Alert>}
    </form>
  );
}

export function CreatePaymentMethodForm({ canFamily }: { canFamily: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const t = useT();
  const [scope, setScope] = useState(canFamily ? "family" : "personal");
  const [state, action, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await createPaymentMethod(prev, formData);
    if (result?.success) formRef.current?.reset();
    return result;
  }, undefined);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="pm-name" className="mb-1 block text-xs font-medium text-zinc-600">
            {t.cat.name}
          </label>
          <input id="pm-name" name="name" placeholder={t.cat.pmNamePh} aria-describedby="pm-name-error" className={inputClass} />
        </div>
        <ScopePicker id="pm-scope" canFamily={canFamily} value={scope} onChange={setScope} />
        <Button type="submit" disabled={pending} className="sm:py-2.5">
          {pending ? t.common.creating : t.common.add}
        </Button>
      </div>
      <FieldError id="pm-name-error" errors={state?.errors?.name} />
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      {state?.success && <Alert kind="success">{state.success}</Alert>}
    </form>
  );
}

export function RenameItem({ id, name, kind }: { id: string; name: string; kind: "category" | "method" }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await (kind === "category" ? renameCategory : renamePaymentMethod)(prev, formData);
    if (result?.success) setEditing(false);
    return result;
  }, undefined);

  if (!editing) {
    return (
      <Button type="button" variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing(true)}>
        {t.common.rename}
      </Button>
    );
  }
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <div className="flex gap-1">
        <input name="name" defaultValue={name} aria-label={t.common.newName} autoFocus className={`${inputClass} h-8 w-44 py-1 text-sm`} />
        <Button type="submit" disabled={pending} className="px-2 py-1 text-xs">
          OK
        </Button>
        <Button type="button" variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing(false)}>
          ✕
        </Button>
      </div>
      {state?.message && <span className="text-xs text-red-600">{state.message}</span>}
    </form>
  );
}
