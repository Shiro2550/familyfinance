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

export const metadata: Metadata = { title: "Privacidad · FamilyFinance" };

const dateFmt = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Panama" });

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
          <StatusBadge p={p} now={now} />
          <span>{scopeText(p)}</span>
          {p.authorizedBy && p.status !== "PENDING" && <span>· decidió {p.authorizedBy.name}</span>}
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-2">
        {p.status === "PENDING" && canAuthorize(actor, p.ownerUserId, p.granteeUserId) && (
          <>
            <InlineAction action={decidePermission} fields={{ permissionId: p.id, decision: "approve" }} label="Aprobar" variant="primary" />
            <InlineAction action={decidePermission} fields={{ permissionId: p.id, decision: "deny" }} label="Denegar" variant="danger" />
          </>
        )}
        {isLive(p) && canRevoke(actor, p.ownerUserId, p.granteeUserId) && !(p.status === "PENDING" && canAuthorize(actor, p.ownerUserId, p.granteeUserId)) && (
          <InlineAction
            action={revokePermission}
            fields={{ permissionId: p.id }}
            label={p.status === "PENDING" ? "Cancelar" : p.granteeUserId === user.id ? "Renunciar" : "Revocar"}
            variant="danger"
          />
        )}
      </div>
    </li>
  );

  return (
    <>
      <h1 className="text-2xl font-semibold text-zinc-900">Privacidad</h1>
      <p className="mt-1 max-w-2xl text-zinc-600">
        Tus movimientos privados solo los ves tú. Para que otra persona los vea hace falta un permiso, que puede dar el
        propietario o un padre/madre. Nadie puede darse acceso a sí mismo.
      </p>

      {toDecide.length > 0 && (
        <Section title={`Solicitudes por decidir (${toDecide.length})`} highlight>
          {toDecide.map((p) => row(p, <>{p.grantee.name} quiere ver los movimientos de {p.ownerUserId === user.id ? "ti" : p.owner.name}</>))}
        </Section>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">Quién puede ver mis movimientos</h2>
          {onMine.length === 0 ? (
            <p className="px-5 pt-2 text-sm text-zinc-600">Nadie más. Tus movimientos privados son solo tuyos.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">{onMine.map((p) => row(p, p.grantee.name))}</ul>
          )}
          <div className="border-t border-zinc-100 bg-zinc-50/60 p-5">
            <h3 className="mb-3 text-sm font-medium text-zinc-800">Dar acceso a mis movimientos</h3>
            {others.length === 0 ? (
              <p className="text-sm text-zinc-500">No hay otros integrantes activos.</p>
            ) : (
              <PermissionForm mode="grant" grantees={others} />
            )}
          </div>
        </Card>

        <Card className="overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">Movimientos de otros que puedo ver</h2>
          {mineOnOthers.length === 0 ? (
            <p className="px-5 pt-2 text-sm text-zinc-600">Ninguno por ahora.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">{mineOnOthers.map((p) => row(p, p.owner.name))}</ul>
          )}
          <div className="border-t border-zinc-100 bg-zinc-50/60 p-5">
            <h3 className="mb-3 text-sm font-medium text-zinc-800">Solicitar acceso</h3>
            {others.length === 0 ? (
              <p className="text-sm text-zinc-500">No hay otros integrantes activos.</p>
            ) : (
              <PermissionForm mode="request" owners={others} />
            )}
          </div>
        </Card>
      </div>

      {isParent && (
        <Card className="mt-4 overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">Permisos entre otros integrantes</h2>
          <p className="px-5 text-xs text-zinc-500">Como padre/madre puedes concederlos o revocarlos, pero no dártelos a ti.</p>
          {familyLive.length === 0 ? (
            <p className="px-5 pt-2 text-sm text-zinc-600">No hay permisos activos entre otros integrantes.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100">
              {familyLive.map((p) => row(p, <>{p.grantee.name} → movimientos de {p.owner.name}</>))}
            </ul>
          )}
          <div className="border-t border-zinc-100 bg-zinc-50/60 p-5">
            <h3 className="mb-3 text-sm font-medium text-zinc-800">Conceder acceso entre integrantes</h3>
            <PermissionForm mode="admin" owners={everyone} grantees={others} />
          </div>
        </Card>
      )}

      {history.length > 0 && (
        <Section title="Historial reciente">
          {history.map((p) => row(p, <>{p.granteeUserId === user.id ? "Tú" : p.grantee.name} → movimientos de {p.ownerUserId === user.id ? "ti" : p.owner.name}</>))}
        </Section>
      )}
    </>
  );

  function scopeText(p: Perm) {
    const what = [p.canViewMovements && "movimientos", p.canViewReports && "reportes"].filter(Boolean).join(" y ");
    const until = p.expiresAt ? `hasta el ${dateFmt.format(p.expiresAt)}` : "sin caducidad";
    return `${what} · ${until}`;
  }
}

function StatusBadge({ p, now }: { p: Perm; now: Date }) {
  if (p.status === "PENDING") return <Badge tone="amber">Pendiente</Badge>;
  if (p.status === "APPROVED") return isExpired(p, now) ? <Badge>Caducado</Badge> : <Badge tone="emerald">Activo</Badge>;
  if (p.status === "DENIED") return <Badge tone="red">Denegado</Badge>;
  return <Badge>Revocado</Badge>;
}

function Section({ title, children, highlight }: { title: string; children: ReactNode; highlight?: boolean }) {
  return (
    <Card className={`mt-4 overflow-hidden p-0 ${highlight ? "border-amber-300" : ""}`}>
      <h2 className="px-5 pt-5 font-semibold text-zinc-900">{title}</h2>
      <ul className="mt-2 divide-y divide-zinc-100">{children}</ul>
    </Card>
  );
}
