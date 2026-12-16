# API

FamilyFinance no tiene una API REST pública. Las operaciones son **Server Actions** de Next.js: funciones del servidor que los formularios llaman directamente. Hay además una ruta HTTP pequeña y el manifest de la PWA.

En todas las acciones:

1. se lee la sesión (cookie JWT) y la membresía activa (`src/lib/dal.ts`);
2. se validan los datos con Zod (`src/lib/validations/`);
3. se comprueban los permisos en el servidor (`src/services/`);
4. se escribe con Prisma y, si corresponde, en el historial (`src/lib/audit.ts`);
5. se devuelve un estado con errores por campo, ya traducidos, o se redirige.

## Server Actions (`src/app/actions/`)

| Archivo | Acción | Quién puede | Qué hace |
|---|---|---|---|
| `auth.ts` | `signup` | cualquiera | Crea el usuario (hash bcrypt) y abre la sesión. |
| | `login` | cualquiera | Comprueba la contraseña y el límite de intentos; abre la sesión. |
| | `logout` | con sesión | Borra la cookie de sesión. |
| `family.ts` | `createFamily` | usuario sin familia | Crea la familia, lo hace Padre/Madre y crea las categorías y métodos iniciales. |
| | `joinFamily` | usuario sin familia | Entra con un código de invitación dirigido a su correo. |
| | `inviteMember` | Padre/Madre | Crea una invitación (código + enlace) y la envía por correo si hay SMTP. |
| | `revokeInvitation` | Padre/Madre | Anula una invitación pendiente. |
| | `changeMemberRole` | Padre/Madre | Cambia el rol, respetando BR-04. |
| | `setMemberStatus` | Padre/Madre | Activa o desactiva un integrante. |
| `transactions.ts` | `createTransaction` | integrante activo | Crea un movimiento con su reparto opcional (BR-10 a BR-22). |
| | `updateTransaction` | quien puede editarlo | Edita y guarda el antes/después en el historial. |
| `deletions.ts` | `requestDeletion` | integrante | Pide eliminar un movimiento, con motivo. |
| | `reviewDeletion` | Padre/Madre (o propietario, BR-51) | Aprueba (borrado lógico) o rechaza. |
| | `cancelDeletion` | quien la pidió | Cancela su solicitud pendiente. |
| `permissions.ts` | `requestAccess` | integrante | Pide ver los movimientos o reportes privados de otro. |
| | `grantAccess` | propietario o Padre/Madre | Da un permiso directamente, con caducidad opcional. |
| | `decidePermission` | propietario o Padre/Madre | Aprueba o rechaza una solicitud. |
| | `revokePermission` | propietario o Padre/Madre | Revoca un permiso. |
| `categories.ts` | `createCategory`, `renameCategory`, `deleteCategory` | Padre/Madre (familia) o el dueño (personales) | Categorías en dos niveles (grupo → categoría). |
| | `createPaymentMethod`, `renamePaymentMethod`, `deletePaymentMethod` | ídem | Métodos de pago. |
| `settings.ts` | `changeLocale` | cualquiera | Guarda el idioma (es/en/zh) en la cookie y en la cuenta. |

## Rutas HTTP

| Método y ruta | Respuesta | Uso |
|---|---|---|
| `GET /api/pending` | `200 {deletions, permissions, total}`; `401` sin sesión | Número de solicitudes pendientes para el aviso del engranaje ⚙. Sin caché. |
| `GET /manifest.webmanifest` | Manifest de la PWA | Instalar la app en la pantalla de inicio. |

## Páginas (App Router)

`/login`, `/registro`, `/unirse?codigo=…`, `/panel` (inicio), `/panel/movimientos` (+ `/nuevo`, edición), `/panel/calendario`, `/panel/reportes?vista=familia|mio&mes=AAAA-MM`, `/panel/ajustes`, `/panel/familia`, `/panel/categorias`, `/panel/privacidad`, `/panel/solicitudes`, `/panel/historial`.

`src/proxy.ts` redirige a `/login` cualquier ruta de `/panel` sin sesión.
