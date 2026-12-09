import { categoryLabel } from "@/lib/catalog-rules";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeletionRequestForm } from "@/components/deletion-form";
import { Alert, Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { formatCents, formatDay, toCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { canRequestDeletion } from "@/services/deletions";

export const metadata: Metadata = { title: "Eliminar movimiento · FamilyFinance" };

export default async function DeleteTransactionPage({ params }: PageProps<"/panel/movimientos/[id]/eliminar">) {
  const { id } = await params;
  const { user, membership, familyId } = await requireActiveMemberPage();

  const t = await prisma.transaction.findFirst({
    where: { id, familyId, deletedAt: null },
    include: {
      category: { select: { name: true, parent: { select: { name: true } } } },
      deletionRequests: { where: { status: "PENDING" }, select: { id: true } },
    },
  });
  const actor = { userId: user.id, role: membership.role, status: membership.status };
  // Mismo 404 si no existe o no puede pedirlo: no revela movimientos ajenos.
  if (!t || !canRequestDeletion(t, actor)) notFound();

  const isIncome = t.type === "INCOME";

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-semibold text-zinc-900">Eliminar movimiento</h1>
      <Card>
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <p className="font-medium text-zinc-900">{t.description || (t.category && categoryLabel(t.category)) || (isIncome ? "Ingreso" : "Gasto")}</p>
            <p className="text-sm text-zinc-500">
              {formatDay(t.transactionDate)} · {t.scope === "SHARED" ? "Compartido" : "Privado"}
              {t.category && t.description ? ` · ${categoryLabel(t.category)}` : ""}
            </p>
          </div>
          <p className={`font-semibold tabular-nums ${isIncome ? "text-emerald-700" : "text-red-700"}`}>
            {isIncome ? "+" : "−"}
            {formatCents(toCents(t.amount))}
          </p>
        </div>

        {t.deletionRequests.length > 0 ? (
          <div className="mt-4">
            <Alert kind="info">
              Ya hay una solicitud pendiente para este movimiento.{" "}
              <Link href="/panel/solicitudes" className="font-medium underline">
                Ver solicitudes
              </Link>
            </Alert>
          </div>
        ) : (
          <>
            <p className="my-4 text-sm text-zinc-600">
              Para eliminar un movimiento hace falta la aprobación de un padre o madre (que no seas tú). Mientras la
              solicitud esté pendiente, el movimiento no se puede editar. Si se aprueba, deja de contar en balances y
              calendario, pero queda en el historial.
              {t.scope === "INDIVIDUAL" && " Quien revise la solicitud verá este movimiento privado."}
            </p>
            <DeletionRequestForm transactionId={t.id} />
          </>
        )}
      </Card>
    </div>
  );
}
