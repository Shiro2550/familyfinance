"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { AccessError, requireActiveMember } from "@/lib/dal";
import { translateError } from "@/i18n";
import { getT } from "@/i18n/server";
import type { FormState } from "@/lib/validations/family";
import {
  canRequestDeletion,
  canReviewDeletion,
  getActiveParentIds,
  someoneCanReview,
} from "@/services/deletions";

async function guarded(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AccessError) return { message: translateError((await getT()).t, e.message) };
    // Índice único parcial: ya existe una solicitud pendiente para ese movimiento.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { message: (await getT()).t.errors.delPending };
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      return { message: (await getT()).t.errors.concurrent };
    }
    throw e;
  }
}

const reasonSchema = z.string().trim().max(300, "max300");

// ───────────── Solicitar ─────────────

export async function requestDeletion(_s: FormState, formData: FormData): Promise<FormState> {
  const result = await guarded(async () => {
    const { user, membership, familyId } = await requireActiveMember();
    const transactionId = String(formData.get("transactionId") ?? "");
    const reason = reasonSchema.safeParse(String(formData.get("reason") ?? ""));
    if (!reason.success) return { errors: { reason: [translateError((await getT()).t, reason.error.issues[0].message)] } };

    const t = await prisma.transaction.findFirst({ where: { id: transactionId, familyId } });
    const actor = { userId: user.id, role: membership.role, status: membership.status };
    if (!t || !canRequestDeletion(t, actor)) return { message: (await getT()).t.errors.delCannotRequest };

    const parents = await getActiveParentIds(familyId);
    if (!someoneCanReview(t, user.id, parents)) {
      return {
        message:
          (await getT()).t.errors.delNoReviewer,
      };
    }

    await prisma.$transaction(async (tx) => {
      const req = await tx.transactionDeletionRequest.create({
        data: { transactionId: t.id, requestedById: user.id, reason: reason.data || null },
      });
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "DELETION_REQUESTED",
        entityType: "TransactionDeletionRequest",
        entityId: req.id,
        details: { transactionId: t.id, reason: reason.data || null },
      });
    });
    return { success: "ok" };
  });

  if (result?.success) {
    revalidatePath("/panel", "layout");
    redirect("/panel/solicitudes?ok=enviada");
  }
  return result;
}

// ───────────── Aprobar / rechazar ─────────────

export async function reviewDeletion(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, membership, familyId } = await requireActiveMember();
    const requestId = String(formData.get("requestId") ?? "");
    const approve = formData.get("decision") === "approve";
    const actor = { userId: user.id, role: membership.role, status: membership.status };

    await prisma.$transaction(
      async (tx) => {
        const req = await tx.transactionDeletionRequest.findFirst({
          where: { id: requestId, status: "PENDING", transaction: { familyId } },
          include: { transaction: true },
        });
        if (!req) throw new AccessError("reqNotPending");

        const parents = (
          await tx.familyMember.findMany({ where: { familyId, role: "PARENT", status: "ACTIVE" }, select: { userId: true } })
        ).map((p) => p.userId);
        if (!canReviewDeletion(req, req.transaction, actor, parents)) {
          throw new AccessError(
            req.requestedById === user.id
              ? "cantApproveOwn"
              : "cantReview",
          );
        }

        // La decisión y la eliminación lógica ocurren juntas (atómicamente).
        const { count } = await tx.transactionDeletionRequest.updateMany({
          where: { id: req.id, status: "PENDING" },
          data: { status: approve ? "APPROVED" : "REJECTED", reviewedById: user.id, reviewedAt: new Date() },
        });
        if (count !== 1) throw new AccessError("reqDecided");

        if (approve) {
          await tx.transaction.updateMany({
            where: { id: req.transactionId, deletedAt: null },
            data: { deletedAt: new Date() },
          });
        }
        await audit(tx, {
          familyId,
          actorId: user.id,
          action: approve ? "DELETION_APPROVED" : "DELETION_REJECTED",
          entityType: "TransactionDeletionRequest",
          entityId: req.id,
          details: { transactionId: req.transactionId, requestedById: req.requestedById },
        });
        if (approve) {
          await audit(tx, {
            familyId,
            actorId: user.id,
            action: "TRANSACTION_DELETED",
            entityType: "Transaction",
            entityId: req.transactionId,
            details: { deletionRequestId: req.id },
          });
        }
      },
      { isolationLevel: "Serializable" },
    );

    revalidatePath("/panel", "layout");
    const { t } = await getT();
    return { success: approve ? t.requests.okDeleted : t.requests.okRejected };
  });
}

// ───────────── Cancelar (quien la pidió) ─────────────

export async function cancelDeletion(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId } = await requireActiveMember();
    const requestId = String(formData.get("requestId") ?? "");

    await prisma.$transaction(async (tx) => {
      const { count } = await tx.transactionDeletionRequest.updateMany({
        where: { id: requestId, requestedById: user.id, status: "PENDING", transaction: { familyId } },
        data: { status: "CANCELLED", reviewedAt: new Date() },
      });
      if (count !== 1) throw new AccessError("reqNotPending");
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "DELETION_CANCELLED",
        entityType: "TransactionDeletionRequest",
        entityId: requestId,
      });
    });

    revalidatePath("/panel", "layout");
    return { success: (await getT()).t.requests.okCancelled };
  });
}
