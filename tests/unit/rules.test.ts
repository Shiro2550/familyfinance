import { describe, expect, it } from "vitest";
import { canRequestDeletion, canReviewDeletion, someoneCanReview } from "@/services/deletions";
import { canAuthorize, canRevoke, isExpired } from "@/services/permissions";
import { canEditTransaction, visibleTransactionsWhere } from "@/services/transactions";

const parent = (userId: string) => ({ userId, role: "PARENT" as const, status: "ACTIVE" as const });
const member = (userId: string) => ({ userId, role: "MEMBER" as const, status: "ACTIVE" as const });

describe("permisos de consulta", () => {
  it("autoriza el propietario o un padre activo", () => {
    expect(canAuthorize(member("ana"), "ana", "luis")).toBe(true); // propietario
    expect(canAuthorize(parent("papa"), "ana", "luis")).toBe(true); // padre
  });

  it("un miembro no puede autorizar sobre movimientos ajenos", () => {
    expect(canAuthorize(member("hijo"), "ana", "luis")).toBe(false);
  });

  it("nadie se autoriza a sí mismo, ni siendo padre", () => {
    expect(canAuthorize(parent("papa"), "ana", "papa")).toBe(false);
  });

  it("un integrante inactivo no autoriza nada", () => {
    expect(canAuthorize({ ...parent("papa"), status: "INACTIVE" }, "ana", "luis")).toBe(false);
  });

  it("revocan el propietario, un padre o el beneficiario", () => {
    expect(canRevoke(member("ana"), "ana", "luis")).toBe(true);
    expect(canRevoke(member("luis"), "ana", "luis")).toBe(true);
    expect(canRevoke(parent("papa"), "ana", "luis")).toBe(true);
    expect(canRevoke(member("otro"), "ana", "luis")).toBe(false);
  });

  it("detecta permisos caducados", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    expect(isExpired({ expiresAt: null }, now)).toBe(false);
    expect(isExpired({ expiresAt: new Date("2026-12-09T11:59:00Z") }, now)).toBe(true);
    expect(isExpired({ expiresAt: new Date("2026-12-10T00:00:00Z") }, now)).toBe(false);
  });
});

describe("visibilidad y edición de movimientos", () => {
  it("el filtro siempre limita a la familia y excluye eliminados", () => {
    const w = visibleTransactionsWhere("fam1", "ana");
    expect(w.familyId).toBe("fam1");
    expect(w.deletedAt).toBeNull();
  });

  it("individual: solo edita el propietario; compartido: solo quien lo creó", () => {
    expect(canEditTransaction({ scope: "INDIVIDUAL", ownerUserId: "ana", createdById: "ana" }, "ana")).toBe(true);
    expect(canEditTransaction({ scope: "INDIVIDUAL", ownerUserId: "ana", createdById: "ana" }, "papa")).toBe(false);
    expect(canEditTransaction({ scope: "SHARED", ownerUserId: null, createdById: "ana" }, "luis")).toBe(false);
  });
});

describe("eliminación con aprobación", () => {
  const priv = { scope: "INDIVIDUAL" as const, ownerUserId: "ana", createdById: "ana", deletedAt: null };
  const shared = { scope: "SHARED" as const, ownerUserId: null, createdById: "ana", deletedAt: null };

  it("puede solicitarla quien puede editar, o un padre si es compartido", () => {
    expect(canRequestDeletion(priv, member("ana"))).toBe(true);
    expect(canRequestDeletion(priv, parent("papa"))).toBe(false); // privado ajeno
    expect(canRequestDeletion(shared, parent("papa"))).toBe(true);
    expect(canRequestDeletion(shared, member("luis"))).toBe(false);
    expect(canRequestDeletion({ ...priv, deletedAt: new Date() }, member("ana"))).toBe(false);
  });

  it("rechaza la autoaprobación, incluso de un padre", () => {
    expect(canReviewDeletion({ requestedById: "papa" }, shared, parent("papa"), ["papa", "mama"])).toBe(false);
    expect(canReviewDeletion({ requestedById: "papa" }, shared, parent("mama"), ["papa", "mama"])).toBe(true);
  });

  it("un miembro no revisa solicitudes normalmente", () => {
    expect(canReviewDeletion({ requestedById: "luis" }, priv, member("ana"), ["papa"])).toBe(false);
  });

  it("excepción del padre único: si él la pide, decide el propietario", () => {
    const txDeAna = { ...shared, createdById: "ana" };
    expect(canReviewDeletion({ requestedById: "papa" }, txDeAna, member("ana"), ["papa"])).toBe(true);
    expect(canReviewDeletion({ requestedById: "papa" }, txDeAna, member("luis"), ["papa"])).toBe(false);
  });

  it("avisa cuando nadie podría aprobarla", () => {
    const txDelPapa = { ...shared, createdById: "papa" };
    expect(someoneCanReview(txDelPapa, "papa", ["papa"])).toBe(false);
    expect(someoneCanReview(shared, "papa", ["papa"])).toBe(true); // decide Ana
    expect(someoneCanReview(txDelPapa, "papa", ["papa", "mama"])).toBe(true);
  });
});
