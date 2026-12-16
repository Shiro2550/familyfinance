# Outcome

## Problema

La información financiera de una familia suele estar dispersa entre hojas de cálculo, notas, chats y registros manuales. Es difícil consolidar ingresos y gastos, distinguir lo personal de lo compartido, saber cuánto le toca a cada uno y, al mismo tiempo, proteger la privacidad de cada integrante.

## Resultado esperado (outcome)

Una aplicación web centralizada, publicada en internet y gratuita, en la que cada integrante de una familia:

- registra sus ingresos y gastos como **Compartido** (la familia lo ve) o **Solo mío** (privado);
- puede **repartir** un gasto compartido entre integrantes, con una suma exacta al centavo;
- ve el **balance familiar** del mes calculado automáticamente, sin contar dos veces lo repartido;
- solo ve lo privado de otro con un **permiso** explícito;
- consulta un **calendario** y **reportes**;
- y deja trazabilidad: las eliminaciones requieren aprobación y todo queda en el **historial**.

## Usuarios

| Rol | Puede |
|---|---|
| **Padre/Madre** (`PARENT`) | Todo lo de un integrante, más administrar la familia, invitar, cambiar roles, aprobar eliminaciones, gestionar categorías de la familia y ver el historial. |
| **Integrante** (`MEMBER`) | Registrar y ver sus movimientos, ver los compartidos, pedir permisos y pedir eliminaciones. |

## Cómo se mide el éxito

| Medida | Estado al 16/12/2026 |
|---|---|
| Todos los criterios de aceptación de la v1 se cumplen | ✅ ver [acceptance-criteria.md](acceptance-criteria.md) |
| Pruebas críticas de seguridad, permisos e integridad en verde | ✅ 71/71 |
| Publicada y accesible desde el celular | ✅ https://familyfinance-five.vercel.app (instalable como PWA) |
| Costo de operación | ✅ $0 (Vercel Hobby + Neon gratis) |

## Fuera del alcance (v1)

Conexión bancaria automática, pagos o transferencias reales, facturación, app móvil nativa, IA predictiva y uso sin internet.
