"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { AuthFormState } from "@/lib/validations/auth";
import { useT } from "@/i18n/client";

type Props = {
  mode: "login" | "signup";
  action: (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  next?: string;
};

export function AuthForm({ mode, action, next }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const isSignup = mode === "signup";
  const t = useT();

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {isSignup && (
        <Field
          label={t.auth.name}
          name="name"
          autoComplete="name"
          defaultValue={state?.values?.name}
          errors={state?.errors?.name}
        />
      )}
      <Field
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state?.values?.email}
        errors={state?.errors?.email}
      />
      <Field
        label={t.auth.password}
        name="password"
        type="password"
        autoComplete={isSignup ? "new-password" : "current-password"}
        errors={state?.errors?.password}
        hint={isSignup ? t.auth.passwordHint : undefined}
      />

      {state?.message && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
      >
        {pending ? t.auth.wait : isSignup ? t.auth.signup : t.auth.login}
      </button>

      <p className="text-center text-sm text-zinc-600">
        {isSignup ? t.auth.haveAccount : t.auth.noAccount}
        <Link
          href={`${isSignup ? "/login" : "/registro"}${next ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-medium text-emerald-700 hover:underline"
        >
          {isSignup ? t.auth.goLogin : t.auth.goSignup}
        </Link>
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  autoComplete,
  defaultValue,
  errors,
  hint,
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  defaultValue?: string;
  errors?: string[];
  hint?: string;
}) {
  const errorId = `${name}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium text-zinc-800">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        aria-invalid={errors ? true : undefined}
        aria-describedby={errors ? errorId : undefined}
        className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 aria-[invalid=true]:border-red-400"
      />
      {hint && !errors && <p className="text-xs text-zinc-500">{hint}</p>}
      {errors && (
        <p id={errorId} className="text-xs text-red-600">
          {errors[0]}
        </p>
      )}
    </div>
  );
}
