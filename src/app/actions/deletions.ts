"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { AccessError, requireActiveMember } from "@/lib/dal";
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
    if (e instanceof AccessError) return { message: e.message };
    // Índice único parcial: ya existe una solicitud pendiente para ese movimiento.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { message: "Ya hay una solicitud de eliminación pendiente para este movimiento." };
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      return { message: "Alguien hizo un cambio al mismo tiempo. Inténtalo de nuevo." };
    }
    throw e;
  }
}

const reasonSchema = z.string().trim().max(300, "Máximo 300 caracteres.");

// ───────────── Solicitar ─────────────

export async function requestDeletion(_s: FormState, formData: FormData): Promise<FormState> {
  const result = await guarded(async () => {
    const { user, membership, familyId } = await requireActiveMember();
    const transactionId = String(formData.get("transactionId") ?? "");
    const reason = reasonSchema.safeParse(String(formData.get("reason") ?? ""));
    if (!reason.success) return { errors: { reason: [reason.error.issues[0].message] } };

    const t = await prisma.transaction.findFirst({ where: { id: transactionId, familyId } });
    const actor = { userId: user.id, role: membership.role, status: membership.status };
    if (!t || !canRequestDeletion(t, actor)) return { message: "No puedes solicitar la eliminación de este movimiento." };

    const parents = await getActiveParentIds(familyId);
    if (!someoneCanReview(t, user.id, parents)) {
      return {
        message:
          "No hay nadie que pueda aprobarla: eres el único padre/madre activo y el movimiento es tuyo. " +
          "Nombra a otro padre/madre en Mi familia para poder eliminarlo.",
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
        if (!req) throw new AccessError("La solicitud ya no está pendiente.");

        const parents = (
          await tx.familyMember.findMany({ where: { familyId, role: "PARENT", status: "ACTIVE" }, select: { userId: true } })
        ).map((p) => p.userId);
        if (!canReviewDeletion(req, req.transaction, actor, parents)) {
          throw new AccessError(
            req.requestedById === user.id
              ? "No puedes aprobar tu propia solicitud."
              : "No puedes revisar esta solicitud.",
          );
        }

        // La decisión y la eliminación lógica ocurren juntas (atómicamente).
        const { count } = await tx.transactionDeletionRequest.updateMany({
          where: { id: req.id, status: "PENDING" },
          data: { status: approve ? "APPROVED" : "REJECTED", reviewedById: user.id, reviewedAt: new Date() },
        });
        if (count !== 1) throw new AccessError("La solicitud ya fue decidida.");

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
    return { success: approve ? "Movimiento eliminado." : "Solicitud rechazada." };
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
      if (count !== 1) throw new AccessError("La solicitud ya no está pendiente.");
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: "DELETION_CANCELLED",
        entityType: "TransactionDeletionRequest",
        entityId: requestId,
      });
    });

    revalidatePath("/panel", "layout");
    return { success: "Solicitud cancelada." };
  });
}
