import "server-only";
import { prisma } from "@/lib/prisma";
import { canReviewDeletion, getActiveParentIds } from "@/services/deletions";
import { canAuthorize } from "@/services/permissions";

/** Cuántas cosas esperan una decisión de este usuario (para los avisos del menú). */
export async function getPendingCounts(familyId: string, userId: string, role: "PARENT" | "MEMBER") {
  const actor = { userId, role, status: "ACTIVE" as const };
  const [perms, requests, parents] = await Promise.all([
    prisma.accessPermission.findMany({
      where: { familyId, status: "PENDING" },
      select: { ownerUserId: true, granteeUserId: true },
    }),
    prisma.transactionDeletionRequest.findMany({
      where: { status: "PENDING", transaction: { familyId } },
      select: {
        requestedById: true,
        transaction: { select: { scope: true, ownerUserId: true, createdById: true, deletedAt: true } },
      },
    }),
    getActiveParentIds(familyId),
  ]);
  return {
    permissions: perms.filter((p) => canAuthorize(actor, p.ownerUserId, p.granteeUserId)).length,
    deletions: requests.filter((r) => canReviewDeletion(r, r.transaction, actor, parents)).length,
  };
}
