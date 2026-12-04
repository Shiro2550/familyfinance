# FamilyFinance

Aplicación web de contabilidad familiar (proyecto final de Tópicos Especiales 2).
Documento de diseño: `../FamilyFinance_documentacion_completa.md`.

Todo el stack es gratuito: Next.js 16, React 19, TypeScript, Tailwind CSS 4,
Prisma 7, PostgreSQL 17 (Docker), Zod, jose y bcryptjs.

## Requisitos

- Node.js 22 o superior
- Docker Desktop (abierto)

## Cómo arrancarlo

```powershell
cd familyfinance
npm install
copy .env.example .env   # luego rellena SESSION_SECRET
npm run db:up            # levanta PostgreSQL en Docker (puerto 5433)
npm run db:migrate       # crea las tablas
npm run dev              # http://localhost:3000
```

Para ver la base de datos en el navegador: `npm run db:studio`.

## Cuenta de prueba (solo desarrollo local)

- Correo: `ana@prueba.test`
- Contraseña: `Prueba1234`

## Estructura

```text
prisma/
  schema.prisma          Modelo de datos (fuente de verdad)
  migrations/            Migraciones SQL (incluye restricciones CHECK)
src/
  proxy.ts               Redirecciones según haya sesión (antes "middleware")
  app/
    (auth)/login         Inicio de sesión
    (auth)/registro      Registro
    panel/               Panel principal (protegido)
    actions/auth.ts      Server Actions: registro, login, logout
  components/            Componentes de interfaz
  lib/
    prisma.ts            Cliente de base de datos
    session.ts           Sesión cifrada en cookie HttpOnly (JWT HS256)
    dal.ts               Capa de acceso: obtiene el usuario actual en el servidor
    validations/         Esquemas Zod
```

## Progreso

- [x] Fase 1 — Fundamentos: proyecto, base de datos, esquema completo, registro e inicio de sesión
- [ ] Fase 2 — Familias, integrantes e invitaciones (correo con Gmail + código)
- [ ] Fase 3 — Movimientos, categorías y distribución
- [ ] Fase 4 — Consolidación y calendario
- [ ] Fase 5 — Permisos y aprobaciones de eliminación
- [ ] Fase 6 — Reportes, gráficas y pruebas
- [ ] Fase 7 — Publicación gratuita en Vercel + Neon
