import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { updateTransaction } from "@/app/actions/transactions";
import { TransactionForm } from "@/components/transaction-form";
import { Alert, Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { dateToInput } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { getCounterpartySuggestions, getUsableCategories, getUsablePaymentMethods } from "@/services/catalog";
import { canEditTransaction, getActiveMembers } from "@/services/transactions";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.tx.editTitle} · FamilyFinance` };
}

export default async function EditTransactionPage({ params }: PageProps<"/panel/movimientos/[id]/editar">) {
  const { id } = await params;
  const { user, familyId } = await requireActiveMemberPage();
  const { t: tr } = await getT();

  const t = await prisma.transaction.findFirst({
    where: { id, familyId, deletedAt: null },
    include: {
      allocations: { include: { user: { select: { name: true } } } },
      deletionRequests: { where: { status: "PENDING" }, select: { id: true } },
    },
  });
  // Mismo mensaje si no existe o no es suyo: no revela movimientos ajenos.
  if (!t || !canEditTransaction(t, user.id)) notFound();

  const [activeMembers, categories, paymentMethods, counterparties] = await Promise.all([
    getActiveMembers(familyId),
    getUsableCategories(familyId, user.id, tr),
    getUsablePaymentMethods(familyId, user.id, tr),
    getCounterpartySuggestions(familyId, user.id),
  ]);

  // Incluye a quien ya tenía parte del reparto aunque ahora esté desactivado.
  const members = activeMembers.map((m) => ({ userId: m.userId, name: m.user.name }));
  for (const a of t.allocations) {
    if (!members.some((m) => m.userId === a.userId)) members.push({ userId: a.userId, name: tr.tx.inactive(a.user.name) });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-semibold text-zinc-900">{tr.tx.editTitle}</h1>
      {t.deletionRequests.length > 0 ? (
        <Alert kind="info">{tr.tx.pendingDeletionInfo}</Alert>
      ) : (
        <Card>
          <TransactionForm
            action={updateTransaction.bind(null, t.id)}
            members={members}
            categories={categories}
            paymentMethods={paymentMethods}
            counterparties={counterparties}
            lockScope
            submitLabel={tr.tx.saveChanges}
            initial={{
              type: t.type,
              scope: t.scope,
              amount: t.amount.toFixed(2),
              transactionDate: dateToInput(t.transactionDate),
              categoryId: t.categoryId ?? "",
              description: t.description ?? "",
              paymentMethodId: t.paymentMethodId ?? "",
              counterparty: t.counterparty ?? "",
              distribute: t.allocations.length > 0,
              allocations: Object.fromEntries(t.allocations.map((a) => [a.userId, a.amount.toFixed(2)])),
            }}
          />
          <p className="mt-4 text-xs text-zinc-500">{tr.tx.editAudited}</p>
        </Card>
      )}
    </div>
  );
}
