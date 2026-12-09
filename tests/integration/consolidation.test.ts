import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getFamilyTotals, getMyAllocationTotals, getMyIndividualTotals, getSharedTotals } from "@/services/consolidation";
import { DEC, makeFamily, makeTx, makeUser, resetDb } from "./helpers";

describe("consolidado familiar (ejemplo del documento)", () => {
  let ana: { id: string }, luis: { id: string }, familyId: string;

  beforeEach(async () => {
    await resetDb();
    ana = await makeUser("Ana");
    luis = await makeUser("Luis");
    familyId = (await makeFamily("Prueba", ana, [luis])).id;

    // Ingreso privado de Ana: 1,500. Gasto compartido de 210 repartido 110/100.
    await makeTx({ familyId, createdById: ana.id, type: "INCOME", scope: "INDIVIDUAL", amount: "1500" });
    await makeTx({
      familyId,
      createdById: ana.id,
      type: "EXPENSE",
      scope: "SHARED",
      amount: "210",
      allocations: [
        { userId: ana.id, amount: "110" },
        { userId: luis.id, amount: "100" },
      ],
    });
  });

  it("suma ingresos y gastos sin duplicar el reparto", async () => {
    const t = await getFamilyTotals(familyId, DEC);
    expect(t).toEqual({ incomeCents: 150000, expenseCents: 21000, balanceCents: 129000, count: 2 });
  });

  it("calcula la parte de cada integrante", async () => {
    expect((await getMyAllocationTotals(familyId, luis.id, DEC)).expenseCents).toBe(10000);
    expect((await getMyAllocationTotals(familyId, ana.id, DEC)).expenseCents).toBe(11000);
  });

  it("separa privados y compartidos", async () => {
    expect((await getMyIndividualTotals(familyId, ana.id, DEC)).incomeCents).toBe(150000);
    expect((await getMyIndividualTotals(familyId, luis.id, DEC)).incomeCents).toBe(0);
    expect((await getSharedTotals(familyId, DEC)).expenseCents).toBe(21000);
  });

  it("excluye movimientos eliminados lógicamente", async () => {
    await prisma.transaction.updateMany({ where: { familyId, scope: "SHARED" }, data: { deletedAt: new Date() } });
    const t = await getFamilyTotals(familyId, DEC);
    expect(t.expenseCents).toBe(0);
    expect((await getMyAllocationTotals(familyId, luis.id, DEC)).expenseCents).toBe(0);
  });

  it("usa la fecha del movimiento, no la de registro", async () => {
    await makeTx({ familyId, createdById: luis.id, type: "EXPENSE", scope: "SHARED", amount: "50", date: "2026-11-30" });
    expect((await getFamilyTotals(familyId, DEC)).expenseCents).toBe(21000);
  });
});
