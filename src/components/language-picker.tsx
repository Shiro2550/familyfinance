"use client";

import { useActionState } from "react";
import { changeLocale } from "@/app/actions/settings";
import { inputClass } from "@/components/ui";
import { LOCALES, LOCALE_NAMES } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";

/**
 * Selector de idioma. Al elegir uno se guarda al momento (sin botón).
 * - compact: para las páginas de inicio de sesión (pequeño, abajo).
 * - normal: para Ajustes, con su etiqueta y el aviso de guardado.
 */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const [state, action, pending] = useActionState(changeLocale, undefined);

  return (
    <form action={action} className={compact ? "inline-flex items-center gap-2" : "flex flex-col gap-1.5"}>
      <label htmlFor={compact ? "lang-compact" : "lang"} className={compact ? "sr-only" : "text-sm font-medium text-zinc-800"}>
        {t.settings.language}
      </label>
      <select
        id={compact ? "lang-compact" : "lang"}
        name="locale"
        defaultValue={locale}
        key={locale}
        disabled={pending}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className={compact ? "rounded-lg border border-zinc-300 bg-white px-2 py-1 text-sm text-zinc-700" : `${inputClass} sm:max-w-60`}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l === "zh" ? "zh-Hans" : l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
      {!compact && (
        <p className="text-xs text-zinc-500" aria-live="polite">
          {state?.message ?? (state?.success && !pending ? state.success : t.settings.languageHint)}
        </p>
      )}
    </form>
  );
}
