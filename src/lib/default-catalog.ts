// Categorías y métodos de pago con los que empieza cada familia.
// Se guardan con una clave fija (systemKey) y el nombre se traduce al
// mostrarlo, así cada integrante los ve en su idioma. Si alguien los
// renombra, pierden la clave y se quedan con el nombre que escribió.
// Los textos de cada clave están en src/i18n/messages/defaults.ts.

export const DEFAULT_CATEGORIES = {
  INCOME: [
    ["salary", []],
    ["business", []],
    ["gifts", []],
    ["otherIncome", []],
  ],
  EXPENSE: [
    ["home", ["rent", "insurance", "memberships", "maintenance"]],
    ["utilities", ["water", "electricity", "internetPhone"]],
    ["groceries", []],
    ["transport", ["fuel", "fares"]],
    ["health", []],
    ["education", []],
    ["entertainment", []],
    ["otherExpenses", []],
  ],
} as const satisfies Record<"INCOME" | "EXPENSE", readonly (readonly [string, readonly string[]])[]>;

export const DEFAULT_PAYMENT_METHODS = ["cash", "yappy", "debitCard", "creditCard", "bankTransfer", "check"] as const;

type Tree = typeof DEFAULT_CATEGORIES;
type Group = Tree[keyof Tree][number];
export type DefaultCategoryKey = Group[0] | Group[1][number];
export type DefaultPaymentMethodKey = (typeof DEFAULT_PAYMENT_METHODS)[number];
