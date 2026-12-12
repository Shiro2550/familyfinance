"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, deleteSession } from "@/lib/session";
import { loginSchema, signupSchema, type AuthFormState } from "@/lib/validations/auth";
import { safeNext } from "@/lib/safe-next";
import { getClientIp, loginWaitMinutes, recordLoginAttempt } from "@/services/login-attempts";
import { translateFieldErrors } from "@/i18n";
import { getT, setLocaleCookie } from "@/i18n/server";

const BCRYPT_ROUNDS = 12;

export async function signup(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const { t, locale } = await getT();
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      errors: translateFieldErrors(t, z.flattenError(parsed.error).fieldErrors),
      values: { name: raw.name, email: raw.email },
    };
  }

  const { name, email, password } = parsed.data;
  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) {
    return {
      errors: { email: [t.errors.emailTaken] },
      values: { name, email },
    };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    // La cuenta nueva usa el idioma con el que se registró.
    data: { name, email, passwordHash, locale },
    select: { id: true },
  });

  await prisma.auditLog.create({
    data: { actorId: user.id, action: "USER_REGISTERED", entityType: "User", entityId: user.id },
  });

  await createSession(user.id);
  await setLocaleCookie(locale);
  redirect(safeNext(formData.get("next")));
}

export async function login(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const { t } = await getT();
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return { errors: translateFieldErrors(t, z.flattenError(parsed.error).fieldErrors), values: { email: raw.email } };
  }

  const { email, password } = parsed.data;

  // Límite de intentos: 5 fallos por cuenta o 20 por IP en 15 minutos.
  const ip = await getClientIp();
  const wait = await loginWaitMinutes(email, ip);
  if (wait > 0) {
    return {
      message: t.auth.tooManyAttempts(wait),
      values: { email },
    };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, locale: true },
  });

  // Mismo mensaje en ambos casos para no revelar qué correos existen.
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
  await recordLoginAttempt(email, ip, Boolean(user && valid));
  if (!user || !valid) {
    return { message: t.errors.badCredentials, values: { email } };
  }

  await createSession(user.id);
  // El idioma de la cuenta manda; la cookie lo recuerda al cerrar sesión.
  await setLocaleCookie(user.locale);
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
