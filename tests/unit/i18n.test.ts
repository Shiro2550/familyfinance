import { describe, expect, it } from "vitest";
import { LOCALES, negotiateLocale } from "@/i18n/config";
import { getMessages, translateError, translateFieldErrors } from "@/i18n";
import { formatDay, formatMonth } from "@/i18n/format";
import { transactionSchema } from "@/lib/validations/transaction";

describe("idioma del navegador", () => {
  it("elige el idioma soportado con más prioridad", () => {
    expect(negotiateLocale("en-US,en;q=0.9,es;q=0.8")).toBe("en");
    expect(negotiateLocale("zh-CN,zh;q=0.9")).toBe("zh");
    expect(negotiateLocale("fr-FR,fr;q=0.9,es;q=0.5,en;q=0.4")).toBe("es");
    expect(negotiateLocale("de;q=0.2,en;q=0.8")).toBe("en");
  });

  it("usa español si no hay ninguno soportado o falta la cabecera", () => {
    expect(negotiateLocale("fr,de")).toBe("es");
    expect(negotiateLocale(null)).toBe("es");
    expect(negotiateLocale("")).toBe("es");
  });
});

describe("diccionarios", () => {
  it("los tres idiomas tienen las mismas secciones y claves", () => {
    const keys = (o: object) => Object.keys(o).sort();
    const es = getMessages("es");
    for (const locale of LOCALES) {
      const m = getMessages(locale);
      expect(keys(m)).toEqual(keys(es));
      for (const section of keys(es) as (keyof typeof es)[]) {
        expect(keys(m[section]), `${locale}.${section}`).toEqual(keys(es[section]));
      }
    }
  });

  it("traduce las claves de error y deja pasar los textos desconocidos", () => {
    const en = getMessages("en");
    expect(translateError(en, "emailInvalid")).toBe(en.errors.emailInvalid);
    expect(translateError(en, "texto libre")).toBe("texto libre");
    expect(translateFieldErrors(en, { email: ["emailInvalid"], name: undefined })).toEqual({
      email: [en.errors.emailInvalid],
      name: undefined,
    });
  });

  it("formatea fechas según el idioma", () => {
    const d = new Date("2026-12-05T00:00:00Z");
    expect(formatMonth("2026-12", "es")).toBe("Diciembre de 2026");
    expect(formatMonth("2026-12", "en")).toBe("December 2026");
    expect(formatMonth("2026-12", "zh")).toBe("2026年12月");
    expect(formatDay(d, "en")).toContain("Dec");
  });
});

describe("persona del movimiento", () => {
  it("junta espacios sin borrar letras", () => {
    const r = transactionSchema.safeParse({
      type: "EXPENSE",
      scope: "INDIVIDUAL",
      amount: "10",
      transactionDate: "2026-12-01",
      categoryId: "",
      description: "",
      paymentMethodId: "",
      counterparty: "  Luis   Sánchez  ",
      distribute: false,
      allocations: {},
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.counterparty).toBe("Luis Sánchez");
  });
});
