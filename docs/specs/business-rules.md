# Business rules

Reglas de negocio tal como están implementadas. Las reglas se aplican en el servidor (`src/services/`, `src/lib/`) y están cubiertas por pruebas (`tests/`).

## Familias e integrantes

| ID | Regla | Dónde |
|---|---|---|
| BR-01 | Un usuario pertenece como máximo a una familia. | `FamilyMember.userId` único |
| BR-02 | Quien crea la familia es Padre/Madre; los invitados entran con el rol de la invitación. | `actions/family.ts` |
| BR-03 | Una invitación tiene un código único, es para un correo concreto y caduca a los 7 días. | `Invitation` |
| BR-04 | La familia debe conservar al menos un Padre/Madre activo. | `actions/family.ts` |
| BR-05 | Ningún usuario accede a datos de otra familia: cada consulta filtra por la familia de la sesión. | `lib/dal.ts`, `services/*` |

## Movimientos

| ID | Regla | Dónde |
|---|---|---|
| BR-10 | Un movimiento es **Ingreso** o **Gasto**, y **Compartido** (`SHARED`) o **Solo mío** (`INDIVIDUAL`). | `Transaction` |
| BR-11 | El importe es mayor que 0, con 2 decimales, guardado como `DECIMAL(12,2)`; los cálculos se hacen en centavos enteros. | `lib/money.ts` |
| BR-12 | «Solo mío» lo ve y edita solo su propietario (o quien tenga permiso para verlo, sin editar). | `services/transactions.ts`, `services/permissions.ts` |
| BR-13 | Un compartido lo ven todos los integrantes activos y lo edita quien lo registró. | `services/transactions.ts` |
| BR-14 | La categoría y el método de pago deben ser de la familia (o personales del usuario) y la categoría debe coincidir con el tipo. | `actions/transactions.ts`, `lib/catalog-rules.ts` |
| BR-15 | El calendario y los reportes usan la fecha del movimiento (`transactionDate`), no la de registro. | `services/reports.ts` |
| BR-16 | Cada edición guarda en el historial los valores de antes y después. | `lib/audit.ts` |

## Reparto (distribución)

| ID | Regla | Dónde |
|---|---|---|
| BR-20 | El reparto es opcional y solo existe en movimientos compartidos. | `actions/transactions.ts` |
| BR-21 | Si hay reparto, la suma de las partes debe ser exactamente el total, al centavo. | `lib/allocations.ts` |
| BR-22 | Cada integrante aparece como máximo una vez en el reparto de un movimiento. | `TransactionAllocation` único |
| BR-23 | El reparto solo explica quién pone cuánto: el total de la familia cuenta el importe **una sola vez**. | `services/consolidation.ts` |

## Consolidación y reportes

| ID | Regla |
|---|---|
| BR-30 | Balance del mes = ingresos − gastos de los movimientos activos (sin `deletedAt`). No es acumulado. |
| BR-31 | El resumen **Familia** incluye todos los movimientos, también los «Solo mío» de cada uno, pero solo como totales; nunca el detalle. |
| BR-32 | **Mis movimientos** = mis «Solo mío» + mi parte de los compartidos repartidos + los compartidos sin reparto que registré. |
| BR-33 | El gráfico de reparto muestra solo lo repartido; no hay «sin repartir». |
| BR-34 | Para ver los reportes de otra persona hace falta su permiso de reportes. |

## Privacidad y permisos

| ID | Regla |
|---|---|
| BR-40 | Ver lo privado de otra persona requiere un permiso que da el propietario o un Padre/Madre. |
| BR-41 | Nadie se da un permiso a sí mismo. Ver no permite editar. |
| BR-42 | Los permisos pueden caducar (7, 30 o 90 días) y revocarse en cualquier momento. |

## Eliminación

| ID | Regla |
|---|---|
| BR-50 | Eliminar se **solicita**, con un motivo opcional. |
| BR-51 | La aprueba o rechaza un Padre/Madre distinto de quien la pidió; si el único padre activo es quien la pide, decide el propietario del movimiento. |
| BR-52 | La eliminación es lógica (`deletedAt`): deja de contar en balances y calendario, pero queda en el historial. |
| BR-53 | Las solicitudes pendientes se muestran como número en el engranaje de Ajustes. |

## Seguridad

| ID | Regla |
|---|---|
| BR-60 | Las contraseñas se guardan solo como hash bcrypt (costo 12). |
| BR-61 | Sesión: JWT HS256 firmado, en cookie `HttpOnly`, `SameSite=Lax`, `Secure` en producción, 7 días. |
| BR-62 | 5 fallos por correo o 20 por IP en 15 minutos bloquean el inicio de sesión temporalmente. |
| BR-63 | Todo lo que llega se valida con Zod en el servidor; nunca se confía en los IDs que envía el navegador. |
| BR-64 | El historial (auditoría) solo lo ven los padres y no muestra importes de movimientos privados. |
