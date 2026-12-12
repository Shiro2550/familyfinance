-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "systemKey" TEXT;

-- AlterTable
ALTER TABLE "PaymentMethod" ADD COLUMN     "systemKey" TEXT;

-- Marca las categorías y métodos iniciales que ya existían (nombre en es/en/zh,
-- en su sitio original y de la familia). Los renombrados se quedan sin clave.
UPDATE "Category" SET "systemKey" = 'salary' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'INCOME' AND "name" IN ('Salario', 'Salary', '工资');
UPDATE "Category" SET "systemKey" = 'business' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'INCOME' AND "name" IN ('Negocio', 'Business', '生意');
UPDATE "Category" SET "systemKey" = 'gifts' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'INCOME' AND "name" IN ('Regalos', 'Gifts', '礼金');
UPDATE "Category" SET "systemKey" = 'otherIncome' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'INCOME' AND "name" IN ('Otros ingresos', 'Other income', '其他收入');
UPDATE "Category" SET "systemKey" = 'home' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'EXPENSE' AND "name" IN ('Casa', 'Home', '住房');
UPDATE "Category" c SET "systemKey" = 'rent' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'home' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Alquiler o hipoteca', 'Rent or mortgage', '房租或房贷');
UPDATE "Category" c SET "systemKey" = 'insurance' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'home' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Seguro', 'Insurance', '保险');
UPDATE "Category" c SET "systemKey" = 'memberships' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'home' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Membresías', 'Memberships', '会员费');
UPDATE "Category" c SET "systemKey" = 'maintenance' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'home' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Mantenimiento', 'Maintenance', '维修保养');
UPDATE "Category" SET "systemKey" = 'utilities' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'EXPENSE' AND "name" IN ('Servicios', 'Utilities', '水电网');
UPDATE "Category" c SET "systemKey" = 'water' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'utilities' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Agua', 'Water', '水费');
UPDATE "Category" c SET "systemKey" = 'electricity' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'utilities' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Luz', 'Electricity', '电费');
UPDATE "Category" c SET "systemKey" = 'internetPhone' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'utilities' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Internet y teléfono', 'Internet and phone', '网络和电话');
UPDATE "Category" SET "systemKey" = 'groceries' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'EXPENSE' AND "name" IN ('Supermercado', 'Groceries', '超市购物');
UPDATE "Category" SET "systemKey" = 'transport' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'EXPENSE' AND "name" IN ('Transporte', 'Transportation', '交通');
UPDATE "Category" c SET "systemKey" = 'fuel' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'transport' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Combustible', 'Fuel', '燃油');
UPDATE "Category" c SET "systemKey" = 'fares' FROM "Category" g WHERE c."parentId" = g."id" AND g."systemKey" = 'transport' AND c."ownerUserId" IS NULL AND c."type" = 'EXPENSE' AND c."name" IN ('Pasajes', 'Fares', '车费');
UPDATE "Category" SET "systemKey" = 'health' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'EXPENSE' AND "name" IN ('Salud', 'Health', '医疗');
UPDATE "Category" SET "systemKey" = 'education' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'EXPENSE' AND "name" IN ('Educación', 'Education', '教育');
UPDATE "Category" SET "systemKey" = 'entertainment' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'EXPENSE' AND "name" IN ('Entretenimiento', 'Entertainment', '娱乐');
UPDATE "Category" SET "systemKey" = 'otherExpenses' WHERE "ownerUserId" IS NULL AND "parentId" IS NULL AND "type" = 'EXPENSE' AND "name" IN ('Otros gastos', 'Other expenses', '其他支出');
UPDATE "PaymentMethod" SET "systemKey" = 'cash' WHERE "ownerUserId" IS NULL AND "name" IN ('Efectivo', 'Cash', '现金');
UPDATE "PaymentMethod" SET "systemKey" = 'yappy' WHERE "ownerUserId" IS NULL AND "name" IN ('Yappy');
UPDATE "PaymentMethod" SET "systemKey" = 'debitCard' WHERE "ownerUserId" IS NULL AND "name" IN ('Tarjeta de débito', 'Debit card', '借记卡');
UPDATE "PaymentMethod" SET "systemKey" = 'creditCard' WHERE "ownerUserId" IS NULL AND "name" IN ('Tarjeta de crédito', 'Credit card', '信用卡');
UPDATE "PaymentMethod" SET "systemKey" = 'bankTransfer' WHERE "ownerUserId" IS NULL AND "name" IN ('Transferencia bancaria', 'Bank transfer', '银行转账');
UPDATE "PaymentMethod" SET "systemKey" = 'check' WHERE "ownerUserId" IS NULL AND "name" IN ('Cheque', 'Check', '支票');
