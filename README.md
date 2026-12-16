# FamilyFinance

Aplicación web de contabilidad familiar (proyecto final de Tópicos Especiales 2).
Publicada en https://familyfinance-five.vercel.app

## Documentación

- [Specs](docs/specs/README.md): outcome, arquitectura (original y final), reglas de negocio, API, modelo de datos y criterios de aceptación.
- [AI Development Log](docs/AI-DEVELOPMENT-LOG.md): agentes de IA, roles, herramientas (MCP, skills) y registro por fecha.
- [Especificación original](docs/specs/especificacion-original.md) (4/12/2026).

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

## Pruebas

```bash
npm test                 # 71 pruebas (unitarias + integración)
```

- **Unitarias** (`tests/unit/`): dinero en centavos, reparto exacto, reglas de
  permisos y de eliminación, redirecciones seguras, límite de intentos e idiomas
  (los tres diccionarios tienen las mismas claves).
- **Integración** (`tests/integration/`): usan una base de datos aparte,
  `familyfinance_test`, que se crea y migra sola (Docker debe estar encendido).
  Nunca tocan tus datos de desarrollo. Cubren el consolidado sin duplicar repartos,
  la privacidad entre integrantes, el aislamiento entre familias, permisos
  caducados/revocados y las restricciones de la base de datos.

## Copias de seguridad

```bash
npm run db:backup                 # crea backups/familyfinance-local-<fecha>.dump
npm run db:backup -- --verificar  # además la restaura en una base aparte y compara
```

Para copiar la base **online** (Neon), con Docker encendido, desde PowerShell.
Usa la dirección directa (sin `-pooler`); no se imprime ni se guarda:

```powershell
$env:BACKUP_DATABASE_URL = Read-Host "Pega la DIRECT_URL"
npm run db:backup -- --verificar
Remove-Item Env:BACKUP_DATABASE_URL
```

La copia online se verifica restaurándola en una base aparte de tu Docker local
(`familyfinance_restore`), que se borra al terminar.

Para restaurar una copia sobre la base real (¡reemplaza los datos actuales!):
`docker exec -i familyfinance-db pg_restore -U familyfinance -d familyfinance --clean --no-owner < backups/<archivo>.dump`.
La carpeta `backups/` no se sube a git.

## Seguridad

- Contraseñas con bcrypt (12 rondas); sesión en cookie `HttpOnly`, `SameSite=Lax`
  y `Secure` en producción.
- **Límite de intentos:** 5 fallos por cuenta o 20 por IP en 15 minutos bloquean
  el inicio de sesión temporalmente (se guarda en la base de datos, así funciona en Vercel).
- Cada acción valida en el servidor la sesión, la familia y los permisos; nunca se
  confía en los IDs que envía el navegador.
- Cabeceras de seguridad (`X-Frame-Options`, `nosniff`, `Referrer-Policy`…).
- Los secretos viven en `.env`, que no se sube a git.

## Cuentas de prueba (solo desarrollo local)

Ambas con la contraseña `Prueba1234`, en la familia "Familia Prueba":

- `ana@prueba.test` — Padre/Madre (creó la familia)
- `luis@prueba.test` — Padre/Madre (se unió por invitación y luego fue promovido)

## Idiomas y menú

La app está en **español, inglés y chino simplificado (简体)**. El idioma se
cambia en **Ajustes** (icono ⚙) y se guarda en la cuenta, así se ve igual en el
celular y en la computadora. Antes de iniciar sesión se usa el idioma del
navegador, y se puede cambiar con el selector bajo el formulario.

- Menú principal: Inicio, Movimientos, Calendario y Reportes. En el celular es
  una barra fija abajo, como una app.
- Se puede instalar en el celular (PWA, `src/app/manifest.ts`): en Android
  «Instalar app» o ⋮ → «Agregar a la pantalla principal»; en iPhone, Safari →
  Compartir → «Agregar a inicio». Necesita conexión a internet.
- **Ajustes** reúne Idioma, Categorías, Solicitudes, Privacidad, Mi familia e
  Historial. El engranaje muestra cuántas cosas esperan tu decisión.
- Los textos están en `src/i18n/messages/`. Cada sección tiene `es`, `en` y
  `zh`, y TypeScript avisa si falta una clave en algún idioma.
- Los errores de validación se guardan como claves (`"emailInvalid"`) y se
  traducen al mostrarlos.
