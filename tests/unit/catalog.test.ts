import { describe, expect, it } from "vitest";
import { canCreateIn, canManage, canUse, categoryLabel, parentError, toTree } from "@/lib/catalog-rules";

const parent = { userId: "papa", role: "PARENT" as const };
const hijo = { userId: "hijo", role: "MEMBER" as const };
const familia = { ownerUserId: null };
const deHijo = { ownerUserId: "hijo" };

describe("categorías y métodos: quién ve y quién gestiona", () => {
  it("las de la familia las ven todos; las personales solo su dueño", () => {
    expect(canUse(familia, "hijo")).toBe(true);
    expect(canUse(deHijo, "hijo")).toBe(true);
    expect(canUse(deHijo, "papa")).toBe(false); // ni siquiera un padre
  });

  it("las de la familia las gestionan los padres; las personales, su dueño", () => {
    expect(canManage(familia, parent)).toBe(true);
    expect(canManage(familia, hijo)).toBe(false);
    expect(canManage(deHijo, hijo)).toBe(true);
    expect(canManage(deHijo, parent)).toBe(false);
  });

  it("cualquiera crea personales; solo los padres crean de la familia", () => {
    expect(canCreateIn("personal", hijo)).toBe(true);
    expect(canCreateIn("family", hijo)).toBe(false);
    expect(canCreateIn("family", parent)).toBe(true);
  });
});

describe("grupos (dos niveles)", () => {
  const casa = { ownerUserId: null, type: "EXPENSE" as const, parentId: null };

  it("acepta un grupo válido del mismo tipo", () => {
    expect(parentError({ ownerUserId: null, type: "EXPENSE" }, casa, "papa")).toBeNull();
    expect(parentError({ ownerUserId: "hijo", type: "EXPENSE" }, casa, "hijo")).toBeNull(); // personal en grupo familiar
  });

  it("no permite un tercer nivel", () => {
    const seguro = { ...casa, parentId: "casa" };
    expect(parentError({ ownerUserId: null, type: "EXPENSE" }, seguro, "papa")).toMatch(/dos niveles/);
  });

  it("el grupo debe ser del mismo tipo", () => {
    expect(parentError({ ownerUserId: null, type: "INCOME" }, casa, "papa")).toMatch(/mismo tipo/);
  });

  it("no se puede usar el grupo personal de otro, ni poner una familiar en uno personal", () => {
    const grupoDelHijo = { ...casa, ownerUserId: "hijo" };
    expect(parentError({ ownerUserId: "papa", type: "EXPENSE" }, grupoDelHijo, "papa")).toBe("Grupo no válido.");
    const grupoDelPapa = { ...casa, ownerUserId: "papa" };
    expect(parentError({ ownerUserId: null, type: "EXPENSE" }, grupoDelPapa, "papa")).toMatch(/grupo de la familia/);
  });

  it("arma el árbol y la etiqueta «Grupo › Categoría»", () => {
    const tree = toTree([
      { id: "s", name: "Seguro", parentId: "c" },
      { id: "c", name: "Casa", parentId: null },
      { id: "a", name: "Alquiler", parentId: "c" },
      { id: "x", name: "Salud", parentId: null },
    ]);
    expect(tree.map((g) => g.name)).toEqual(["Casa", "Salud"]);
    expect(tree[0].children.map((c) => c.name)).toEqual(["Alquiler", "Seguro"]);
    expect(categoryLabel({ name: "Seguro", parent: { name: "Casa" } })).toBe("Casa › Seguro");
    expect(categoryLabel({ name: "Salud", parent: null })).toBe("Salud");
  });
});
