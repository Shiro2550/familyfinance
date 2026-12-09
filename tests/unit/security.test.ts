import { describe, expect, it } from "vitest";
import { clientIpFrom, minutesLocked } from "@/lib/login-throttle";
import { safeNext } from "@/lib/safe-next";
import { signupSchema } from "@/lib/validations/auth";

describe("redirección segura tras iniciar sesión", () => {
  it("permite rutas internas", () => {
    expect(safeNext("/panel/movimientos")).toBe("/panel/movimientos");
    expect(safeNext("/unirse?codigo=ABC")).toBe("/unirse?codigo=ABC");
  });

  it("bloquea redirecciones a otros sitios", () => {
    for (const bad of ["https://malo.com", "//malo.com", "/\\malo.com", "javascript:alert(1)", null, 42]) {
      expect(safeNext(bad)).toBe("/panel");
    }
  });
});

describe("límite de intentos de inicio de sesión", () => {
  const now = new Date("2026-12-09T12:00:00Z");
  const minsAgo = (m: number) => new Date(now.getTime() - m * 60_000);

  it("permite intentar con pocos fallos", () => {
    expect(minutesLocked([minsAgo(1), minsAgo(2)], 5, now)).toBe(0);
  });

  it("bloquea al llegar al límite dentro de la ventana", () => {
    const fails = [1, 2, 3, 4, 5].map(minsAgo);
    expect(minutesLocked(fails, 5, now)).toBe(10); // el 5.º fallo (hace 5 min) caduca en 10 min
  });

  it("los fallos viejos no cuentan", () => {
    expect(minutesLocked([1, 2, 3, 4, 20].map(minsAgo), 5, now)).toBe(0);
  });

  it("toma la primera IP de x-forwarded-for", () => {
    expect(clientIpFrom("203.0.113.5, 10.0.0.1", null)).toBe("203.0.113.5");
    expect(clientIpFrom(null, "198.51.100.7")).toBe("198.51.100.7");
    expect(clientIpFrom(null, null)).toBe("local");
  });
});

describe("registro", () => {
  it("exige una contraseña razonable", () => {
    const r = signupSchema.safeParse({ name: "Ana", email: "ana@prueba.test", password: "123" });
    expect(r.success).toBe(false);
  });

  it("normaliza el correo", () => {
    const r = signupSchema.safeParse({ name: "Ana", email: "  Ana@Prueba.TEST ", password: "Prueba1234" });
    expect(r.success && r.data.email).toBe("ana@prueba.test");
  });
});
