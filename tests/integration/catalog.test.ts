import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getUsableCategories } from "@/services/catalog";
import { REPORT_KEYS, getByCategory } from "@/services/reports";
import { makeFamily, makeTx, makeUser, resetDb } from "./helpers";

describe("categorías personales y grupos en la base de datos", () => {
  let papa: { id: string }, hijo: { id: string }, familyId: string;

  beforeEach(async () => {
    await resetDb();
    papa = await makeUser("Papa");
    hijo = await makeUser("Hijo");
    familyId = (await makeFamily("Prueba", papa, [hijo])).id;
  });

  it("cada uno ve las de la familia y solo sus personales", async () => {
    await prisma.category.create({ data: { familyId, name: "Casa", type: "EXPENSE" } });
    await prisma.category.create({ data: { familyId, ownerUserId: papa.id, name: "Trabajadores", type: "EXPENSE" } });
    const delHijo = (await getUsableCategories(familyId, hijo.id)).map((c) => c.name);
    const delPapa = (await getUsableCategories(familyId, papa.id)).map((c) => c.name);
    expect(delHijo).toEqual(["Casa"]);
    expect(delPapa.sort()).toEqual(["Casa", "Trabajadores"]);
  });

  it("no repite nombres en el mismo grupo, pero sí entre personas o grupos distintos", async () => {
    const casa = await prisma.category.create({ data: { familyId, name: "Casa", type: "EXPENSE" } });
    await prisma.category.create({ data: { familyId, name: "Seguro", type: "EXPENSE", parentId: casa.id } });
    await expect(
      prisma.category.create({ data: { familyId, name: "seguro", type: "EXPENSE", parentId: casa.id } }),
    ).rejects.toMatchObject({ code: "P2002" });
    // Otro grupo o una categoría personal con el mismo nombre sí se permite.
    const carro = await prisma.category.create({ data: { familyId, name: "Carro", type: "EXPENSE" } });
    await expect(prisma.category.create({ data: { familyId, name: "Seguro", type: "EXPENSE", parentId: carro.id } })).resolves.toBeTruthy();
    await expect(
      prisma.category.create({ data: { familyId, ownerUserId: hijo.id, name: "Casa", type: "EXPENSE" } }),
    ).resolves.toBeTruthy();
  });

  it("no se puede borrar un grupo que tiene categorías", async () => {
    const casa = await prisma.category.create({ data: { familyId, name: "Casa", type: "EXPENSE" } });
    await prisma.category.create({ data: { familyId, name: "Seguro", type: "EXPENSE", parentId: casa.id } });
    await expect(prisma.category.delete({ where: { id: casa.id } })).rejects.toThrow();
  });

  it("el reporte suma por grupo con el detalle de sus categorías", async () => {
    const casa = await prisma.category.create({ data: { familyId, name: "Casa", type: "EXPENSE" } });
    const seguro = await prisma.category.create({ data: { familyId, name: "Seguro", type: "EXPENSE", parentId: casa.id } });
    const membresias = await prisma.category.create({ data: { familyId, name: "Membresías", type: "EXPENSE", parentId: casa.id } });
    const base = { familyId, createdById: papa.id, type: "EXPENSE" as const, scope: "SHARED" as const };
    await makeTx({ ...base, amount: "100", categoryId: seguro.id });
    await makeTx({ ...base, amount: "30", categoryId: membresias.id });
    await makeTx({ ...base, amount: "20", categoryId: casa.id });

    const [g] = await getByCategory(familyId, { kind: "family" }, "2026-12", "EXPENSE");
    expect(g.name).toBe("Casa");
    expect(g.cents).toBe(15000);
    expect(g.children.map((c) => [c.name, c.cents])).toEqual([
      ["Seguro", 10000],
      ["Membresías", 3000],
      [REPORT_KEYS.general, 2000],
    ]);
  });
});
