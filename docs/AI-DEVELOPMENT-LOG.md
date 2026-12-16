# AI Development Log — FamilyFinance

Registro de cómo se usó la IA generativa para construir FamilyFinance, quién hizo qué y en qué fase.

- **Proyecto:** FamilyFinance — Tópicos Especiales II, UTP · FISC · 1GS-241, Prof. Regis Rivera.
- **Director del proyecto (humano):** Ivan Wu (GitHub `Shiro2550`).
- **Periodo:** 4 al 13 de diciembre de 2026.
- **Fuente de este registro:** el historial de la sesión de Claude Code del proyecto y `git log`. Los números son conteos de ese historial.

## 1. Equipo: humano y agentes

| Rol | Quién | Qué hizo |
|---|---|---|
| **Director del proyecto** | Ivan Wu (humano) | Definió el problema, los requisitos y la arquitectura inicial; respondió las preguntas de decisión del agente; probó la app; aprobó cada fase y cada publicación. |
| **Agente principal** | Claude Code con el modelo **Claude Opus 5.5** (Anthropic, nube) | Arquitecto, desarrollador, tester y DevOps: programó las fases, escribió las pruebas, revisó la app en el navegador, preparó la publicación en Vercel + Neon y redactó la documentación. |
| **Sintetizador** | Subagente `egm-synthesizer` (plugin EGM) | Coordinó a los 7 revisores, juntó sus hallazgos y escribió `concepts_brief.md`. |
| **7 revisores en paralelo** | Subagentes del plugin EGM | Cada uno revisó la idea de la presentación desde un ángulo distinto (tabla de abajo). |

### Los 7 revisores (multiagente, 13/12/2026)

| Subagente | Rol |
|---|---|
| `egm-design` | Arquitecto escéptico: busca puntos débiles del diseño. |
| `egm-codebase-details` | Precisión: comprueba que lo que se dice coincida con el código. |
| `egm-zoom-out` | Contrario / YAGNI: propone quitar lo que sobra. |
| `egm-comprehension` | Comprensión: ¿lo entendería alguien que no conoce el proyecto? |
| `egm-implementation-readiness` | Preparación: ¿está listo para construirse sin dudas? |
| `egm-structural` | Estructura del relato y del documento. |
| `egm-inventive-catalyst` | Catalizador inventivo: busca soluciones a las contradicciones. |

## 2. Herramientas de IA

| Tipo | Qué se usó | Para qué |
|---|---|---|
| **LLM** | Claude Opus 5.5 (EE. UU.) | Todo el desarrollo y los subagentes. |
| **Esquema de trabajo** | IA en la nube (Claude Code, app de escritorio) | No se usó IA local. |
| **MCP** | Navegador integrado (Claude Browser) | Abrir la app, llenar formularios, leer la consola y la red, tomar capturas: 362 acciones de prueba. |
| **MCP** | Terminal | Leer los comandos y errores que el director ejecutaba en su terminal. |
| **Skills** | `egm:egm-brainstorm`, `egm:egm-draft` | Ideas y revisión multiagente; documento de diseño de la presentación. |
| **Skills** | `dataviz` | Pautas para los gráficos de reportes (09/12). |
| **Markdowns** | `FamilyFinance_documentacion_completa.md`, `segundaEtapa.md` | Especificación original que el agente siguió. |
| **Markdowns** | `AGENTS.md` | Reglas para agentes sobre la versión 16 de Next.js. |
| **Markdowns** | `concepts_brief.md`, `docs/designs/presentacion_familyfinance.md` | Brief y diseño de la presentación. |

## 3. Registro por fecha

| Fecha | Fase | Qué pidió el director | Qué hizo la IA | Resultado / verificación |
|---|---|---|---|---|
| 04/12 | Requisitos y arquitectura | Construir la app de la especificación original | Leyó la especificación, propuso el plan por fases y el esquema de 12 tablas | Commit `ad2b0ab` · Fase 1: base de datos, esquema y autenticación |
| 09/12 | Desarrollo (Fases 2–6) | Seguir con las fases del plan | Familias e invitaciones, movimientos y reparto, balance y calendario, permisos y eliminación con aprobación, reportes, límite de intentos y pruebas | Commits `16d5be0` → `01cb8c1`; pruebas unitarias y de integración en verde |
| 09/12 | Despliegue (Fase 7) | Publicar gratis | Configuró Vercel + Neon, `vercel-build` con migraciones y cabeceras de seguridad | Commit `dcfa24b`; la web responde en línea |
| 09/12 | UX/UI | Mejorar el diseño en el celular y las categorías | Diseño adaptable, categorías con grupos, método de pago y destinatario | Commit `180c334` |
| 12/12 | Operación | Respaldos de la base online | Script `db:backup` con verificación de restauración | Commit `d911467` |
| 12/12 | Feedback → mejoras | El director probó la app y pidió cambios | Idiomas (es/en/zh), logo, categorías traducidas, aviso de solicitudes, PWA, orden del formulario | Commits `93bc15c` → `74a9b58`; cada uno comprobado en el navegador y en producción |
| 12/12 | Corrección de reglas | Aclaró qué significa «Mis movimientos» | Rehízo el cálculo de reportes: Familia = todo; Mis movimientos = lo mío + mi parte | Commit `d03f437`; comprobado con datos de prueba |
| 13/12 | Presentación (multiagente) | Preparar la presentación y la guía de estudio | 1 sintetizador + 7 revisores en paralelo; luego el agente principal construyó la presentación HTML y tomó las capturas | `concepts_brief.md`, diseño aprobado, presentación y PDF |
| 16/12 | Ajuste a la guía del profesor | Adaptar a 5 láminas y 4 minutos | Presentación corta, este log, las specs y los diagramas | Carpeta `docs/` |

## 4. Números

| Medida | Valor |
|---|---|
| Commits | 18 (17 con `Co-Authored-By: Claude Opus 5.5`, 1 inicial de Create Next App) |
| Líneas añadidas | +22,927 |
| Preguntas de decisión que el agente hizo al director | 24 |
| Acciones de prueba en el navegador vía MCP | 362 |
| Comandos de terminal ejecutados por el agente | 554 |
| Subagentes | 8 |
| Pruebas automáticas | 71 (Vitest) |

## 5. Cómo se identifica el trabajo de la IA

- Cada commit hecho con el agente termina con la línea `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. El autor del commit es siempre el director, que lo revisó y pidió subirlo.
- `git log --format='%h %s%n%(trailers:key=Co-Authored-By)'` muestra qué commits tienen esa firma.

## 6. Reglas de trabajo con la IA

1. El agente pregunta antes de cada decisión que es del director (24 veces).
2. Nada se sube a git ni se publica sin que el director lo pida.
3. Los secretos (`.env`, claves de Neon) nunca pasan por el chat ni se escriben en archivos.
4. Antes de cada push: `tsc`, `eslint` y `npm test`; después del push, revisar la web publicada.
5. Solo herramientas y servicios gratuitos.

## 7. Lecciones

- La IA acelera mucho el desarrollo (Fases 2 a 7 en un día), pero la calidad la dan las pruebas, la revisión en el navegador y las decisiones del humano.
- Las reglas de negocio ambiguas, como «Solo mío» y «Mis movimientos», las tuvo que aclarar el director; el agente no puede adivinarlas.
- Pendiente para la próxima vez: trabajar con ramas, Issues y Pull Requests desde el día 1, CI en GitHub Actions y llevar este log al día desde el inicio.
