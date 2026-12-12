import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getByCategory, getMonthlyTrend, resolveSubject } from "@/services/reports";
import { getViewableOwnerIds } from "@/services/permissions";
import { visibleTransactionsWhere } from "@/services/transactions";
import { makeFamily, makeUser, resetDb } from "./helpers";

type U = { id: string; name: string };

describe("privacidad y permisos", () => {
  let papa: U, ana: U, luis: U, extrano: U, familyId: string, otraFamilyId: string;

  const visibleIds = async (userId: string, fam = familyId) => {
    const owners = await getViewableOwnerIds(fam, userId);
    const rows = await prisma.transaction.findMany({ where: visibleTransactionsWhere(fam, userId, owners), select: { description: true } });
    return rows.map((r) => r.description).sort();
  };

  const permit = (data: Partial<Parameters<typeof prisma.accessPermission.create>[0]["data"]> = {}) =>
    prisma.accessPermission.create({
      data: {
        familyId,
        ownerUserId: ana.id,
        granteeUserId: luis.id,
        requestedById: luis.id,
        authorizedById: ana.id,
        status: "APPROVED",
        ...data,
      } as Parameters<typeof prisma.accessPermission.create>[0]["data"],
    });

  beforeEach(async () => {
    await resetDb();
    papa = await makeUser("Papa");
    ana = await makeUser("Ana");
    luis = await makeUser("Luis");
    extrano = await makeUser("Extrano");
    familyId = (await makeFamily("Prueba", papa, [ana, luis])).id;
    otraFamilyId = (await makeFamily("Otra", extrano)).id;

    const tx = (createdById: string, description: string, scope: "INDIVIDUAL" | "SHARED", fam = familyId) =>
      prisma.transaction
        .create({
          data: {
            familyId: fam,
            createdById,
            ownerUserId: scope === "INDIVIDUAL" ? createdById : null,
            type: "EXPENSE",
            scope,
            amount: "10",
            description,
            transactionDate: new Date("2026-12-10T00:00:00Z"),
          },
        })
        .then(() => undefined);
    await tx(ana.id, "privado-ana", "INDIVIDUAL");
    await tx(luis.id, "privado-luis", "INDIVIDUAL");
    await tx(papa.id, "compartido", "SHARED");
    await tx(extrano.id, "de-otra-familia", "SHARED", otraFamilyId);
  });

  it("sin permiso, cada uno ve solo lo suyo y lo compartido", async () => {
    expect(await visibleIds(luis.id)).toEqual(["compartido", "privado-luis"]);
  });

  it("ser padre no da acceso automático a los privados", async () => {
    expect(await visibleIds(papa.id)).toEqual(["compartido"]);
  });

  it("con permiso aprobado se ven los privados del propietario", async () => {
    await permit();
    expect(await visibleIds(luis.id)).toEqual(["compartido", "privado-ana", "privado-luis"]);
  });

  it("un permiso revocado, denegado o pendiente no da acceso", async () => {
    for (const status of ["REVOKED", "DENIED", "PENDING"] as const) {
      await prisma.accessPermission.deleteMany();
      await permit({ status });
      expect(await visibleIds(luis.id)).toEqual(["compartido", "privado-luis"]);
    }
  });

  it("un permiso caducado no da acceso", async () => {
    await permit({ expiresAt: new Date(Date.now() - 60_000) });
    expect(await visibleIds(luis.id)).toEqual(["compartido", "privado-luis"]);
  });

  it("aislamiento: nadie ve movimientos de otra familia", async () => {
    expect(await visibleIds(luis.id)).not.toContain("de-otra-familia");
    // Ni siquiera con un "permiso" de otra familia.
    await prisma.accessPermission.create({
      data: { familyId: otraFamilyId, ownerUserId: extrano.id, granteeUserId: luis.id, requestedById: luis.id, status: "APPROVED" },
    });
    expect(await visibleIds(luis.id)).toEqual(["compartido", "privado-luis"]);
  });

  it("la base de datos rechaza autoautorización (dueño = beneficiario)", async () => {
    await expect(permit({ granteeUserId: ana.id })).rejects.toThrow();
  });

  it("los reportes de otra persona exigen permiso de reportes", async () => {
    expect(await resolveSubject(familyId, luis, ana.id)).toBeNull();
    await permit({ canViewReports: false });
    expect(await resolveSubject(familyId, luis, ana.id)).toBeNull();
    await prisma.accessPermission.deleteMany();
    await permit({ canViewReports: true });
    expect(await resolveSubject(familyId, luis, ana.id)).toMatchObject({ kind: "owner", ownerUserId: ana.id });
  });

  it("el reporte de la familia incluye todo, también los privados (solo como sumas)", async () => {
    const cat = await prisma.category.create({ data: { familyId, name: "Salud", type: "EXPENSE" } });
    await prisma.transaction.updateMany({ where: { description: "privado-ana" }, data: { categoryId: cat.id } });
    const rows = await getByCategory(familyId, { kind: "family" }, "2026-12", "EXPENSE");
    expect(rows.find((r) => r.name === "Salud")?.cents).toBe(1000);
    const [dic] = (await getMonthlyTrend(familyId, { kind: "family" }, "2026-12", 1)).slice(-1);
    expect(dic.expenseCents).toBe(3000); // 2 privados + 1 compartido; nada de la otra familia
  });

  it("mis movimientos: mis privados, mi parte de los compartidos y los sin reparto que registré", async () => {
    // Luis registra un compartido de $30 repartido: Ana $20, Luis $10.
    await prisma.transaction.create({
      data: {
        familyId,
        createdById: luis.id,
        type: "EXPENSE",
        scope: "SHARED",
        amount: "30",
        description: "repartido",
        transactionDate: new Date("2026-12-11T00:00:00Z"),
        allocations: { create: [{ userId: ana.id, amount: "20" }, { userId: luis.id, amount: "10" }] },
      },
    });
    const mine = async (u: U) => {
      const s = { kind: "owner" as const, ownerUserId: u.id, name: u.name, isMe: true };
      return (await getMonthlyTrend(familyId, s, "2026-12", 1))[0].expenseCents;
    };
    expect(await mine(ana)).toBe(3000); // privado 10 + su parte 20
    expect(await mine(luis)).toBe(2000); // privado 10 + su parte 10 (no los 30 que registró)
    expect(await mine(papa)).toBe(1000); // el compartido sin reparto que registró
  });
});
