"use client";

import { useActionState, useState } from "react";
import { createFamily, inviteMember, joinFamily } from "@/app/actions/family";
import type { FormState } from "@/lib/validations/family";
import { Alert, Button, FieldError, inputClass } from "@/components/ui";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

export function CreateFamilyForm() {
  const [state, action, pending] = useActionState(createFamily, undefined);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <div>
        <label htmlFor="family-name" className="mb-1.5 block text-sm font-medium text-zinc-800">
          Nombre de la familia
        </label>
        <input
          id="family-name"
          name="name"
          placeholder="Ej.: Familia Rivera"
          defaultValue={state?.values?.name}
          aria-invalid={state?.errors?.name ? true : undefined}
          aria-describedby="family-name-error"
          className={inputClass}
        />
        <FieldError id="family-name-error" errors={state?.errors?.name} />
      </div>
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? "Creando…" : "Crear mi familia"}
      </Button>
    </form>
  );
}

export function JoinFamilyForm({ defaultCode = "" }: { defaultCode?: string }) {
  const [state, action, pending] = useActionState(joinFamily, undefined);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <div>
        <label htmlFor="invite-code" className="mb-1.5 block text-sm font-medium text-zinc-800">
          Código de invitación
        </label>
        <input
          id="invite-code"
          name="code"
          placeholder="K7M2QX9P"
          autoComplete="off"
          defaultValue={state?.values?.code ?? defaultCode}
          aria-invalid={state?.errors?.code ? true : undefined}
          aria-describedby="invite-code-error"
          className={`${inputClass} font-mono uppercase tracking-widest`}
        />
        <FieldError id="invite-code-error" errors={state?.errors?.code} />
      </div>
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Verificando…" : "Unirme a la familia"}
      </Button>
    </form>
  );
}

export function InviteForm({ emailConfigured }: { emailConfigured: boolean }) {
  const [state, action, pending] = useActionState(inviteMember, undefined);
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
        <div className="flex-1">
          <label htmlFor="invite-email" className="sr-only">
            Correo del integrante
          </label>
          <input
            id="invite-email"
            name="email"
            type="email"
            placeholder="correo@ejemplo.com"
            defaultValue={state?.values?.email}
            aria-invalid={state?.errors?.email ? true : undefined}
            aria-describedby="invite-email-error"
            className={inputClass}
          />
          <FieldError id="invite-email-error" errors={state?.errors?.email} />
        </div>
        <label htmlFor="invite-role" className="sr-only">
          Rol
        </label>
        <select
          id="invite-role"
          name="role"
          defaultValue={state?.values?.role ?? "MEMBER"}
          className={`${inputClass} sm:w-40`}
        >
          <option value="MEMBER">Miembro</option>
          <option value="PARENT">Padre/Madre</option>
        </select>
        <Button type="submit" disabled={pending} className="sm:py-2.5">
          {pending ? "Invitando…" : "Invitar"}
        </Button>
      </form>

      {!emailConfigured && (
        <p className="text-xs text-zinc-500">
          El envío por correo aún no está configurado: se generará un código para compartirlo tú mismo.
        </p>
      )}
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      {state?.invite && (
        <Alert kind="success">
          <p>{state.success}</p>
          <p className="mt-2">
            Código:{" "}
            <strong className="font-mono text-base tracking-widest">{state.invite.code}</strong>
          </p>
          <p className="mt-1 break-all text-xs">
            Enlace: <span className="font-mono">{state.invite.link}</span>
          </p>
          <button
            type="button"
            className="mt-2 text-xs font-medium underline"
            onClick={async () => {
              await navigator.clipboard.writeText(
                `Te invito a nuestra familia en FamilyFinance. Únete aquí: ${state.invite!.link} (código ${state.invite!.code})`,
              );
              setCopied(true);
            }}
          >
            {copied ? "¡Copiado!" : "Copiar mensaje para compartir"}
          </button>
        </Alert>
      )}
    </div>
  );
}

/** Botón de una sola acción (revocar, cambiar rol…) que muestra errores en línea. */
export function InlineAction({
  action,
  fields,
  label,
  pendingLabel,
  variant = "secondary",
  confirm,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  confirm?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Button type="submit" variant={variant} disabled={pending} className="px-2.5 py-1 text-xs">
        {pending ? (pendingLabel ?? "…") : label}
      </Button>
      {state?.message && <span className="max-w-56 text-right text-xs text-red-600">{state.message}</span>}
    </form>
  );
}
