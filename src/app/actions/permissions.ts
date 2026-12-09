"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { AccessError, requireActiveMember } from "@/lib/dal";
import type { FormState } from "@/lib/validations/family";
import { activePermissionWhere, canAuthorize, canRevoke } from "@/services/permissions";

const EXPIRY_DAYS = ["", "7", "30", "90"] as const;

const scopeFields = {
  canViewMovements: z.boolean(),
  canViewReports: z.boolean(),
  expiresIn: z.enum(EXPIRY_DAYS, "Duración no válida."),
};

const requestSchema = z.object({ ownerUserId: z.string().min(1, "Elige a un integrante."), ...scopeFields });
const grantSchema = z.object({
  ownerUserId: z.string().min(1, "Elige de quién son los movimientos."),
  granteeUserId: z.string().min(1, "Elige quién podrá verlos."),
  ...scopeFields,
});

function readScope(formData: FormData) {
  return {
    canViewMovements: formData.get("canViewMovements") === "on",
    canViewReports: formData.get("canViewReports") === "on",
    expiresIn: String(formData.get("expiresIn") ?? ""),
  };
}

function expiryDate(expiresIn: string) {
  return expiresIn ? new Date(Date.now() + Number(expiresIn) * 86_400_000) : null;
}

async function guarded(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AccessError) return { message: e.message };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      return { message: "Alguien hizo un cambio al mismo tiempo. Inténtalo de nuevo." };
    }
    throw e;
  }
}

/** Comprueba que ambos usuarios sean de la familia y que no exista ya un permiso vigente o pendiente. */
async function checkPair(tx: Prisma.TransactionClient, familyId: string, ownerUserId: string, granteeUserId: string) {
  if (ownerUserId === granteeUserId) throw new AccessError("Elige a dos personas distintas.");
  const members = await tx.familyMember.findMany({
    where: { familyId, userId: { in: [ownerUserId, granteeUserId] } },
    select: { userId: true, status: true },
  });
  const owner = members.find((m) => m.userId === ownerUserId);
  const grantee = members.find((m) => m.userId === granteeUserId);
  if (!owner || !grantee) throw new AccessError("Ambas personas deben pertenecer a la familia.");
  if (grantee.status !== "ACTIVE") throw new AccessError("Quien recibe el acceso debe estar activo en la familia.");

  const existing = await tx.accessPermission.findFirst({
    where: {
      familyId,
      ownerUserId,
      granteeUserId,
      OR: [{ status: "PENDING" }, activePermissionWhere()],
    },
    select: { status: true },
  });
  if (existing) {
    throw new AccessError(
      existing.status === "PENDING"
        ? "Ya hay una solicitud pendiente para este acceso."
        : "Ese acceso ya está concedido. Revócalo primero si quieres cambiarlo.",
    );
  }
}

function needsSomething(d: { canViewMovements: boolean; canViewReports: boolean }) {
  if (!d.canViewMovements && !d.canViewReports) throw new AccessError("Marca al menos qué se podrá consultar.");
}

// ───────────── Solicitar acceso (para mí) ─────────────

export async function requestAccess(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId } = await requireActiveMember();
    const parsed = requestSchema.safeParse({ ownerUserId: String(formData.get("ownerUserId") ?? ""), ...readScope(formData) });
    if (!parsed.success) return { message: z.flattenError(parsed.error).fieldErrors.ownerUserId?.[0] ?? "Datos no válidos." };
    const d = parsed.data;
    needsSomething(d);

    await prisma.$transaction(
      async (tx) => {
        await checkPair(tx, familyId, d.ownerUserId, user.id);
        const p = await tx.accessPermission.create({
          data: {
            familyId,
            ownerUserId: d.ownerUserId,
            granteeUserId: user.id,
            requestedById: user.id,
            canViewMovements: d.canViewMovements,
            canViewReports: d.canViewReports,
            expiresAt: expiryDate(d.expiresIn),
          },
        });
        await audit(tx, {
          familyId,
          actorId: user.id,
          action: "PERMISSION_REQUESTED",
          entityType: "AccessPermission",
          entityId: p.id,
          details: { ownerUserId: d.ownerUserId, granteeUserId: user.id },
        });
      },
      { isolationLevel: "Serializable" },
    );

    revalidatePath("/panel/privacidad");
    return { success: "Solicitud enviada. El propietario o un padre/madre debe aprobarla." };
  });
}

// ───────────── Conceder acceso directamente ─────────────

