import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Historial · FamilyFinance" };

const PAGE = 50;

// Textos legibles para cada acción registrada en la auditoría.
const LABELS: Record<string, string> = {
  FAMILY_CREATED: "creó la familia",
  MEMBER_JOINED: "se unió a la familia",
  MEMBER_ROLE_CHANGED: "cambió el rol de un integrante",
  MEMBER_DEACTIVATED: "desactivó a un integrante",
  MEMBER_REACTIVATED: "reactivó a un integrante",
  INVITATION_CREATED: "envió una invitación",
  INVITATION_REVOKED: "anuló una invitación",
  CATEGORY_CREATED: "creó una categoría",
  CATEGORY_RENAMED: "renombró una categoría",
  CATEGORY_DELETED: "eliminó una categoría",
  PAYMENT_METHOD_CREATED: "creó un método de pago",
  PAYMENT_METHOD_RENAMED: "renombró un método de pago",
  PAYMENT_METHOD_DELETED: "eliminó un método de pago",
  TRANSACTION_CREATED: "registró un movimiento",
  TRANSACTION_UPDATED: "editó un movimiento",
  TRANSACTION_DELETED: "eliminó un movimiento (aprobado)",
  DELETION_REQUESTED: "solicitó eliminar un movimiento",
  DELETION_APPROVED: "aprobó una eliminación",
  DELETION_REJECTED: "rechazó una eliminación",
  DELETION_CANCELLED: "canceló su solicitud de eliminación",
  PERMISSION_REQUESTED: "solicitó acceso a movimientos privados",
  PERMISSION_GRANTED: "concedió acceso a movimientos privados",
  PERMISSION_APPROVED: "aprobó una solicitud de acceso",
  PERMISSION_DENIED: "denegó una solicitud de acceso",
  PERMISSION_REVOKED: "revocó un acceso",
  PERMISSION_REQUEST_CANCELLED: "canceló una solicitud de acceso",
};

const dateFmt = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Panama",
});

export default async function HistoryPage({ searchParams }: PageProps<"/panel/historial">) {
  const { membership, familyId } = await requireActiveMemberPage();
  // Solo padres/madres. 404 para no revelar que la página existe.
  if (membership.role !== "PARENT") notFound();

  const { p } = await searchParams;
  const page = Math.max(1, Number(typeof p === "string" ? p : 1) || 1);

  // Sin "details": pueden contener importes de movimientos privados.
  const rows = await prisma.auditLog.findMany({
    where: { familyId },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE,
    take: PAGE + 1,
    select: { id: true, action: true, entityType: true, createdAt: true, actor: { select: { name: true } } },
  });
  const hasMore = rows.length > PAGE;

  return (
    <>
      <h1 className="text-2xl font-semibold text-zinc-900">Historial de la familia</h1>
      <p className="mt-1 max-w-2xl text-zinc-600">
        Registro de las acciones importantes. No muestra importes ni detalles de los movimientos privados.
      </p>
      <Card className="mt-5 overflow-hidden p-0">
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-zinc-600">Todavía no hay acciones registradas.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {rows.slice(0, PAGE).map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-2.5 text-sm">
                <span className="text-zinc-800">
                  <span className="font-medium text-zinc-900">{r.actor?.name ?? "Alguien"}</span>{" "}
                  {LABELS[r.action] ?? r.action.toLowerCase()}
                </span>
                <time className="text-xs tabular-nums text-zinc-500" dateTime={r.createdAt.toISOString()}>
                  {dateFmt.format(r.createdAt)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div className="mt-3 flex justify-between text-sm">
        {page > 1 ? (
          <Link href={`/panel/historial?p=${page - 1}`} className="font-medium text-emerald-700 hover:underline">
            ← Más recientes
          </Link>
        ) : (
          <span />
        )}
        {hasMore && (
          <Link href={`/panel/historial?p=${page + 1}`} className="font-medium text-emerald-700 hover:underline">
            Más antiguos →
          </Link>
        )}
      </div>
    </>
  );
}
