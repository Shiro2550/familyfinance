import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { changeMemberRole, revokeInvitation, setMemberStatus } from "@/app/actions/family";
import { InlineAction, InviteForm } from "@/components/family-forms";
import { Badge, Card } from "@/components/ui";
import { getCurrentUser } from "@/lib/dal";
import { isEmailConfigured } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { BackToSettings } from "@/components/back-to-settings";
import { formatDate } from "@/i18n/format";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.family.metaTitle} · FamilyFinance` };
}

export default async function FamilyPage() {
  const user = await getCurrentUser();
  const m = user.membership;
  if (!m || m.status !== "ACTIVE") redirect("/panel");
  const { t, locale } = await getT();
  const fmt = (d: Date) => formatDate(d, locale);

  const isParent = m.role === "PARENT";
  const familyId = m.family.id;

  const [members, invitations] = await Promise.all([
    prisma.familyMember.findMany({
      where: { familyId },
      orderBy: [{ status: "asc" }, { role: "asc" }, { joinedAt: "asc" }],
      select: {
        id: true,
        role: true,
        status: true,
        joinedAt: true,
        user: { select: { name: true, email: true } },
      },
    }),
    isParent
      ? prisma.invitation.findMany({
          where: { familyId, status: "PENDING" },
          orderBy: { createdAt: "desc" },
          select: { id: true, email: true, role: true, code: true, expiresAt: true },
        })
      : Promise.resolve([]),
  ]);

  const now = new Date();

  return (
    <>
      <BackToSettings />
      <h1 className="text-2xl font-semibold text-zinc-900">{m.family.name}</h1>
      <p className="mt-1 text-zinc-600">
        {m.family.currency} · {m.family.timezone}
      </p>

      {isParent && (
        <Card className="mt-6">
          <h2 className="mb-3 font-semibold text-zinc-900">{t.family.inviteTitle}</h2>
          <InviteForm emailConfigured={isEmailConfigured()} />
        </Card>
      )}

      <Card className="mt-4 overflow-hidden p-0">
        <h2 className="px-5 pt-5 font-semibold text-zinc-900">{t.family.members(members.length)}</h2>
        <ul className="mt-3 divide-y divide-zinc-100">
          {members.map((mem) => {
            const isMe = mem.id === m.id;
            return (
              <li key={mem.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-zinc-900">
                    {mem.user.name} {isMe && <span className="text-sm font-normal text-zinc-500">{t.family.youTag}</span>}
                  </p>
                  <p className="truncate text-sm text-zinc-500">
                    {mem.user.email} · {t.family.since(fmt(mem.joinedAt))}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={mem.role === "PARENT" ? "emerald" : "zinc"}>
                    {mem.role === "PARENT" ? t.common.parent : t.common.member}
                  </Badge>
                  {mem.status !== "ACTIVE" && <Badge tone="red">{t.family.deactivated}</Badge>}
                  {isParent && (
                    <>
                      <InlineAction
                        action={changeMemberRole}
                        fields={{ memberId: mem.id, role: mem.role === "PARENT" ? "MEMBER" : "PARENT" }}
                        label={mem.role === "PARENT" ? t.family.makeMember : t.family.makeParent}
                        confirm={
                          isMe && mem.role === "PARENT"
                            ? t.family.confirmSelfDemote
                            : undefined
                        }
                      />
                      {!isMe &&
                        (mem.status === "ACTIVE" ? (
                          <InlineAction
                            action={setMemberStatus}
                            fields={{ memberId: mem.id, status: "INACTIVE" }}
                            label={t.family.deactivate}
                            variant="danger"
                            confirm={t.family.confirmDeactivate(mem.user.name)}
                          />
                        ) : (
                          <InlineAction
                            action={setMemberStatus}
                            fields={{ memberId: mem.id, status: "ACTIVE" }}
                            label={t.family.reactivate}
                          />
                        ))}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {isParent && invitations.length > 0 && (
        <Card className="mt-4 overflow-hidden p-0">
          <h2 className="px-5 pt-5 font-semibold text-zinc-900">{t.family.pendingInvites}</h2>
          <ul className="mt-3 divide-y divide-zinc-100">
            {invitations.map((inv) => {
              const expired = inv.expiresAt < now;
              return (
                <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-zinc-900">{inv.email}</p>
                    <p className="text-sm text-zinc-500">
                      {t.family.code} <span className="font-mono tracking-wider text-zinc-800">{inv.code}</span> ·{" "}
                      {expired ? t.family.expiredLower : t.family.expiresOn(fmt(inv.expiresAt))}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={inv.role === "PARENT" ? "emerald" : "zinc"}>
                      {inv.role === "PARENT" ? t.common.parent : t.common.member}
                    </Badge>
                    {expired && <Badge tone="amber">{t.family.expired}</Badge>}
                    <InlineAction
                      action={revokeInvitation}
                      fields={{ invitationId: inv.id }}
                      label={t.family.revoke}
                      variant="danger"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
