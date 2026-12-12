-- Familias creadas antes del 2026-12-09 tienen las categorías iniciales antiguas,
-- sin subcategorías: "Vivienda" y "Servicios (luz, agua, internet)". Se marcan como
-- "home" y "utilities" para que también se traduzcan, salvo que esa familia ya
-- tenga una categoría con esa clave (así nunca salen dos "Casa").
UPDATE "Category" c SET "systemKey" = 'home'
WHERE c."ownerUserId" IS NULL AND c."parentId" IS NULL AND c."type" = 'EXPENSE' AND c."systemKey" IS NULL
  AND c."name" = 'Vivienda'
  AND NOT EXISTS (SELECT 1 FROM "Category" o WHERE o."familyId" = c."familyId" AND o."systemKey" = 'home');

UPDATE "Category" c SET "systemKey" = 'utilities'
WHERE c."ownerUserId" IS NULL AND c."parentId" IS NULL AND c."type" = 'EXPENSE' AND c."systemKey" IS NULL
  AND c."name" = 'Servicios (luz, agua, internet)'
  AND NOT EXISTS (SELECT 1 FROM "Category" o WHERE o."familyId" = c."familyId" AND o."systemKey" = 'utilities');
