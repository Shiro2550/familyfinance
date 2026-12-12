"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/dal";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n";
import { setLocaleCookie } from "@/i18n/server";

export type LocaleFormState = { message?: string; success?: string } | undefined;

/**
 * Cambia el idioma. Con sesión se guarda en la cuenta (vale en todos los
 * dispositivos); siempre se recuerda también en este navegador.
 */
export async function changeLocale(_s: LocaleFormState, formData: FormData): Promise<LocaleFormState> {
  const locale = formData.get("locale");
  if (!isLocale(locale)) return { message: getMessages("es").errors.localeInvalid };

  const userId = await getSessionUserId();
  if (userId) await prisma.user.update({ where: { id: userId }, data: { locale } });
  await setLocaleCookie(locale);

  revalidatePath("/", "layout");
  return { success: getMessages(locale).settings.languageSaved };
}
