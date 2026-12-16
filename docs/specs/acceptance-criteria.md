# Acceptance criteria

Criterios de aceptación de la v1, tomados de la especificación original (sección 18), con su estado y la evidencia que los comprueba.

Estado al 16/12/2026: **todos cumplidos** · `npm test` → **71 pruebas en verde** · publicada en https://familyfinance-five.vercel.app.

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| AC-01 | Los usuarios pueden registrarse e iniciar sesión. | ✅ | `tests/unit/security.test.ts` (registro, límite de intentos, redirección segura); demo en vivo |
| AC-02 | Se pueden crear familias e incorporar integrantes. | ✅ | `actions/family.ts`; flujo invitación → código → unirse, probado en el navegador |
| AC-03 | Se registran ingresos y gastos individuales y compartidos. | ✅ | `tests/unit/rules.test.ts` (visibilidad y edición); demo |
| AC-04 | Se puede repartir opcionalmente un movimiento compartido. | ✅ | `tests/unit/allocations.test.ts` (suma exacta al centavo) |
| AC-05 | El consolidado calcula bien ingresos, gastos y balance. | ✅ | `tests/integration/consolidation.test.ts` (ejemplo del documento) |
| AC-06 | Los repartos no duplican importes. | ✅ | `tests/integration/consolidation.test.ts`, `tests/unit/money.test.ts` |
| AC-07 | Los movimientos individuales están protegidos por permisos. | ✅ | `tests/integration/privacy.test.ts` (16 casos), `tests/unit/rules.test.ts` (permisos de consulta) |
| AC-08 | Propietarios y padres autorizan según las reglas. | ✅ | `tests/unit/rules.test.ts`, `services/permissions.ts` |
| AC-09 | Las ediciones autorizadas quedan auditadas. | ✅ | `lib/audit.ts`; página Historial (solo padres) |
| AC-10 | Las eliminaciones requieren aprobación y son lógicas. | ✅ | `tests/unit/rules.test.ts` (eliminación con aprobación), `tests/integration/integrity.test.ts` |
| AC-11 | El calendario usa la fecha del movimiento. | ✅ | `services/reports.ts`; demo (el gasto del 9 aparece el día 9) |
| AC-12 | Ningún usuario accede a información de otra familia. | ✅ | `tests/integration/privacy.test.ts`, `lib/dal.ts` |
| AC-13 | Las pruebas críticas de seguridad, permisos e integridad pasan. | ✅ | `npm test`: 71/71 |

## Criterios añadidos después (feedback del director, 12/12/2026)

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| AC-14 | La app está en español, inglés y chino, sin textos faltantes. | ✅ | `tests/unit/i18n.test.ts` (diccionarios completos) |
| AC-15 | Las categorías y los métodos iniciales salen en el idioma de cada usuario. | ✅ | `systemKey` + migraciones; comprobado en es/en |
| AC-16 | El padre ve en el engranaje ⚙ cuántas solicitudes tiene pendientes. | ✅ | `GET /api/pending`; comprobado en el navegador |
| AC-17 | Reportes: Familia = todo; Mis movimientos = lo mío + mi parte. | ✅ | `services/reports.ts`; datos de prueba Familia UTP (hijo: $45) |
| AC-18 | La app se puede instalar en el celular (PWA). | ✅ | `src/app/manifest.ts`, íconos 192/512 |
| AC-19 | Las categorías tienen grupos y puede haber categorías personales. | ✅ | `tests/unit/catalog.test.ts`, `tests/integration/catalog.test.ts` |

## Escenario de aceptación de la demo (Familia UTP, diciembre 2026)

**Dado** un Padre con Salario $1,200 («Solo mío») y Luz $45 (compartido), y un Hijo con Bus $15 («Solo mío»),
**cuando** el Hijo registra «Supermercado» $80 compartido, repartido Padre $50 / Hijo $30,
**entonces**:

- el inicio de la familia muestra ingresos **$1,200**, gastos **$140** y balance **$1,060**;
- el gasto aparece el **9 de diciembre** en el calendario;
- «Mis movimientos» del Hijo muestra gastos de **$45** ($15 + su parte de $30);
- el Hijo no ve el detalle del Salario del Padre, solo cuenta en el total familiar.
