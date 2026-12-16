# Architecture

Arquitectura de alto nivel: la **original** (propuesta en la especificación del 4/12/2026) y la **final** (la que está publicada). Los diagramas usan Mermaid; GitHub los dibuja solo.

## 1. Original (plan)

Monolito modular con Next.js. El hosting no estaba definido.

```mermaid
flowchart TB
    U["👤 Usuario<br/>navegador web"]
    subgraph APP["Aplicación Next.js (monolito modular)"]
        FE["Frontend<br/>Next.js + React · TypeScript<br/>Tailwind CSS · shadcn/ui"]
        BE["Backend<br/>API Routes / Server Actions<br/>Auth.js · Zod"]
    end
    ORM["Prisma (ORM)"]
    DB[("PostgreSQL")]
    T["Herramientas: Postman · Figma · draw.io · Git + GitHub"]
    U --> FE --> BE --> ORM --> DB
    T -.-> APP
```

## 2. Final (publicada)

```mermaid
flowchart TB
    U["👤 Usuario<br/>navegador o celular (PWA)"]
    subgraph VERCEL["▲ Vercel (Hobby, gratis) · serverless"]
        PX["proxy.ts<br/>redirige si no hay sesión"]
        FE["Páginas (App Router)<br/>Next.js 16 + React 19 · TypeScript<br/>Tailwind CSS · componentes propios<br/>FullCalendar · Recharts · i18n es/en/zh"]
        SA["Server Actions + /api/pending<br/>Zod · sesión propia (bcryptjs + jose)"]
        SV["services/ · lib/<br/>reglas: permisos, reparto,<br/>consolidación, reportes, auditoría"]
        ORM["Prisma 7 + adapter-pg"]
    end
    DB[("🐘 PostgreSQL en Neon<br/>(gratis, TLS)")]
    MAIL["✉️ Gmail SMTP<br/>(nodemailer, invitaciones)"]
    GH["🐙 GitHub<br/>Shiro2550/familyfinance"]
    DEV["💻 Desarrollo local<br/>Docker: PostgreSQL 17 · Vitest (71 pruebas)"]

    U -- HTTPS --> PX --> FE --> SA --> SV --> ORM --> DB
    SA -.-> MAIL
    DEV -- git push --> GH -- "deploy automático:<br/>prisma generate · migrate deploy · next build" --> VERCEL
```

### Capas (igual que en el plan)

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Presentación | `src/app`, `src/components` | Páginas, formularios, calendario y gráficos. |
| Aplicación | `src/app/actions`, `src/app/api` | Casos de uso: sesión → validación → permisos → escritura. |
| Dominio | `src/services`, `src/lib` | Reglas de negocio: dinero en centavos, reparto, permisos, consolidación. |
| Persistencia | `prisma/`, `src/lib/prisma.ts` | Esquema de 12 tablas y migraciones. |
| Integraciones | `src/lib/email.ts`, `scripts/db-backup.mjs`, `vercel.json` | Correo, respaldos y publicación. |

## 3. Qué cambió y por qué

| Plan | Final | Por qué |
|---|---|---|
| Auth.js | Sesión propia: bcryptjs (costo 12) + jose (JWT HS256 en cookie HttpOnly) | Solo se necesitaba correo y contraseña; menos dependencias; control total de roles y del límite de intentos. El plan ya decía «Auth.js o solución validada». |
| shadcn/ui | Componentes propios con Tailwind (`src/components/ui.tsx`) | Se necesitaban pocos componentes; más simple. |
| Postman | 71 pruebas automáticas con Vitest | La app usa Server Actions, no una API REST grande; las pruebas cubren las reglas. |
| Figma / draw.io | Diseño directo en código; diagramas en Mermaid (este archivo) | Más rápido para un equipo de una persona; los diagramas viven junto al código. |
| Hosting sin definir | Vercel + Neon | Gratis, integración directa con Next.js y PostgreSQL serverless. |
| — | Docker local, nodemailer, PWA, 3 idiomas | Desarrollo y pruebas sin tocar producción; invitaciones por correo; uso desde el celular. |

## 4. Flujo de un gasto compartido

```mermaid
sequenceDiagram
    actor H as Hijo
    participant P as proxy.ts
    participant A as createTransaction
    participant Z as Zod
    participant S as services/
    participant DB as PostgreSQL (Neon)
    H->>P: abre /panel/movimientos/nuevo
    P-->>H: formulario (hay sesión)
    H->>A: Supermercado $80, Compartido, Padre $50 / Hijo $30
    A->>A: sesión + familia (dal.ts)
    A->>Z: validar importe, fecha, categoría, reparto
    A->>S: ¿categoría de la familia? ¿reparto = total?
    A->>DB: Transaction + 2 TransactionAllocation (una transacción)
    A->>DB: AuditLog
    A-->>H: «Movimiento guardado» → inicio: gastos $140
```
