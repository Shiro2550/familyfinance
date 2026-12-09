"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createCategory, renameCategory } from "@/app/actions/categories";
import { Alert, Button, FieldError, inputClass } from "@/components/ui";
import type { FormState } from "@/lib/validations/family";

export function CreateCategoryForm() {
  const [state, action, pending] = useActionState(createCategory, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <label htmlFor="cat-name" className="sr-only">
            Nombre
          </label>
          <input
            id="cat-name"
            name="name"
            placeholder="Nombre de la categoría"
            defaultValue={state?.success ? "" : state?.values?.name}
            aria-invalid={state?.errors?.name ? true : undefined}
            aria-describedby="cat-name-error"
            className={inputClass}
          />
          <FieldError id="cat-name-error" errors={state?.errors?.name} />
        </div>
        <label htmlFor="cat-type" className="sr-only">
          Tipo
        </label>
        <select id="cat-type" name="type" defaultValue={state?.values?.type ?? "EXPENSE"} className={`${inputClass} sm:w-36`}>
          <option value="EXPENSE">Gasto</option>
          <option value="INCOME">Ingreso</option>
        </select>
        <Button type="submit" disabled={pending} className="sm:py-2.5">
          {pending ? "Creando…" : "Agregar"}
        </Button>
      </div>
      {state?.message && <Alert kind="error">{state.message}</Alert>}
    </form>
  );
}

export function RenameCategory({ categoryId, name }: { categoryId: string; name: string }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await renameCategory(prev, formData);
    if (result?.success) setEditing(false);
    return result;
  }, undefined);

  if (!editing) {
    return (
      <Button type="button" variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing(true)}>
        Renombrar
      </Button>
    );
  }
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="categoryId" value={categoryId} />
      <div className="flex gap-1">
        <input name="name" defaultValue={name} aria-label="Nuevo nombre" autoFocus className={`${inputClass} h-8 w-44 py-1 text-sm`} />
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
