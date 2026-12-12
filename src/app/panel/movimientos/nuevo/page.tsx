import type { Metadata } from "next";
import { createTransaction } from "@/app/actions/transactions";
import { TransactionForm } from "@/components/transaction-form";
import { Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { DATE_RE, todayIn } from "@/lib/money";
import {
  getCounterpartySuggestions,
  getUsableCategories,
  getUsablePaymentMethods,
} from "@/services/catalog";
import { getActiveMembers } from "@/services/transactions";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.tx.newTitle} · FamilyFinance` };
}

export default async function NewTransactionPage({
  searchParams,
}: PageProps<"/panel/movimientos/nuevo">) {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const { tipo, alcance, fecha } = await searchParams;
  const { t } = await getT();
  const [members, categories, paymentMethods, counterparties] =
    await Promise.all([
      getActiveMembers(familyId),
      getUsableCategories(familyId, user.id, t),
      getUsablePaymentMethods(familyId, user.id, t),
      getCounterpartySuggestions(familyId, user.id),
    ]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-semibold text-zinc-900">
        {t.tx.newTitle}
      </h1>
      <Card>
        <TransactionForm
          action={createTransaction}
          members={members.map((m) => ({
            userId: m.userId,
            name: m.user.name,
          }))}
          categories={categories}
          paymentMethods={paymentMethods}
          counterparties={counterparties}
          submitLabel={t.tx.save}
          initial={{
            type: tipo === "ingreso" ? "INCOME" : "EXPENSE",
            // Por defecto compartido (lo más habitual); ?alcance=mio abre con "Solo mío".
            scope: alcance === "mio" ? "INDIVIDUAL" : "SHARED",
            amount: "",
            transactionDate:
              typeof fecha === "string" && DATE_RE.test(fecha)
                ? fecha
                : todayIn(membership.family.timezone),
            categoryId: "",
            description: "",
            paymentMethodId: "",
            counterparty: "",
            distribute: false,
            allocations: {},
          }}
        />
      </Card>
    </div>
  );
}
