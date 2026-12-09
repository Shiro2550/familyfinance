import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { makeFamily, makeTx, makeUser, resetDb } from "./helpers";

describe("integridad en la base de datos", () => {
  let ana: { id: string }, papa: { id: string }, familyId: string;

  beforeEach(async () => {
    await resetDb();
    papa = await makeUser("Papa");
    ana = await makeUser("Ana");
    familyId = (await makeFamily("Prueba", papa, [ana])).id;
  });

  const base = () => ({
    familyId,
    createdById: ana.id,
    type: "EXPENSE" as const,
    transactionDate: new Date("2026-12-10T00:00:00Z"),
  });

  it("rechaza importes cero o negativos", async () => {
    await expect(prisma.transaction.create({ data: { ...base(), scope: "SHARED", amount: "0" } })).rejects.toThrow();
    await expect(prisma.transaction.create({ data: { ...base(), scope: "SHARED", amount: "-5" } })).rejects.toThrow();
  });

  it("individual exige propietario y compartido no lo admite", async () => {
    await expect(prisma.transaction.create({ data: { ...base(), scope: "INDIVIDUAL", amount: "5" } })).rejects.toThrow();
    await expect(
      prisma.transaction.create({ data: { ...base(), scope: "SHARED", ownerUserId: ana.id, amount: "5" } }),
    ).rejects.toThrow();
  });

  it("no permite repetir integrante en un reparto", async () => {
    const t = await makeTx({ familyId, createdById: ana.id, type: "EXPENSE", scope: "SHARED", amount: "20" });
    await prisma.transactionAllocation.create({ data: { transactionId: t.id, userId: ana.id, amount: "10" } });
    await expect(
      prisma.transactionAllocation.create({ data: { transactionId: t.id, userId: ana.id, amount: "10" } }),
    ).rejects.toThrow();
  });

  it("solo una solicitud de eliminación pendiente por movimiento", async () => {
    const t = await makeTx({ familyId, createdById: ana.id, type: "EXPENSE", scope: "SHARED", amount: "20" });
    await prisma.transactionDeletionRequest.create({ data: { transactionId: t.id, requestedById: ana.id } });
    await expect(
      prisma.transactionDeletionRequest.create({ data: { transactionId: t.id, requestedById: papa.id } }),
    ).rejects.toMatchObject({ code: "P2002" });
    // Una vez decidida, se puede volver a pedir.
    await prisma.transactionDeletionRequest.updateMany({ data: { status: "REJECTED" } });
    await expect(
      prisma.transactionDeletionRequest.create({ data: { transactionId: t.id, requestedById: papa.id } }),
    ).resolves.toBeTruthy();
  });

  it("un usuario solo puede pertenecer a una familia", async () => {
    const otra = await prisma.family.create({ data: { name: "Otra" } });
    await expect(
      prisma.familyMember.create({ data: { familyId: otra.id, userId: ana.id, role: "MEMBER" } }),
    ).rejects.toThrow();
  });
});
