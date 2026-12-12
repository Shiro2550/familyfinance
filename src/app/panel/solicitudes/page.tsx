import { categoryLabel } from "@/lib/catalog-rules";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cancelDeletion, reviewDeletion } from "@/app/actions/deletions";
import { InlineAction } from "@/components/family-forms";
import { Alert, Badge, Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { formatCents, toCents } from "@/lib/money";
import { BackToSettings } from "@/components/back-to-settings";
import type { Messages } from "@/i18n";
import { formatDateTime, formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { prisma } from "@/lib/prisma";
import { canReviewDeletion, getActiveParentIds } from "@/services/deletions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.requests.metaTitle} · FamilyFinance` };
}

export default async function RequestsPage({ searchParams }: PageProps<"/panel/solicitudes">) {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const { ok } = await searchParams;
  const { t: tr, locale } = await getT();
  const when = (d: Date) => formatDateTime(d, locale, false);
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
            category: { select: { name: true, systemKey: true, parent: { select: { name: true, systemKey: true } } } },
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
            {t.description || (t.category && categoryLabel(t.category, tr)) || (isIncome ? tr.common.income : tr.common.expense)}{" "}
            <span className={`tabular-nums ${isIncome ? "text-emerald-700" : "text-red-700"}`}>
              {isIncome ? "+" : "−"}
              {formatCents(toCents(t.amount))}
            </span>
          </p>
          <p className="mt-0.5 text-sm text-zinc-500">
            {formatDay(t.transactionDate, locale)} · {t.scope === "SHARED" ? tr.common.shared : tr.common.private} ·{" "}
            {tr.requests.requestedBy(r.requestedById === user.id ? tr.common.you : r.requestedBy.name, when(r.createdAt))}
          </p>
          {r.reason && <p className="mt-1 text-sm italic text-zinc-700">“{r.reason}”</p>}
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <StatusBadge status={r.status} t={tr} />
            {r.reviewedBy && r.reviewedAt && (
              <span>
                {tr.requests.reviewedBy(r.reviewedBy.name, when(r.reviewedAt))}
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
      <BackToSettings />
      <h1 className="text-2xl font-semibold text-zinc-900">{tr.requests.title}</h1>
      <p className="mt-1 max-w-2xl text-zinc-600">
        {tr.requests.intro}
      </p>

      {ok === "enviada" && (
        <div className="mt-4">
          <Alert kind="success">{tr.requests.sent}</Alert>
        </div>
      )}

      <Card className={`mt-5 overflow-hidden p-0 ${toReview.length ? "border-amber-300" : ""}`}>
        <h2 className="px-5 pt-5 font-semibold text-zinc-900">{tr.requests.toReview(toReview.length)}</h2>
        {toReview.length === 0 ? (
          <p className="px-5 pb-5 pt-2 text-sm text-zinc-600">{tr.requests.noneToReview}</p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-100">
            {toReview.map((r) =>
              item(
                r,
                <>
                  <InlineAction
                    action={reviewDeletion}
                    fields={{ requestId: r.id, decision: "approve" }}
                    label={tr.requests.approveDelete}
                    variant="danger"
                  />
                  <InlineAction action={reviewDeletion} fields={{ requestId: r.id, decision: "reject" }} label={tr.requests.reject} />
                </>,
              ),
            )}
          </ul>
        )}
      </Card>

      <Card className="mt-4 overflow-hidden p-0">
        <h2 className="px-5 pt-5 font-semibold text-zinc-900">{tr.requests.mine}</h2>
        {mine.length === 0 ? (
          <p className="px-5 pb-5 pt-2 text-sm text-zinc-600">
            {tr.requests.noneMine}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-100">
            {mine.map((r) =>
              item(
                r,
                r.status === "PENDING" ? (
                  <InlineAction action={cancelDeletion} fields={{ requestId: r.id }} label={tr.requests.cancelRequest} />
                ) : undefined,
              ),
            )}
          </ul>
        )}
      </Card>

      {history.length > 0 && (
        <Card className="mt-4 overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">{tr.requests.familyHistory}</h2>
          <ul className="mt-2 divide-y divide-zinc-100">{history.map((r) => item(r))}</ul>
        </Card>
      )}
    </>
  );
}

function StatusBadge({ status, t }: { status: string; t: Messages }) {
  const map: Record<string, [string, "amber" | "red" | "zinc" | "emerald"]> = {
    PENDING: [t.requests.pending, "amber"],
    APPROVED: [t.requests.approved, "red"],
    REJECTED: [t.requests.rejected, "zinc"],
    CANCELLED: [t.requests.cancelled, "zinc"],
  };
  const [label, tone] = map[status] ?? [status, "zinc"];
  return <Badge tone={tone}>{label}</Badge>;
}
