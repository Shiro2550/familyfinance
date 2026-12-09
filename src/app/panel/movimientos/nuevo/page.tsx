import type { Metadata } from "next";
import { createTransaction } from "@/app/actions/transactions";
import { TransactionForm } from "@/components/transaction-form";
import { Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { DATE_RE, todayIn } from "@/lib/money";
import { getActiveMembers, getCategories } from "@/services/transactions";

export const metadata: Metadata = { title: "Nuevo movimiento · FamilyFinance" };

export default async function NewTransactionPage({ searchParams }: PageProps<"/panel/movimientos/nuevo">) {
  const { membership, familyId } = await requireActiveMemberPage();
  const { tipo, alcance, fecha } = await searchParams;
  const [members, categories] = await Promise.all([getActiveMembers(familyId), getCategories(familyId)]);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-semibold text-zinc-900">Nuevo movimiento</h1>
      <Card>
        <TransactionForm
          action={createTransaction}
          members={members.map((m) => ({ userId: m.userId, name: m.user.name }))}
          categories={categories}
          submitLabel="Guardar movimiento"
          initial={{
            type: tipo === "ingreso" ? "INCOME" : "EXPENSE",
            scope: alcance === "compartido" ? "SHARED" : "INDIVIDUAL",
            amount: "",
            transactionDate:
              typeof fecha === "string" && DATE_RE.test(fecha) ? fecha : todayIn(membership.family.timezone),
            categoryId: "",
            description: "",
            distribute: false,
            allocations: {},
          }}
        />
      </Card>
    </div>
  );
}