export async function grantAccess(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, membership, familyId } = await requireActiveMember();
    const parsed = grantSchema.safeParse({
      ownerUserId: String(formData.get("ownerUserId") ?? user.id),
      granteeUserId: String(formData.get("granteeUserId") ?? ""),
      ...readScope(formData),
    });
    if (!parsed.success) {
      const f = z.flattenError(parsed.error).fieldErrors;
      return { message: f.granteeUserId?.[0] ?? f.ownerUserId?.[0] ?? "Datos no válidos." };
    }
    const d = parsed.data;
    needsSomething(d);

    const actor = { userId: user.id, role: membership.role, status: membership.status };
    if (!canAuthorize(actor, d.ownerUserId, d.granteeUserId)) {
      return {
        message:
          d.granteeUserId === user.id
            ? "No puedes darte acceso a ti mismo: solicítalo y que lo apruebe otra persona."
            : "Solo el propietario o un padre/madre puede conceder este acceso.",
      };
    }

    await prisma.$transaction(
      async (tx) => {
        await checkPair(tx, familyId, d.ownerUserId, d.granteeUserId);
        const p = await tx.accessPermission.create({
          data: {
            familyId,
            ownerUserId: d.ownerUserId,
            granteeUserId: d.granteeUserId,
            requestedById: user.id,
            authorizedById: user.id,
            status: "APPROVED",
            decidedAt: new Date(),
            canViewMovements: d.canViewMovements,
            canViewReports: d.canViewReports,
            expiresAt: expiryDate(d.expiresIn),
          },
        });
        await audit(tx, {
          familyId,
          actorId: user.id,
          action: "PERMISSION_GRANTED",
          entityType: "AccessPermission",
          entityId: p.id,
          details: { ownerUserId: d.ownerUserId, granteeUserId: d.granteeUserId, expiresIn: d.expiresIn || null },
        });
      },
      { isolationLevel: "Serializable" },
    );

    revalidatePath("/panel", "layout");
    return { success: "Acceso concedido." };
  });
}

// ───────────── Aprobar / denegar una solicitud ─────────────

export async function decidePermission(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, membership, familyId } = await requireActiveMember();
    const id = String(formData.get("permissionId") ?? "");
    const approve = formData.get("decision") === "approve";

    await prisma.$transaction(async (tx) => {
      const p = await tx.accessPermission.findFirst({ where: { id, familyId, status: "PENDING" } });
      if (!p) throw new AccessError("La solicitud ya no está pendiente.");
      const actor = { userId: user.id, role: membership.role, status: membership.status };
      if (!canAuthorize(actor, p.ownerUserId, p.granteeUserId)) {
        throw new AccessError("No puedes decidir sobre esta solicitud.");
      }
      // updateMany con status PENDING: si otra persona decidió antes, no se pisa.
      const { count } = await tx.accessPermission.updateMany({
        where: { id: p.id, status: "PENDING" },
        data: { status: approve ? "APPROVED" : "DENIED", authorizedById: user.id, decidedAt: new Date() },
      });
      if (count !== 1) throw new AccessError("La solicitud ya fue decidida.");
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: approve ? "PERMISSION_APPROVED" : "PERMISSION_DENIED",
        entityType: "AccessPermission",
        entityId: p.id,
        details: { ownerUserId: p.ownerUserId, granteeUserId: p.granteeUserId },
      });
    });

    revalidatePath("/panel", "layout");
    return { success: approve ? "Acceso aprobado." : "Solicitud denegada." };
  });
}

// ───────────── Revocar (o cancelar una solicitud) ─────────────

export async function revokePermission(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, membership, familyId } = await requireActiveMember();
    const id = String(formData.get("permissionId") ?? "");

    await prisma.$transaction(async (tx) => {
      const p = await tx.accessPermission.findFirst({
        where: { id, familyId, status: { in: ["PENDING", "APPROVED"] } },
      });
      if (!p) throw new AccessError("Este acceso ya no está activo.");
      const actor = { userId: user.id, role: membership.role, status: membership.status };
      if (!canRevoke(actor, p.ownerUserId, p.granteeUserId)) throw new AccessError("No puedes revocar este acceso.");

      const { count } = await tx.accessPermission.updateMany({
        where: { id: p.id, status: p.status },
        data: { status: "REVOKED", decidedAt: new Date() },
      });
      if (count !== 1) throw new AccessError("Este acceso cambió. Recarga la página.");
      await audit(tx, {
        familyId,
        actorId: user.id,
        action: p.status === "PENDING" ? "PERMISSION_REQUEST_CANCELLED" : "PERMISSION_REVOKED",
        entityType: "AccessPermission",
        entityId: p.id,
        details: { ownerUserId: p.ownerUserId, granteeUserId: p.granteeUserId },
      });
    });

    revalidatePath("/panel", "layout");
    return { success: "Acceso revocado." };
  });
}