- Las categorías y métodos de pago iniciales (Casa, Seguro, Efectivo…) se ven en
  el idioma de cada usuario: se guardan con una clave fija (`systemKey`, ver
  `src/lib/default-catalog.ts`). Si alguien renombra una, o crea una nueva, se
  queda con el nombre que escribió.
- El dinero se muestra siempre en USD con el formato de Panamá.

## Invitaciones y correo

Un padre/madre invita desde **Mi familia**. Se genera un código de 8 caracteres
y un enlace (`/unirse?codigo=...`) válidos 7 días. La invitación es personal:
solo la puede aceptar la cuenta registrada con ese correo.

Si `GMAIL_USER` y `GMAIL_APP_PASSWORD` están en `.env`, el correo se envía
automáticamente con Gmail (gratis). Si no, el padre copia el código o el enlace
y lo comparte por WhatsApp.

## Reglas de movimientos (v1)

- **Individual ("Solo mío")**: privado; solo lo ve y edita su propietario.
- **Compartido**: lo ven todos los integrantes activos; lo edita quien lo registró.
- El reparto es opcional; si existe, la suma debe ser exactamente el total.
  El total de la familia cuenta el importe una sola vez.
- Cada edición guarda en la auditoría los valores de antes y después.
- El **resumen familiar** del inicio suma todos los movimientos del mes, incluidos
  los privados de cada integrante (solo como total, nunca el detalle).
- El calendario usa la fecha del movimiento (`transactionDate`), no la de registro.
- **Permisos (Privacidad):** para ver los movimientos privados de otra persona hace
  falta un permiso que da el propietario o un padre/madre; nadie se lo da a sí mismo.
  Ver no permite editar. Los permisos pueden caducar (7/30/90 días) y revocarse.
- **Eliminar:** se solicita (con motivo opcional) y la aprueba un padre/madre distinto
  de quien la pidió. La eliminación es lógica (`deletedAt`): deja de contar en
  balances y calendario, pero queda en el historial. Si el único padre activo es
  quien la pide, decide el propietario del movimiento.
- **Historial** (solo padres): registro de acciones, sin importes de movimientos privados.
- **Categorías en dos niveles** (grupo → categoría, p. ej. *Casa → Seguro, Membresías*).
  Las de la familia las ven todos y las gestionan los padres; cada integrante puede
  crear categorías **personales** que solo ve él (p. ej. un padre: *Trabajadores → Jardinero*).
- **Método de pago** (Efectivo, Yappy, bancos, cheque…) y **Para / De quién**
  (trabajador, banco, empresa) en cada movimiento, opcionales. La lista de
  movimientos permite buscar por persona y filtrar por categoría o método.
- **Reportes:** evolución de 6 meses (Recharts), gastos e ingresos por categoría y
  reparto de los compartidos, además de totales por grupo, por método de pago y
  por persona («¿A quién se pagó?»). La vista "Familia" incluye todos los movimientos
  (también los «Solo mío» de cada uno, solo como sumas). "Mis movimientos" = mis
  «Solo mío» + mi parte de los compartidos según el reparto + los compartidos sin
  reparto que registré. Para ver los reportes de otra persona hace falta su
  permiso de reportes.

## Publicar gratis (Vercel + Neon)

La app está publicada en **https://familyfinance-five.vercel.app**.

Ambos tienen plan gratuito sin tarjeta: **Neon** (PostgreSQL, 1 GB y 100 horas
de cómputo al mes; se duerme sola cuando nadie la usa) y **Vercel Hobby** (uso
personal o escolar, no comercial). Si se supera un límite no se cobra nada:
el servicio se pausa hasta el mes siguiente.

1. **GitHub:** sube este repositorio (privado) a tu cuenta.
2. **Neon** — https://neon.com → regístrate con GitHub → *New project*:
   - Nombre: `familyfinance` · Postgres 17 · región **AWS US East 1 (N. Virginia)**.
   - En *Connect* copia dos direcciones:
     - con *Connection pooling* activado (el host lleva `-pooler`) → será `DATABASE_URL`;
     - con *Connection pooling* desactivado → será `DIRECT_URL`.
   - Pulsa antes *Show password*: si copias la dirección con `********`, la
     conexión falla (en Vercel aparece como `P1001` o `P1000`).
