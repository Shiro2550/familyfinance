"use server";

import { randomInt } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_CATEGORIES, DEFAULT_PAYMENT_METHODS } from "@/lib/default-catalog";
import { audit } from "@/lib/audit";
import { AccessError, getCurrentUser, requireParent } from "@/lib/dal";
import { sendInvitationEmail } from "@/lib/email";
import { translateError, translateFieldErrors } from "@/i18n";
import { getT } from "@/i18n/server";
import {
  INVITE_ALPHABET,
  INVITE_CODE_LENGTH,
  createFamilySchema,
  inviteSchema,
  joinFamilySchema,
  type FormState,
} from "@/lib/validations/family";

const INVITE_DAYS = 7;



/** Convierte errores de permisos en un mensaje para el formulario. */
async function guarded(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    return await fn();
  } catch (e) {
    const { t } = await getT();
    if (e instanceof AccessError) return { message: translateError(t, e.message) };
    // Conflicto entre dos cambios simultáneos (transacción serializable).
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      return { message: t.errors.concurrent };
    }
    throw e;
  }
}

function isUniqueViolation(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

function generateInviteCode() {
  let code = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) code += INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)];
  return code;
}

async function getOrigin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// ───────────── Crear familia ─────────────

export async function createFamily(_s: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const { t } = await getT();
  if (user.membership) return { message: t.errors.alreadyInFamily };

  const parsed = createFamilySchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) {
    return {
      errors: translateFieldErrors(t, z.flattenError(parsed.error).fieldErrors),
      values: { name: String(formData.get("name") ?? "") },
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const family = await tx.family.create({ data: { name: parsed.data.name } });
      await tx.familyMember.create({
        data: { familyId: family.id, userId: user.id, role: "PARENT", status: "ACTIVE" },
      });
      // Categorías iniciales (grupo → categorías) y métodos de pago.
      for (const type of ["INCOME", "EXPENSE"] as const) {
        // Se guarda la clave (para traducirla al mostrarla) y el nombre en el idioma de quien la crea.
        for (const [group, children] of DEFAULT_CATEGORIES[type]) {
          const g = await tx.category.create({
            data: { familyId: family.id, name: t.defaults.cat[group], systemKey: group, type },
          });
          if (children.length) {
            await tx.category.createMany({
              data: children.map((key) => ({
                familyId: family.id,
                name: t.defaults.cat[key],
                systemKey: key,
                type,
                parentId: g.id,
              })),
            });
          }
        }
      }
      await tx.paymentMethod.createMany({
        data: DEFAULT_PAYMENT_METHODS.map((key) => ({ familyId: family.id, name: t.defaults.pm[key], systemKey: key })),
      });
      await audit(tx, {
        familyId: family.id,
        actorId: user.id,
        action: "FAMILY_CREATED",
        entityType: "Family",
        entityId: family.id,
        details: { name: family.name },
      });
    });
  } catch (e) {
    // userId es único en FamilyMember: evita crear dos familias a la vez.
    if (isUniqueViolation(e)) return { message: t.errors.alreadyInFamily };
    throw e;
  }

  revalidatePath("/panel", "layout");
  return { success: t.family.created };
}

// ───────────── Unirse con código ─────────────

