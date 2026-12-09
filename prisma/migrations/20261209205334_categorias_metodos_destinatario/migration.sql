-- DropIndex
DROP INDEX "Category_familyId_name_type_key";

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "ownerUserId" TEXT,
ADD COLUMN     "parentId" TEXT;

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "counterparty" VARCHAR(100),
ADD COLUMN     "paymentMethodId" TEXT;

-- CreateTable
CREATE TABLE "PaymentMethod" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "ownerUserId" TEXT,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentMethod_familyId_ownerUserId_idx" ON "PaymentMethod"("familyId", "ownerUserId");

-- CreateIndex
CREATE INDEX "Category_familyId_ownerUserId_idx" ON "Category"("familyId", "ownerUserId");

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentMethod" ADD CONSTRAINT "PaymentMethod_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_paymentMethodId_fkey" FOREIGN KEY ("paymentMethodId") REFERENCES "PaymentMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ───────────── Reglas añadidas a mano ─────────────

-- Nombres únicos (sin distinguir mayúsculas) dentro del mismo grupo:
-- uno para las categorías de la familia y otro para las personales.
CREATE UNIQUE INDEX "Category_family_name_key"
  ON "Category" ("familyId", COALESCE("parentId", ''), lower("name"), "type")
  WHERE "ownerUserId" IS NULL;
CREATE UNIQUE INDEX "Category_personal_name_key"
  ON "Category" ("ownerUserId", COALESCE("parentId", ''), lower("name"), "type")
  WHERE "ownerUserId" IS NOT NULL;

-- Una categoría no puede ser su propio grupo.
ALTER TABLE "Category" ADD CONSTRAINT "Category_parent_not_self" CHECK ("parentId" IS NULL OR "parentId" <> "id");

CREATE UNIQUE INDEX "PaymentMethod_family_name_key"
  ON "PaymentMethod" ("familyId", lower("name")) WHERE "ownerUserId" IS NULL;
CREATE UNIQUE INDEX "PaymentMethod_personal_name_key"
  ON "PaymentMethod" ("ownerUserId", lower("name")) WHERE "ownerUserId" IS NOT NULL;

-- Métodos de pago por defecto para las familias que ya existen.
INSERT INTO "PaymentMethod" ("id", "familyId", "name")
SELECT 'pm_' || md5(f."id" || m.name), f."id", m.name
FROM "Family" f
CROSS JOIN (VALUES ('Efectivo'), ('Yappy'), ('Tarjeta de débito'), ('Tarjeta de crédito'), ('Transferencia bancaria'), ('Cheque')) AS m(name);
