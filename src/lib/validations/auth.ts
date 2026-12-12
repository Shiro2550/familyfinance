import { z } from "zod";

// Los mensajes son claves de t.errors: la acción los traduce al idioma del usuario.

export const signupSchema = z.object({
  name: z.string().trim().min(2, "nameMin").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("emailInvalid")),
  password: z
    .string()
    .min(8, "passwordMin")
    .max(72, "passwordMax")
    .regex(/[a-zA-Z]/, "passwordLetter")
    .regex(/[0-9]/, "passwordNumber"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("emailInvalid")),
  password: z.string().min(1, "passwordRequired"),
});

export type AuthFormState =
  | {
      errors?: Partial<Record<"name" | "email" | "password", string[]>>;
      message?: string;
      values?: { name?: string; email?: string };
    }
  | undefined;