export async function joinFamily(_s: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  const { t } = await getT();
  const rawCode = String(formData.get("code") ?? "");
  if (user.membership) return { message: t.errors.alreadyInFamily, values: { code: rawCode } };

  const parsed = joinFamilySchema.safeParse({ code: rawCode });
  if (!parsed.success) {
    return { errors: translateFieldErrors(t, z.flattenError(parsed.error).fieldErrors), values: { code: rawCode } };
  }

  const invitation = await prisma.invitation.findUnique({
    where: { code: parsed.data.code },
    select: { id: true, familyId: true, email: true, role: true, status: true, expiresAt: true },
  });

  const invalid = { message: t.errors.codeInvalid, values: { code: rawCode } };
  if (!invitation || invitation.status !== "PENDING") return invalid;

  if (invitation.expiresAt < new Date()) {
    await prisma.invitation.updateMany({
      where: { id: invitation.id, status: "PENDING" },
      data: { status: "EXPIRED" },
    });
    return { message: t.errors.inviteExpired, values: { code: rawCode } };
  }

  // La invitación es personal: solo la puede usar la cuenta con ese correo.
  if (invitation.email !== user.email) {
    return {
      message: t.errors.inviteOtherEmail,
      values: { code: rawCode },
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Marca la invitación como usada solo si sigue pendiente (evita doble uso).
      const { count } = await tx.invitation.updateMany({
        where: { id: invitation.id, status: "PENDING" },
        data: { status: "ACCEPTED", acceptedAt: new Date() },
      });
      if (count !== 1) throw new AccessError("codeInvalid");

      const member = await tx.familyMember.create({
        data: { familyId: invitation.familyId, userId: user.id, role: invitation.role, status: "ACTIVE" },
      });
      await audit(tx, {
        familyId: invitation.familyId,
        actorId: user.id,
        action: "MEMBER_JOINED",
        entityType: "FamilyMember",
        entityId: member.id,
        details: { invitationId: invitation.id, role: invitation.role },
      });
    });
  } catch (e) {
    if (e instanceof AccessError) return { message: translateError(t, e.message), values: { code: rawCode } };
    if (isUniqueViolation(e)) return { message: t.errors.alreadyInFamily };
    throw e;
  }

  revalidatePath("/panel", "layout");
  return { success: t.family.joined };
}

// ───────────── Invitar ─────────────

export async function inviteMember(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId, membership } = await requireParent();
    const { t, locale } = await getT();

    const values = { email: String(formData.get("email") ?? ""), role: String(formData.get("role") ?? "MEMBER") };
    const parsed = inviteSchema.safeParse(values);
    if (!parsed.success) return { errors: translateFieldErrors(t, z.flattenError(parsed.error).fieldErrors), values };
    const { email, role } = parsed.data;

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { membership: { select: { familyId: true } } },
    });
    if (existingUser?.membership?.familyId === familyId) {
      return { errors: { email: [t.errors.alreadyMember] }, values };
    }
    if (existingUser?.membership) {
      return { errors: { email: [t.errors.otherFamily] }, values };
    }

    const pending = await prisma.invitation.findFirst({
      where: { familyId, email, status: "PENDING", expiresAt: { gt: new Date() } },
      select: { id: true },
    });
    if (pending) {
      return { errors: { email: [t.errors.invitePending] }, values };
    }

    const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);
    let invitation: { id: string; code: string } | null = null;
    for (let attempt = 0; attempt < 5 && !invitation; attempt++) {
      try {
        invitation = await prisma.$transaction(async (tx) => {
          const inv = await tx.invitation.create({
            data: { familyId, email, role, code: generateInviteCode(), invitedById: user.id, expiresAt },
            select: { id: true, code: true },
          });
          await audit(tx, {
            familyId,
            actorId: user.id,
            action: "INVITATION_CREATED",
            entityType: "Invitation",
            entityId: inv.id,
            details: { email, role },
          });
          return inv;
        });
      } catch (e) {
        if (!isUniqueViolation(e)) throw e; // colisión de código: reintentar
      }
    }
    if (!invitation) return { message: t.errors.codeGenFailed, values };

    const link = `${await getOrigin()}/unirse?codigo=${invitation.code}`;
    const mail = await sendInvitationEmail({
      to: email,
      familyName: membership.family.name,
      inviterName: user.name,
      code: invitation.code,
      link,
      locale,
    });

    revalidatePath("/panel/familia");
    return {
      success: mail.sent ? t.family.inviteSent(email) : t.family.inviteCreated(email),
      message: mail.error,
      invite: { code: invitation.code, email, emailSent: mail.sent, link },
    };
  });
}

