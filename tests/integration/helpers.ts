import { prisma } from "@/lib/prisma";

/** Vacía todas las tablas de la base de pruebas. */
export async function resetDb() {
  const url = new URL(process.env.DATABASE_URL!);
  if (!url.pathname.endsWith("_test")) throw new Error("resetDb solo se ejecuta en la base de pruebas.");
  await prisma.$executeRawUnsafe(`
    TRUNCATE "AuditLog", "TransactionDeletionRequest", "AccessPermission", "TransactionAllocation",
             "Transaction", "PaymentMethod", "Category", "Invitation", "FamilyMember", "Family", "User", "LoginAttempt"
    RESTART IDENTITY CASCADE`);
}

let n = 0;
export async function makeUser(name: string) {
  n += 1;
  return prisma.user.create({ data: { name, email: `${name.toLowerCase()}${n}@prueba.test`, passwordHash: "x" } });
}

/** Familia con un padre y los integrantes indicados (todos activos). */
export async function makeFamily(name: string, parent: { id: string }, members: { id: string }[] = []) {
  const family = await prisma.family.create({ data: { name } });
  await prisma.familyMember.create({ data: { familyId: family.id, userId: parent.id, role: "PARENT", status: "ACTIVE" } });
  for (const m of members) {
    await prisma.familyMember.create({ data: { familyId: family.id, userId: m.id, role: "MEMBER", status: "ACTIVE" } });
  }
  return family;
}

type TxInput = {
  familyId: string;
  createdById: string;
  type: "INCOME" | "EXPENSE";
  scope: "INDIVIDUAL" | "SHARED";
  amount: string;
  date?: string;
  categoryId?: string;
  allocations?: { userId: string; amount: string }[];
};

export function makeTx(t: TxInput) {
  return prisma.transaction.create({
    data: {
      familyId: t.familyId,
      createdById: t.createdById,
      ownerUserId: t.scope === "INDIVIDUAL" ? t.createdById : null,
      type: t.type,
      scope: t.scope,
      amount: t.amount,
      categoryId: t.categoryId,
      transactionDate: new Date(`${t.date ?? "2026-12-10"}T00:00:00Z`),
      allocations: t.allocations ? { create: t.allocations } : undefined,
    },
  });
}

export const DEC = { start: new Date("2026-12-01T00:00:00Z"), end: new Date("2027-01-01T00:00:00Z") };
