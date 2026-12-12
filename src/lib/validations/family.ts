import { z } from "zod";

export const createFamilySchema = z.object({
  name: z.string().trim().min(2, "familyNameMin").max(60, "max60"),
});

// Alfabeto sin caracteres ambiguos (sin 0/O, 1/I/L).
export const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 8;

export const joinFamilySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .transform((s) => s.replace(/[\s-]/g, ""))
    .pipe(z.string().length(INVITE_CODE_LENGTH, "codeLength")),
});

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("emailInvalid")),
  role: z.enum(["PARENT", "MEMBER"], "roleInvalid"),
});

export type FormState =
  | {
      errors?: Record<string, string[] | undefined>;
      message?: string;
      success?: string;
      values?: Record<string, string>;
      /** Datos de la invitación recién creada, para mostrar el código. */
      invite?: { code: string; email: string; emailSent: boolean; link: string };
    }
  | undefined;