3. **Vercel** — https://vercel.com → regístrate con GitHub (plan *Hobby*) →
   *Create New → Project* → instala la app de GitHub solo para este repositorio
   e importa `familyfinance`. Antes de *Deploy*, en
   *Environment Variables* añade:

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | la dirección *pooled* de Neon |
   | `DIRECT_URL` | la dirección directa de Neon |
   | `SESSION_SECRET` | una clave **nueva** (no la de tu `.env`): `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
   | `GMAIL_USER` | el correo del proyecto |
   | `GMAIL_APP_PASSWORD` | la contraseña de aplicación de Google |
   | `APP_URL` | opcional: la dirección pública, p. ej. `https://familyfinance-five.vercel.app` |

   No uses *Import .env*: tu `.env` apunta a la base local. Tampoco añadas la
   integración *Prisma Postgres* que sugiere Vercel; la base es Neon.

4. Pulsa **Create Project / Deploy**. El comando de compilación (`vercel.json` → `npm run vercel-build`)
   crea las tablas en Neon con `prisma migrate deploy` y compila la app.
5. Abre la dirección `https://<proyecto>.vercel.app`, regístrate y crea tu familia.
   Los enlaces de invitación usan `APP_URL` o, si no está, la dirección desde la
   que se abrió la app, así que funcionan desde el celular.

Cada `git push` a `master` vuelve a publicar la app automáticamente. La base de
datos de producción empieza vacía (las cuentas de prueba son solo locales).
Neon guarda un historial de cambios que permite restaurar la base a un momento
anterior (en el plan gratuito, las últimas horas); para copias más duraderas
usa `npm run db:backup` como se explica arriba.

**Monitoreo (gratis):** en Vercel, *Logs* muestra los errores del servidor (se
guardan 1 hora en el plan Hobby) y *Deployments* el resultado de cada
publicación; en Neon, *Monitoring* muestra conexiones y uso de cómputo.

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
    panel/familia/       Integrantes, invitaciones, roles
    unirse/              Página del enlace de invitación
    actions/auth.ts      Server Actions: registro, login, logout
    actions/family.ts    Server Actions: crear familia, unirse, invitar, roles
    actions/transactions.ts  Crear y editar movimientos (con reparto y auditoría)
    actions/categories.ts    Crear, renombrar y borrar categorías
    panel/movimientos/   Lista por mes, nuevo y editar
    panel/categorias/    Categorías de la familia
    panel/calendario/    Calendario financiero (FullCalendar 6)
    panel/privacidad/    Permisos: solicitar, conceder, aprobar, revocar
    panel/solicitudes/   Solicitudes de eliminación y su revisión
    panel/historial/     Auditoría (solo padres)
    panel/reportes/      Reportes y gráficas (Recharts)
    panel/ajustes/       Ajustes: idioma, cuenta y accesos a las demás secciones
    actions/settings.ts  Cambiar el idioma
  i18n/                  Idiomas: configuración, diccionarios y formato de fechas
  components/            Componentes de interfaz
  lib/
    prisma.ts            Cliente de base de datos
    session.ts           Sesión cifrada en cookie HttpOnly (JWT HS256)
    dal.ts               Capa de acceso: usuario actual y reglas (miembro activo, padre)
    email.ts             Envío de invitaciones con Gmail (opcional)
    audit.ts             Registro de auditoría
    money.ts             Dinero en centavos (sin errores de redondeo) y fechas
    validations/         Esquemas Zod
  services/
    transactions.ts      Reglas de visibilidad y edición de movimientos
    consolidation.ts     Balance familiar: ingresos − gastos, sin duplicar repartos
    permissions.ts       Permisos de consulta de movimientos privados
    deletions.ts         Reglas de solicitud y aprobación de eliminaciones
    reports.ts           Datos de los reportes, con las reglas de privacidad
    catalog.ts           Categorías y métodos de pago que puede usar cada integrante
    login-attempts.ts    Límite de intentos de inicio de sesión
tests/
  unit/                  Pruebas de reglas puras
  integration/           Pruebas contra una base de datos de pruebas
scripts/
  db-backup.mjs          Copia de seguridad y prueba de restauración
```

## Progreso

- [x] Fase 1 — Fundamentos: proyecto, base de datos, esquema completo, registro e inicio de sesión
- [x] Fase 2 — Familias, integrantes e invitaciones
- [x] Fase 3 — Movimientos, categorías y distribución
- [x] Fase 4 — Consolidación y calendario
- [x] Fase 5 — Permisos y aprobaciones de eliminación
- [x] Fase 6 — Reportes, gráficas y pruebas
- [x] Fase 7 — Publicación gratuita en Vercel + Neon: https://familyfinance-five.vercel.app
- [x] Extra — Idiomas (español, inglés, chino) y menú con Ajustes
