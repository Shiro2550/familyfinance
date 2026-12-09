import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Correo electrónico no válido.")),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(72, "La contraseña es demasiado larga.")
    .regex(/[a-zA-Z]/, "Debe contener al menos una letra.")
    .regex(/[0-9]/, "Debe contener al menos un número."),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Correo electrónico no válido.")),
  password: z.string().min(1, "Escribe tu contraseña."),
});

export type AuthFormState =
  | {
      errors?: Partial<Record<"name" | "email" | "password", string[]>>;
      message?: string;
      values?: { name?: string; email?: string };
    }
  | undefined;
