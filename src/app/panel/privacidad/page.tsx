import type { Metadata } from "next";
import type { ReactNode } from "react";
import { decidePermission, revokePermission } from "@/app/actions/permissions";
import { InlineAction } from "@/components/family-forms";
import { PermissionForm } from "@/components/permission-forms";
import { Badge, Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { canAuthorize, canRevoke, isExpired } from "@/services/permissions";
import { getActiveMembers } from "@/services/transactions";
import { BackToSettings } from "@/components/back-to-settings";
import type { Messages } from "@/i18n";
import { formatDate } from "@/i18n/format";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.privacy.metaTitle} · FamilyFinance` };
}

type Perm = Awaited<ReturnType<typeof loadPermissions>>[number];

function loadPermissions(familyId: string, userId: string, isParent: boolean) {
  return prisma.accessPermission.findMany({
    where: { familyId, ...(isParent ? {} : { OR: [{ ownerUserId: userId }, { granteeUserId: userId }] }) },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      ownerUserId: true,
      granteeUserId: true,
      requestedById: true,
      canViewMovements: true,
      canViewReports: true,
      expiresAt: true,
      decidedAt: true,
      createdAt: true,
      owner: { select: { name: true } },
      grantee: { select: { name: true } },
      authorizedBy: { select: { name: true } },
    },
  });
}

export default async function PrivacyPage() {
  const { user, membership, familyId } = await requireActiveMemberPage();
  const isParent = membership.role === "PARENT";
  const actor = { userId: user.id, role: membership.role, status: membership.status };
  const now = new Date();
  const { t, locale } = await getT();
  const P = t.privacy;
  const you = t.common.you;

  const [perms, members] = await Promise.all([loadPermissions(familyId, user.id, isParent), getActiveMembers(familyId)]);

  const isLive = (p: Perm) => p.status === "PENDING" || (p.status === "APPROVED" && !isExpired(p, now));
  const toDecide = perms.filter((p) => p.status === "PENDING" && canAuthorize(actor, p.ownerUserId, p.granteeUserId));
  // Las pendientes que me toca decidir ya salen arriba; no se repiten aquí.
  const onMine = perms.filter((p) => p.ownerUserId === user.id && isLive(p) && !toDecide.includes(p));
  const mineOnOthers = perms.filter((p) => p.granteeUserId === user.id && isLive(p));
  const familyLive = isParent
    ? perms.filter((p) => isLive(p) && p.ownerUserId !== user.id && p.granteeUserId !== user.id)
    : [];
  const history = perms.filter((p) => !isLive(p)).slice(0, 15);

  const others = members.filter((m) => m.userId !== user.id).map((m) => ({ userId: m.userId, name: m.user.name }));
  const everyone = members.map((m) => ({ userId: m.userId, name: m.user.name }));

  const row = (p: Perm, who: ReactNode) => (
    <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-900">{who}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <StatusBadge p={p} now={now} t={t} />
          <span>{scopeText(p)}</span>
          {p.authorizedBy && p.status !== "PENDING" && <span>{P.decidedBy(p.authorizedBy.name)}</span>}
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        {p.status === "PENDING" && canAuthorize(actor, p.ownerUserId, p.granteeUserId) && (
          <>
            <InlineAction action={decidePermission} fields={{ permissionId: p.id, decision: "approve" }} label={P.approve} variant="primary" />
            <InlineAction action={decidePermission} fields={{ permissionId: p.id, decision: "deny" }} label={P.deny} variant="danger" />
          </>
        )}
        {isLive(p) && canRevoke(actor, p.ownerUserId, p.granteeUserId) && !(p.status === "PENDING" && canAuthorize(actor, p.ownerUserId, p.granteeUserId)) && (
          <InlineAction
            action={revokePermission}
            fields={{ permissionId: p.id }}
            label={p.status === "PENDING" ? P.cancel : p.granteeUserId === user.id ? P.giveUp : P.revoke}
            variant="danger"
          />
        )}
      </div>
    </li>
  );

  return (
    <>
      <BackToSettings />
      <h1 className="text-2xl font-semibold text-zinc-900">{P.metaTitle}</h1>
      <p className="mt-1 max-w-2xl text-zinc-600">
        {P.intro}
      </p>

      {toDecide.length > 0 && (
        <Section title={P.toDecide(toDecide.length)} highlight>
          {toDecide.map((p) => row(p, P.wantsToSee(p.grantee.name, p.ownerUserId === user.id ? you : p.owner.name)))}
        </Section>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">{P.whoSeesMine}</h2>
          {onMine.length === 0 ? (
            <p className="px-5 pt-2 text-sm text-zinc-600">{P.nobody}</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">{onMine.map((p) => row(p, p.grantee.name))}</ul>
          )}
          <div className="border-t border-zinc-100 bg-zinc-50/60 p-5">
            <h3 className="mb-3 text-sm font-medium text-zinc-800">{P.giveAccess}</h3>
            {others.length === 0 ? (
              <p className="text-sm text-zinc-500">{P.noOthers}</p>
            ) : (
              <PermissionForm mode="grant" grantees={others} />
            )}
          </div>
        </Card>

        <Card className="overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">{P.othersISee}</h2>
          {mineOnOthers.length === 0 ? (
            <p className="px-5 pt-2 text-sm text-zinc-600">{P.noneYet}</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">{mineOnOthers.map((p) => row(p, p.owner.name))}</ul>
          )}
          <div className="border-t border-zinc-100 bg-zinc-50/60 p-5">
            <h3 className="mb-3 text-sm font-medium text-zinc-800">{P.requestAccess}</h3>
            {others.length === 0 ? (
              <p className="text-sm text-zinc-500">{P.noOthers}</p>
            ) : (
              <PermissionForm mode="request" owners={others} />
            )}
          </div>
        </Card>
      </div>

      {isParent && (
        <Card className="mt-4 overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">{P.betweenOthers}</h2>
          <p className="px-5 text-xs text-zinc-500">{P.betweenOthersHint}</p>
          {familyLive.length === 0 ? (
            <p className="px-5 pt-2 text-sm text-zinc-600">{P.noneBetween}</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {familyLive.map((p) => row(p, P.movementsOf(p.grantee.name, p.owner.name)))}
            </ul>
          )}
          <div className="border-t border-zinc-100 bg-zinc-50/60 p-5">
            <h3 className="mb-3 text-sm font-medium text-zinc-800">{P.grantBetween}</h3>
            <PermissionForm mode="admin" owners={everyone} grantees={others} />
          </div>
        </Card>
      )}

      {history.length > 0 && (
        <Section title={P.recentHistory}>
          {history.map((p) => row(p, P.movementsOf(p.granteeUserId === user.id ? t.common.youSubject : p.grantee.name, p.ownerUserId === user.id ? you : p.owner.name)))}
        </Section>
      )}
    </>
  );

  function scopeText(p: Perm) {
    const what = [p.canViewMovements && P.movements, p.canViewReports && P.reports].filter(Boolean).join(P.and);
    const until = p.expiresAt ? P.until(formatDate(p.expiresAt, locale)) : P.noExpiry;
    return `${what} · ${until}`;
  }
}

function StatusBadge({ p, now, t }: { p: Perm; now: Date; t: Messages }) {
  const P = t.privacy;
  if (p.status === "PENDING") return <Badge tone="amber">{P.pending}</Badge>;
  if (p.status === "APPROVED") return isExpired(p, now) ? <Badge>{P.expired}</Badge> : <Badge tone="emerald">{P.active}</Badge>;
  if (p.status === "DENIED") return <Badge tone="red">{P.denied}</Badge>;
  return <Badge>{P.revoked}</Badge>;
}

function Section({ title, children, highlight }: { title: string; children: ReactNode; highlight?: boolean }) {
  return (
    <Card className={`mt-4 overflow-hidden p-0 ${highlight ? "border-amber-300" : ""}`}>
      <h2 className="px-5 pt-5 font-semibold text-zinc-900">{title}</h2>
      <ul className="mt-2 divide-y divide-zinc-100">{children}</ul>
    </Card>
  );
}