export async function revokeInvitation(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId } = await requireParent();
    const id = String(formData.get("invitationId") ?? "");

    const { count } = await prisma.$transaction(async (tx) => {
      const res = await tx.invitation.updateMany({
        where: { id, familyId, status: "PENDING" },
        data: { status: "REVOKED" },
      });
      if (res.count === 1) {
        await audit(tx, { familyId, actorId: user.id, action: "INVITATION_REVOKED", entityType: "Invitation", entityId: id });
      }
      return res;
    });
    const { t } = await getT();
    if (count !== 1) return { message: t.errors.inviteNotPending };

    revalidatePath("/panel/familia");
    return { success: t.family.revoked };
  });
}

// ───────────── Gestión de integrantes ─────────────

const roleSchema = z.object({ memberId: z.string().min(1), role: z.enum(["PARENT", "MEMBER"]) });
const statusSchema = z.object({ memberId: z.string().min(1), status: z.enum(["ACTIVE", "INACTIVE"]) });

/** Cuenta padres activos dentro de la transacción. */
function countActiveParents(tx: Prisma.TransactionClient, familyId: string) {
  return tx.familyMember.count({ where: { familyId, role: "PARENT", status: "ACTIVE" } });
}

export async function changeMemberRole(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId } = await requireParent();
    const parsed = roleSchema.safeParse({ memberId: formData.get("memberId"), role: formData.get("role") });
    if (!parsed.success) return { message: (await getT()).t.errors.invalidData };
    const { memberId, role } = parsed.data;

    await prisma.$transaction(
      async (tx) => {
        const target = await tx.familyMember.findFirst({ where: { id: memberId, familyId } });
        if (!target) throw new AccessError("memberNotFound");
        if (target.role === role) return;

        if (target.role === "PARENT" && target.status === "ACTIVE" && (await countActiveParents(tx, familyId)) <= 1) {
          throw new AccessError("lastParent");
        }

        await tx.familyMember.update({ where: { id: memberId }, data: { role } });
        await audit(tx, {
          familyId,
          actorId: user.id,
          action: "MEMBER_ROLE_CHANGED",
          entityType: "FamilyMember",
          entityId: memberId,
          details: { from: target.role, to: role },
        });
      },
      { isolationLevel: "Serializable" },
    );

    revalidatePath("/panel", "layout");
    return { success: (await getT()).t.family.roleUpdated };
  });
}

export async function setMemberStatus(_s: FormState, formData: FormData): Promise<FormState> {
  return guarded(async () => {
    const { user, familyId, membership } = await requireParent();
    const parsed = statusSchema.safeParse({ memberId: formData.get("memberId"), status: formData.get("status") });
    if (!parsed.success) return { message: (await getT()).t.errors.invalidData };
    const { memberId, status } = parsed.data;

    if (memberId === membership.id && status === "INACTIVE") {
      return { message: (await getT()).t.errors.cantDeactivateSelf };
    }

    await prisma.$transaction(
      async (tx) => {
        const target = await tx.familyMember.findFirst({ where: { id: memberId, familyId } });
        if (!target) throw new AccessError("memberNotFound");
        if (target.status === status) return;

        if (
          status === "INACTIVE" &&
          target.role === "PARENT" &&
          target.status === "ACTIVE" &&
          (await countActiveParents(tx, familyId)) <= 1
        ) {
          throw new AccessError("lastParent");
        }

        await tx.familyMember.update({ where: { id: memberId }, data: { status } });
        await audit(tx, {
          familyId,
          actorId: user.id,
          action: status === "ACTIVE" ? "MEMBER_REACTIVATED" : "MEMBER_DEACTIVATED",
          entityType: "FamilyMember",
          entityId: memberId,
        });
      },
      { isolationLevel: "Serializable" },
    );

    revalidatePath("/panel", "layout");
    const { t } = await getT();
    return { success: status === "ACTIVE" ? t.family.memberReactivated : t.family.memberDeactivated };
  });
}
