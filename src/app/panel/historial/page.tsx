import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
import { requireActiveMemberPage } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { BackToSettings } from "@/components/back-to-settings";
import { formatDateTime } from "@/i18n/format";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.history.metaTitle} · FamilyFinance` };
}

const PAGE = 50;

export default async function HistoryPage({ searchParams }: PageProps<"/panel/historial">) {
  const { membership, familyId } = await requireActiveMemberPage();
  // Solo padres/madres. 404 para no revelar que la página existe.
  if (membership.role !== "PARENT") notFound();

  const { p } = await searchParams;
  const { t, locale } = await getT();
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
      <BackToSettings />
      <h1 className="text-2xl font-semibold text-zinc-900">{t.history.title}</h1>
      <p className="mt-1 max-w-2xl text-zinc-600">
        {t.history.intro}
      </p>
      <Card className="mt-5 overflow-hidden p-0">
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-zinc-600">{t.history.empty}</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {rows.slice(0, PAGE).map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-2.5 text-sm">
                <span className="text-zinc-800">
                  <span className="font-medium text-zinc-900">{r.actor?.name ?? t.common.someone}</span>{" "}
                  {t.history.labels[r.action] ?? r.action.toLowerCase()}
                </span>
                <time className="text-xs tabular-nums text-zinc-500" dateTime={r.createdAt.toISOString()}>
                  {formatDateTime(r.createdAt, locale)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div className="mt-3 flex justify-between text-sm">
        {page > 1 ? (
          <Link href={`/panel/historial?p=${page - 1}`} className="font-medium text-emerald-700 hover:underline">
            {t.history.newer}
          </Link>
        ) : (
          <span />
        )}
        {hasMore && (
          <Link href={`/panel/historial?p=${page + 1}`} className="font-medium text-emerald-700 hover:underline">
            {t.history.older}
          </Link>
        )}
      </div>
    </>
  );
}
