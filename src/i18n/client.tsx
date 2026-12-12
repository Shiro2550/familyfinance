"use client";

import { createContext, useContext, type ReactNode } from "react";
import { type Locale, DEFAULT_LOCALE } from "./config";
import { getMessages } from "./index";

// El layout raíz pasa el idioma de la petición; los componentes de cliente
// leen los textos con useT() (los diccionarios van incluidos en su código).

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale() {
  return useContext(LocaleContext);
}

export function useT() {
  return getMessages(useContext(LocaleContext));
}
