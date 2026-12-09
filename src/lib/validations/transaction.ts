import { z } from "zod";
import { DATE_RE, parseCents } from "@/lib/money";

const amountField = z
  .string()
  .trim()
  .min(1, "Escribe un importe.")
  .transform((s, ctx) => {
    const cents = parseCents(s);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Importe no válido (ej.: 25.50)." });
      return z.NEVER;
    }
    if (cents <= 0) {
      ctx.addIssue({ code: "custom", message: "El importe debe ser mayor que cero." });
      return z.NEVER;
    }
    return cents;
  });

export const transactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"], "Elige ingreso o gasto."),
  scope: z.enum(["INDIVIDUAL", "SHARED"], "Elige individual o compartido."),
  amount: amountField,
  transactionDate: z
    .string()
    .regex(DATE_RE, "Fecha no válida.")
    .refine((s) => !Number.isNaN(Date.parse(s)), "Fecha no válida.")
    .refine((s) => s >= "2000-01-01" && s <= "2100-12-31", "Fecha fuera de rango."),
  categoryId: z
    .string()
    .trim()
    .transform((s) => s || null),
  description: z
    .string()
    .trim()
    .max(200, "Máximo 200 caracteres.")
    .transform((s) => s || null),
  paymentMethodId: z
    .string()
    .trim()
    .transform((s) => s || null),
  counterparty: z
    .string()
    .trim()
    .max(100, "Máximo 100 caracteres.")
    .transform((s) => s.replace(/s+/g, " ") || null),
  distribute: z.boolean(),
});

export type TransactionInput = z.infer<typeof transactionSchema>;

export type TransactionFormValues = {
  type: string;
  scope: string;
  amount: string;
  transactionDate: string;
  categoryId: string;
  description: string;
  paymentMethodId: string;
  counterparty: string;
  distribute: boolean;
  /** userId -> importe escrito */
  allocations: Record<string, string>;
};

export type TransactionFormState =
  | {
      errors?: Partial<Record<keyof TransactionFormValues | "allocations", string[]>>;
      message?: string;
      values?: TransactionFormValues;
    }
  | undefined;
