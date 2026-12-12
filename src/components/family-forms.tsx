"use client";

import { useActionState, useState } from "react";
import { createFamily, inviteMember, joinFamily } from "@/app/actions/family";
import type { FormState } from "@/lib/validations/family";
import { Alert, Button, FieldError, inputClass } from "@/components/ui";
import { useT } from "@/i18n/client";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

export function CreateFamilyForm() {
  const [state, action, pending] = useActionState(createFamily, undefined);
  const t = useT();
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <div>
        <label htmlFor="family-name" className="mb-1.5 block text-sm font-medium text-zinc-800">
          {t.family.familyName}
        </label>
        <input
          id="family-name"
          name="name"
          placeholder={t.family.familyNamePh}
          defaultValue={state?.values?.name}
          aria-invalid={state?.errors?.name ? true : undefined}
          aria-describedby="family-name-error"
          className={inputClass}
        />
        <FieldError id="family-name-error" errors={state?.errors?.name} />
      </div>
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? t.common.creating : t.family.createBtn}
      </Button>
    </form>
  );
}

export function JoinFamilyForm({ defaultCode = "" }: { defaultCode?: string }) {
  const [state, action, pending] = useActionState(joinFamily, undefined);
  const t = useT();
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <div>
        <label htmlFor="invite-code" className="mb-1.5 block text-sm font-medium text-zinc-800">
          {t.family.inviteCode}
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
        {pending ? t.family.verifying : t.family.joinBtn}
      </Button>
    </form>
  );
}

export function InviteForm({ emailConfigured }: { emailConfigured: boolean }) {
  const [state, action, pending] = useActionState(inviteMember, undefined);
  const [copied, setCopied] = useState(false);
  const t = useT();

  return (
    <div className="flex flex-col gap-3">
      <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
        <div className="flex-1">
          <label htmlFor="invite-email" className="sr-only">
            {t.family.memberEmail}
          </label>
          <input
            id="invite-email"
            name="email"
            type="email"
            placeholder="email@example.com"
            defaultValue={state?.values?.email}
            aria-invalid={state?.errors?.email ? true : undefined}
            aria-describedby="invite-email-error"
            className={inputClass}
          />
          <FieldError id="invite-email-error" errors={state?.errors?.email} />
        </div>
        <label htmlFor="invite-role" className="sr-only">
          {t.family.role}
        </label>
        <select
          id="invite-role"
          name="role"
          defaultValue={state?.values?.role ?? "MEMBER"}
          className={`${inputClass} sm:w-40`}
        >
          <option value="MEMBER">{t.common.member}</option>
          <option value="PARENT">{t.common.parent}</option>
        </select>
        <Button type="submit" disabled={pending} className="sm:py-2.5">
          {pending ? t.family.inviting : t.family.invite}
        </Button>
      </form>

      {!emailConfigured && (
        <p className="text-xs text-zinc-500">
          {t.family.noEmailConfigured}
        </p>
      )}
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      {state?.invite && (
        <Alert kind="success">
          <p>{state.success}</p>
          <p className="mt-2">
            {t.family.code}:{" "}
            <strong className="font-mono text-base tracking-widest">{state.invite.code}</strong>
          </p>
          <p className="mt-1 break-all text-xs">
            {t.family.link}: <span className="font-mono">{state.invite.link}</span>
          </p>
          <button
            type="button"
            className="mt-2 text-xs font-medium underline"
            onClick={async () => {
              await navigator.clipboard.writeText(
                t.family.shareMessage(state.invite!.link, state.invite!.code),
              );
              setCopied(true);
            }}
          >
            {copied ? t.family.copied : t.family.copyShare}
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
