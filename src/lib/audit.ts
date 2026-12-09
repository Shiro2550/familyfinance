import "server-only";
import type { Prisma } from "@/generated/prisma/client";

type Db = Pick<Prisma.TransactionClient, "auditLog">;

/** Registra una acción importante. Acepta el cliente de una transacción. */
export function audit(
  db: Db,
  entry: {
    familyId?: string | null;
    actorId: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    details?: Prisma.InputJsonValue;
  },
) {
  return db.auditLog.create({ data: entry });
}
