import { categoryLabel } from "@/lib/catalog-rules";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cancelDeletion, reviewDeletion } from "@/app/actions/deletions";
import { InlineAction } from "@/components/family-forms";
import { Alert, Badge, Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { formatCents, formatDay, toCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { canReviewDeletion, getActiveParentIds } from "@/services/deletions";

export const metadata: Metadata = { title: "Solicitudes · FamilyFinance" };

const dateFmt = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Panama" });

export default async function RequestsPage({ searchParams }: PageProps<"/panel/solicitudes">) {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const { ok } = await searchParams;
  const isParent = membership.role === "PARENT";
  const actor = { userId: user.id, role: membership.role, status: membership.status };

  const [requests, parents] = await Promise.all([
    prisma.transactionDeletionRequest.findMany({
      where: { transaction: { familyId } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        status: true,
        reason: true,
        createdAt: true,
        reviewedAt: true,
        requestedById: true,
        requestedBy: { select: { name: true } },
        reviewedBy: { select: { name: true } },
        transaction: {
          select: {
            id: true,
            type: true,
            scope: true,
            amount: true,
            description: true,
            transactionDate: true,
            ownerUserId: true,
            createdById: true,
            deletedAt: true,
            category: { select: { name: true, parent: { select: { name: true } } } },
          },
        },
      },
    }),
    getActiveParentIds(familyId),
  ]);

  const toReview = requests.filter(
    (r) => r.status === "PENDING" && canReviewDeletion(r, r.transaction, actor, parents),
  );
  const mine = requests.filter((r) => r.requestedById === user.id);
  // Los padres ven el historial de la familia; los demás, solo lo suyo.
  const history = isParent ? requests.filter((r) => r.status !== "PENDING").slice(0, 30) : [];

  const item = (r: (typeof requests)[number], actions?: ReactNode) => {
    const t = r.transaction;
    const isIncome = t.type === "INCOME";
    return (
      <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-zinc-900">
            {t.description || (t.category && categoryLabel(t.category)) || (isIncome ? "Ingreso" : "Gasto")}{" "}
            <span className={`tabular-nums ${isIncome ? "text-emerald-700" : "text-red-700"}`}>
              {isIncome ? "+" : "−"}
              {formatCents(toCents(t.amount))}
            </span>
          </p>
          <p className="mt-0.5 text-sm text-zinc-500">
            {formatDay(t.transactionDate)} · {t.scope === "SHARED" ? "Compartido" : "Privado"} · pedida por{" "}
            {r.requestedById === user.id ? "ti" : r.requestedBy.name} el {dateFmt.format(r.createdAt)}
          </p>
          {r.reason && <p className="mt-1 text-sm italic text-zinc-700">“{r.reason}”</p>}
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <StatusBadge status={r.status} />
            {r.reviewedBy && r.reviewedAt && (
              <span>
                por {r.reviewedBy.name} el {dateFmt.format(r.reviewedAt)}
              </span>
            )}
          </p>
        </div>
        {actions && <div className="flex flex-wrap items-start gap-2">{actions}</div>}
      </li>
    );
  };

  return (
    <>
      <h1 className="text-2xl font-semibold text-zinc-900">Solicitudes de eliminación</h1>
      <p className="mt-1 max-w-2xl text-zinc-600">
        Los movimientos no se borran directamente: alguien lo solicita y un padre o madre lo aprueba. Nadie aprueba su
        propia solicitud.
      </p>

      {ok === "enviada" && (
        <div className="mt-4">
          <Alert kind="success">Solicitud enviada. Un padre o madre la revisará.</Alert>
        </div>
      )}

      <Card className={`mt-5 overflow-hidden p-0 ${toReview.length ? "border-amber-300" : ""}`}>
        <h2 className="px-5 pt-5 font-semibold text-zinc-900">Por revisar ({toReview.length})</h2>
        {toReview.length === 0 ? (
          <p className="px-5 pb-5 pt-2 text-sm text-zinc-600">No tienes solicitudes por revisar.</p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-100">
            {toReview.map((r) =>
              item(
                r,
                <>
                  <InlineAction
                    action={reviewDeletion}
                    fields={{ requestId: r.id, decision: "approve" }}
                    label="Aprobar y eliminar"
                    variant="danger"
                  />
                  <InlineAction action={reviewDeletion} fields={{ requestId: r.id, decision: "reject" }} label="Rechazar" />
                </>,
              ),
            )}
          </ul>
        )}
      </Card>

      <Card className="mt-4 overflow-hidden p-0">
        <h2 className="px-5 pt-5 font-semibold text-zinc-900">Mis solicitudes</h2>
        {mine.length === 0 ? (
          <p className="px-5 pb-5 pt-2 text-sm text-zinc-600">
            No has pedido eliminar nada. Para hacerlo, ve a Movimientos y pulsa «Eliminar».
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-100">
            {mine.map((r) =>
              item(
                r,
                r.status === "PENDING" ? (
                  <InlineAction action={cancelDeletion} fields={{ requestId: r.id }} label="Cancelar solicitud" />
                ) : undefined,
              ),
            )}
          </ul>
        )}
      </Card>

      {history.length > 0 && (
        <Card className="mt-4 overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">Historial de la familia</h2>
          <ul className="mt-2 divide-y divide-zinc-100">{history.map((r) => item(r))}</ul>
        </Card>
      )}
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, "amber" | "red" | "zinc" | "emerald"]> = {
    PENDING: ["Pendiente", "amber"],
    APPROVED: ["Aprobada · eliminado", "red"],
    REJECTED: ["Rechazada", "zinc"],
    CANCELLED: ["Cancelada", "zinc"],
  };
  const [label, tone] = map[status] ?? [status, "zinc"];
  return <Badge tone={tone}>{label}</Badge>;
}
