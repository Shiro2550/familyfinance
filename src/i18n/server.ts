import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/dal";
import { type Locale, LOCALE_COOKIE, isLocale, negotiateLocale } from "./config";
import { getMessages } from "./index";

/**
 * Idioma de esta petición:
 * 1. con sesión, el guardado en la cuenta (así es igual en todos los dispositivos);
 * 2. sin sesión, la cookie ff_lang (la última elección en este navegador);
 * 3. si no hay ninguno, el idioma del navegador (Accept-Language).
 */
export const getLocale = cache(async (): Promise<Locale> => {
  const userId = await getSessionUserId();
  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { locale: true } });
    if (user) return user.locale;
  }
  const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(cookie)) return cookie;
  return negotiateLocale((await headers()).get("accept-language"));
});

/** Textos e idioma de esta petición, para páginas y Server Actions. */
export async function getT() {
  const locale = await getLocale();
  return { t: getMessages(locale), locale };
}

/** Recuerda el idioma en este navegador (para las páginas sin sesión). */
export async function setLocaleCookie(locale: Locale) {
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
}
