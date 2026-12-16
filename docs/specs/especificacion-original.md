# FamilyFinance --- Documento maestro del proyecto

**Versión:** 1.0\
**Fecha:** 4 de diciembre de 2026\
**Estado:** Definición funcional y arquitectura inicial\
**Plataforma:** Aplicación web responsive\
**Configuración inicial:** USD · `America/Panama`

## 1. Resumen ejecutivo

FamilyFinance es una aplicación web para organizar las finanzas de una
familia. Cada integrante dispone de una cuenta personal para registrar
sus ingresos y gastos individuales. Además, los miembros activos pueden
registrar ingresos y gastos compartidos. El sistema consolida
automáticamente los movimientos originales para mostrar la situación
financiera familiar.

La aplicación debe proteger la privacidad de los movimientos
individuales mediante permisos explícitos, permitir distribuir
opcionalmente movimientos compartidos, ofrecer un calendario financiero
y mantener auditoría de las operaciones importantes.

## 2. Problema y resultado esperado

### Problema

La información financiera familiar suele estar dispersa entre hojas de
cálculo, notas, aplicaciones y registros manuales. Esto dificulta
consolidar ingresos y gastos, distinguir movimientos personales y
compartidos, conocer el balance familiar, consultar fechas y proteger la
privacidad individual.

### Outcome

Desarrollar una aplicación web centralizada que permita registrar y
consultar movimientos individuales y compartidos, calcular
automáticamente el balance familiar y administrar permisos de acceso,
manteniendo la privacidad de cada integrante.

### Beneficios

-   Centralización de la información financiera.
-   Control de ingresos y gastos individuales.
-   Registro organizado de gastos e ingresos compartidos.
-   Consolidación sin duplicación de importes.
-   Privacidad mediante permisos explícitos.
-   Calendario de movimientos.
-   Reportes y estadísticas.
-   Historial de modificaciones y eliminaciones.

## 3. Alcance

### Incluido en la primera versión

-   Registro e inicio de sesión.
-   Creación y administración de familias.
-   Invitaciones y gestión de integrantes.
-   Roles de padre y miembro.
-   Ingresos y gastos individuales.
-   Ingresos y gastos compartidos.
-   Distribución opcional de movimientos compartidos.
-   Consolidación financiera familiar.
-   Permisos de consulta y revocación.
-   Calendario financiero.
-   Categorías.
-   Reportes y estadísticas.
-   Edición autorizada con auditoría.
-   Solicitudes de eliminación con aprobación.
-   Historial de acciones importantes.

### Fuera del alcance inicial

No se consideran requisitos confirmados para la primera versión:
conexión bancaria automática, pagos o transferencias, facturación
electrónica, inversiones, conversión automática de divisas, aplicación
móvil nativa e inteligencia artificial predictiva. Podrán evaluarse en
futuras versiones.

## 4. Usuarios, roles y membresías

### Padre (`PARENT`)

-   Administra aspectos de la familia y sus integrantes.
-   Puede autorizar acceso a movimientos individuales según las reglas
    del sistema.
-   Puede revisar y aprobar o rechazar solicitudes de eliminación.
-   No tiene acceso automático a los movimientos individuales de otros
    integrantes.

### Miembro (`MEMBER`)

-   Registra sus movimientos individuales.
-   Puede registrar movimientos compartidos.
-   Consulta el resumen familiar.
-   Puede solicitar acceso a movimientos ajenos.
-   Puede autorizar acceso a sus propios movimientos.
-   Puede solicitar eliminación de movimientos sobre los que tenga
    autorización.

### Estados de membresía

-   `PENDING`: incorporación pendiente.
-   `ACTIVE`: integrante habilitado.
-   `INACTIVE`: integrante desactivado.

Solo los integrantes activos pueden operar dentro de la familia. La
relación usuario-familia se gestiona mediante `FamilyMember`.

## 5. Decisiones funcionales confirmadas

  -----------------------------------------------------------------------
  Tema                                Decisión
  ----------------------------------- -----------------------------------
  Propósito                           Finanzas personales y familiares.

  Plataforma                          Aplicación web responsive.

  Movimientos                         Individuales y compartidos.

  Registro compartido                 Todos los integrantes activos
                                      pueden registrar.

  Distribución                        Opcional.

  Acceso de padres                    No es automático; requiere
                                      autorización.

  Autorización de acceso              El propietario o un padre activo.

  Edición                             El creador puede editar si está
                                      autorizado; cada cambio se audita.

  Eliminación                         Requiere aprobación.

  Padre único solicitante             El propietario puede aprobar o
                                      rechazar.

  Consolidación                       Automática, sin duplicar
                                      asignaciones.

  Calendario                          Usa la fecha del movimiento.

  Moneda inicial                      USD.

  Zona horaria inicial                `America/Panama`.
  -----------------------------------------------------------------------

### 5.1 Movimientos compartidos

Todos los integrantes activos pueden registrar ingresos y gastos
compartidos. El movimiento pertenece a la familia, conserva al creador y
no tiene propietario individual. Registrar un movimiento compartido no
concede acceso a movimientos individuales de otros usuarios.

### 5.2 Distribución opcional

Un movimiento compartido puede existir sin distribución. Si tiene
asignaciones:

-   La suma de las asignaciones debe coincidir exactamente con el
    importe original.
-   Un integrante solo puede aparecer una vez.
-   Todos los integrantes asignados deben pertenecer a la familia.
-   Los movimientos individuales no pueden tener asignaciones.
-   Las asignaciones explican el reparto y no generan movimientos
    adicionales.
-   La misma estructura puede utilizarse para ingresos compartidos.

### 5.3 Acceso a movimientos individuales

El propietario o un padre activo puede autorizar a otro integrante. Ser
padre no concede acceso automático.

-   El autorizador debe ser el propietario o un padre activo de la misma
    familia.
-   El propietario y el usuario autorizado deben pertenecer a la misma
    familia.
-   Nadie puede autorizarse a sí mismo.
-   Los permisos pueden aprobarse, denegarse, revocarse o expirar.
-   Los permisos pueden distinguir consulta de movimientos y consulta de
    reportes.
-   Cada consulta debe validar el permiso en el backend.
-   Los reportes individuales aplican las mismas reglas de privacidad.

### 5.4 Edición

El creador puede editar directamente un movimiento si conserva
autorización sobre él. El propietario puede editar su movimiento
individual. No se permite editar movimientos ajenos sin autorización.
Toda modificación relevante debe registrarse en auditoría.

Si cambia el importe de un movimiento distribuido, las asignaciones
deben actualizarse en la misma operación para conservar la igualdad
entre el importe y la suma distribuida. La autorización para editar no
concede permiso para eliminar directamente.

### 5.5 Eliminación

La eliminación requiere solicitud y aprobación:

1.  Un usuario autorizado solicita eliminar el movimiento y puede
    indicar un motivo.
2.  Un padre activo revisa la solicitud.
3.  Se aprueba o rechaza.
4.  Si se aprueba, el movimiento se elimina lógicamente.
5.  La solicitud, la decisión y la ejecución quedan auditadas.

Reglas adicionales:

-   El solicitante no puede aprobar su propia solicitud.
-   No debe existir más de una solicitud pendiente por movimiento.
-   Un movimiento con solicitud pendiente no debe modificarse de forma
    que invalide la revisión.
-   Si existe un solo padre activo y ese padre solicita eliminar un
    movimiento, el propietario puede aprobar o rechazar.
-   La aprobación y la eliminación lógica deben ejecutarse atómicamente.
-   Una solicitud rechazada no modifica el movimiento.
-   Los registros de auditoría se conservan.

### 5.6 Calendario

El calendario usa `transactionDate`, que representa la fecha del
movimiento. `createdAt` representa cuándo se registró. Son campos
distintos. Los movimientos eliminados lógicamente no aparecen en vistas
activas.

## 6. Requisitos funcionales

  Código   Requisito
  -------- ------------------------------------------------------
  RF-01    Registrar usuarios e iniciar sesión.
  RF-02    Crear y administrar familias.
  RF-03    Invitar y gestionar integrantes.
  RF-04    Registrar ingresos individuales.
  RF-05    Registrar gastos individuales.
  RF-06    Registrar ingresos y gastos compartidos.
  RF-07    Distribuir opcionalmente movimientos compartidos.
  RF-08    Consolidar automáticamente las finanzas familiares.
  RF-09    Consultar movimientos propios.
  RF-10    Solicitar, autorizar y revocar permisos de consulta.
  RF-11    Mostrar calendario financiero.
  RF-12    Administrar categorías.
  RF-13    Generar reportes y estadísticas.
  RF-14    Editar movimientos autorizados y auditar cambios.
  RF-15    Solicitar y aprobar o rechazar eliminaciones.
  RF-16    Consultar auditoría según permisos administrativos.

## 7. Requisitos no funcionales

-   Contraseñas protegidas mediante algoritmos de hash seguros.
-   Sesiones y cookies protegidas.
-   Autorización en el servidor para cada recurso protegido.
-   Aislamiento estricto de datos entre familias.
-   Validación de datos en frontend y backend.
-   Importes monetarios con precisión decimal, nunca `Float`.
-   Diseño responsive.
-   Copias de seguridad periódicas y pruebas de restauración.
-   Auditoría de operaciones importantes.
-   Manejo consistente de fechas y zona horaria.
-   Rendimiento adecuado y compatibilidad con navegadores modernos.

## 8. Arquitectura tecnológica propuesta

Se recomienda una arquitectura de **monolito modular** para la primera
versión. Es más sencilla de construir y mantener que una arquitectura de
microservicios para el alcance actual.

  -----------------------------------------------------------------------
  Capa                    Tecnología propuesta    Responsabilidad
  ----------------------- ----------------------- -----------------------
  Frontend                Next.js + React         Interfaz y navegación.

  Lenguaje                TypeScript              Tipado y
                                                  mantenibilidad.

  Estilos                 Tailwind CSS            Diseño responsive.

  UI                      shadcn/ui               Componentes
                                                  reutilizables.

  Backend                 Next.js API Routes /    Casos de uso y
                          Server Actions          operaciones.

  ORM                     Prisma                  Acceso a datos.

  Base de datos           PostgreSQL              Persistencia
                                                  relacional.

  Autenticación           Auth.js o solución      Identidad y sesiones.
                          validada                

  Validación              Zod                     Validación de entradas.

  Calendario              FullCalendar            Vista por fechas.

  Gráficas                Recharts                Reportes visuales.

  Pruebas API             Postman                 Pruebas de endpoints.

  Diseño                  Figma                   Prototipos.

  Diagramas               diagrams.net / draw.io  Arquitectura y modelo
                                                  de datos.

  Versiones               Git + GitHub            Historial y
                                                  colaboración.
  -----------------------------------------------------------------------

### Capas lógicas

1.  Presentación: páginas, componentes, formularios y vistas.
2.  Aplicación: servicios y casos de uso.
3.  Dominio: reglas financieras, permisos y estados.
4.  Persistencia: Prisma y PostgreSQL.
5.  Integraciones: correo, hosting, backups y monitoreo.

### Módulos del backend

Autenticación, usuarios, familias, membresías, invitaciones, categorías,
movimientos, distribuciones, permisos, solicitudes de eliminación,
consolidación, reportes, calendario y auditoría.

## 9. Modelo de datos

Entidades principales:

  Entidad                        Responsabilidad
  ------------------------------ -------------------------------------------------
  `User`                         Cuenta personal.
  `Family`                       Grupo familiar y configuración.
  `FamilyMember`                 Relación usuario-familia, rol y estado.
  `Category`                     Categorías de ingresos y gastos.
  `Transaction`                  Movimiento individual o compartido.
  `TransactionAllocation`        Distribución opcional.
  `AccessPermission`             Autorización de consulta de datos individuales.
  `TransactionDeletionRequest`   Solicitud y decisión de eliminación.
  `Invitation`                   Invitaciones a la familia.
  `AuditLog`                     Historial de acciones.

### Relaciones principales

-   Una familia tiene muchos integrantes, categorías y movimientos.
-   Un usuario se relaciona con familias mediante `FamilyMember`.
-   Un movimiento pertenece a una familia y tiene un creador.
-   Un movimiento individual tiene propietario; uno compartido no.
-   Un movimiento compartido puede tener cero o varias asignaciones.
-   Un permiso relaciona al propietario de los datos con el usuario
    autorizado.
-   Un movimiento puede tener solicitudes de eliminación históricas.
-   Una familia tiene invitaciones y registros de auditoría.

### Campos importantes de `Transaction`

`familyId`, `createdById`, `ownerUserId`, `categoryId`, `type`, `scope`,
`amount`, `description`, `transactionDate`, `createdAt`, `updatedAt` y
`deletedAt`.

### Enumeraciones

-   `FamilyRole`: `PARENT`, `MEMBER`.
-   `MembershipStatus`: `PENDING`, `ACTIVE`, `INACTIVE`.
-   `TransactionType`: `INCOME`, `EXPENSE`.
-   `TransactionScope`: `INDIVIDUAL`, `SHARED`.
-   `PermissionStatus`: `PENDING`, `APPROVED`, `DENIED`, `REVOKED`.
-   `DeletionRequestStatus`: `PENDING`, `APPROVED`, `REJECTED`,
    `CANCELLED`.
-   `InvitationStatus`: `PENDING`, `ACCEPTED`, `EXPIRED`, `REVOKED`.

El esquema detallado se mantiene en `prisma/schema.prisma`. Este
documento describe el modelo conceptual; el archivo Prisma y sus
migraciones deben ser la fuente de verdad de la implementación.

## 10. Reglas de validación

### Usuarios y familias

-   Correo electrónico único.
-   Contraseñas nunca almacenadas en texto plano.
-   Una membresía por usuario y familia.
-   Solo integrantes activos pueden operar.
-   La familia debe conservar al menos un padre activo.
-   Toda operación comprueba pertenencia a la familia del recurso.

### Movimientos

-   Todo movimiento pertenece a una familia.
-   El creador debe ser miembro activo.
-   El importe debe ser mayor que cero.
-   Tipo y alcance deben ser valores válidos.
-   Movimiento individual: `ownerUserId` obligatorio.
-   Movimiento compartido: `ownerUserId` nulo.
-   El propietario debe pertenecer a la misma familia.
-   La categoría, si existe, debe pertenecer a la familia y coincidir
    con el tipo.
-   Los movimientos eliminados lógicamente se excluyen de reportes y
    calendario activos.

### Distribuciones

-   Solo movimientos compartidos.
-   Distribución opcional.
-   Importes de asignación positivos.
-   Integrantes sin duplicados y pertenecientes a la familia.
-   Si hay asignaciones, la suma coincide exactamente con el movimiento.
-   Guardar movimiento y asignaciones en una transacción.
-   No volver a sumar asignaciones en el consolidado.

### Permisos

-   Propietario, autorizador y usuario autorizado deben estar
    relacionados con la misma familia según el caso.
-   El autorizador es el propietario o un padre activo.
-   No se permite autoautorización.
-   Permiso aprobado registra autorizador y fecha.
-   Permiso revocado o expirado no permite consultas.
-   El backend valida cada consulta protegida.

### Eliminaciones y ediciones

-   La eliminación requiere solicitud.
-   El solicitante debe estar autorizado sobre el movimiento.
-   Un padre activo aprueba normalmente.
-   El solicitante no puede aprobarse a sí mismo.
-   En una familia con un único padre activo, si este solicita la
    eliminación, el propietario puede decidir.
-   Una aprobación ejecuta eliminación lógica y auditoría atómicamente.
-   El creador puede editar si conserva autorización.
-   Las ediciones relevantes quedan auditadas.
-   Los cambios en importes distribuidos conservan la igualdad de
    totales.

## 11. Consolidación financiera

**Balance = Total de ingresos − Total de gastos**

Ejemplo:

  Movimiento             Tipo      Alcance               Importe
  ---------------------- --------- ------------ ----------------
  Salario del padre      Ingreso   Individual         \$1,500.00
  Salario de la madre    Ingreso   Individual         \$1,200.00
  Mesada del hijo        Ingreso   Individual           \$100.00
  Electricidad           Gasto     Compartido            \$80.00
  Supermercado           Gasto     Compartido           \$200.00
  Transporte del padre   Gasto     Individual            \$50.00
  **Total ingresos**                              **\$2,800.00**
  **Total gastos**                                  **\$330.00**
  **Balance**                                     **\$2,470.00**

Si el supermercado de \$200 se distribuye entre varios integrantes, el
consolidado sigue contando solamente \$200. Las asignaciones explican el
reparto, no generan gastos adicionales.

## 12. Seguridad, privacidad y auditoría

### Seguridad

-   Hash de contraseñas con Argon2id o bcrypt.
-   Cookies seguras `HttpOnly`, `Secure` y `SameSite` según el entorno.
-   Validación de entradas en servidor.
-   Autorización en cada endpoint y caso de uso.
-   No confiar en IDs enviados por el cliente sin verificar pertenencia.
-   Limitar intentos de autenticación y operaciones sensibles.
-   Mantener secretos fuera del repositorio.
-   Backups y pruebas de restauración.

### Aislamiento familiar

Toda consulta o modificación debe validar el contexto de familia y la
membresía activa. Conocer el ID de un movimiento nunca debe ser
suficiente para acceder a él.

### Auditoría

Registrar como mínimo creación y edición de movimientos, solicitudes y
decisiones de eliminación, autorizaciones y revocaciones, cambios de
roles y membresías e invitaciones. Cada registro debe identificar actor,
acción, entidad, fecha y detalles no sensibles necesarios.

## 13. Flujos principales

### Registro de movimiento

1.  El usuario inicia sesión y selecciona una familia.
2.  Selecciona ingreso o gasto, alcance, importe, fecha y categoría.
3.  El backend valida membresía y datos.
4.  Si es individual, se establece propietario.
5.  Si es compartido, se permite distribución opcional.
6.  Se guarda el movimiento y las asignaciones atómicamente.
7.  Se actualizan las vistas y reportes autorizados.

### Autorización

1.  Se solicita acceso a movimientos de otro integrante.
2.  El propietario o padre activo revisa.
3.  Se aprueba, deniega o deja pendiente.
4.  Se registra el autorizador.
5.  Las consultas validan el permiso.
6.  Revocar o expirar bloquea el acceso.

### Eliminación

1.  Un usuario autorizado solicita eliminar.
2.  El sistema registra la solicitud.
3.  Un padre activo revisa.
4.  Si el único padre activo es el solicitante, el propietario puede
    decidir.
5.  Se aprueba o rechaza.
6.  Si se aprueba, se establece `deletedAt`.
7.  Se registra la auditoría.

### Consolidación

1.  Se consultan movimientos activos de la familia.
2.  Se excluyen los eliminados lógicamente.
3.  Se suman movimientos originales por tipo.
4.  No se agregan asignaciones otra vez.
5.  Se calculan balance, estadísticas y reportes.
6.  Las vistas individuales aplican permisos.

## 14. Estructura sugerida del proyecto

``` text
FamilyFinance/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── app/
│   ├── components/
│   ├── lib/
│   │   ├── prisma.ts
│   │   ├── auth.ts
│   │   └── validations/
│   ├── services/
│   │   ├── transactions/
│   │   ├── permissions/
│   │   ├── families/
│   │   ├── allocations/
│   │   ├── deletions/
│   │   └── reports/
│   └── types/
├── tests/
├── public/
└── package.json
```

## 15. Pruebas necesarias

### Movimientos

-   Crear ingresos y gastos individuales válidos.
-   Crear movimientos compartidos.
-   Rechazar importes cero o negativos.
-   Rechazar propietario ausente en movimiento individual.
-   Rechazar propietario en movimiento compartido.
-   Rechazar categoría de otra familia.
-   Rechazar creador no perteneciente a la familia.

### Distribución

-   Crear movimiento compartido sin distribución.
-   Aceptar suma exacta.
-   Rechazar suma diferente.
-   Rechazar integrantes duplicados o de otra familia.
-   Rechazar asignaciones en movimientos individuales.
-   Verificar que el consolidado no duplique asignaciones.

### Permisos

-   Probar autorización por propietario y padre activo.
-   Comprobar que padres y miembros sin autorización no consulten
    movimientos ajenos.
-   Comprobar aislamiento entre familias.
-   Verificar revocación y expiración.
-   Rechazar autoautorización.

### Eliminaciones y ediciones

-   Crear y revisar solicitudes.
-   Rechazar autoaprobación.
-   Probar la excepción del padre único.
-   Impedir solicitudes pendientes duplicadas.
-   Verificar eliminación lógica y auditoría.
-   Probar edición autorizada y rechazo de edición no autorizada.
-   Verificar consistencia de asignaciones después de editar importes.

## 16. Diagramas requeridos

Se recomienda mantener diagramas separados:

1.  Arquitectura de alto nivel: usuarios, frontend, backend, base de
    datos e integraciones.
2.  Diagrama entidad-relación: tablas, claves y cardinalidades.
3.  Flujo de movimientos: registro individual, compartido y
    distribución.
4.  Flujo de permisos: solicitud, autorización, consulta y revocación.
5.  Flujo de eliminación: solicitud, revisión, aprobación y eliminación
    lógica.
6.  Diagrama de despliegue: hosting, aplicación, base de datos, correo y
    backups.

Herramienta recomendada: [diagrams.net](https://app.diagrams.net/).

## 17. Plan de desarrollo

### Fase 1 --- Fundamentos

-   Crear repositorio.
-   Configurar Next.js y TypeScript.
-   Configurar PostgreSQL y Prisma.
-   Preparar variables de entorno.
-   Implementar autenticación.

### Fase 2 --- Familias y usuarios

-   Crear familias.
-   Gestionar membresías y roles.
-   Implementar invitaciones.
-   Validar aislamiento familiar.

### Fase 3 --- Movimientos

-   Crear categorías.
-   Registrar ingresos y gastos individuales.
-   Registrar movimientos compartidos.
-   Implementar distribución opcional.
-   Añadir edición y auditoría.

### Fase 4 --- Consolidación y calendario

-   Crear resumen familiar.
-   Implementar balances.
-   Añadir calendario y filtros.

### Fase 5 --- Privacidad y aprobaciones

-   Implementar permisos y revocación.
-   Implementar solicitudes de eliminación.
-   Implementar aprobación y rechazo.

### Fase 6 --- Reportes y calidad

-   Crear reportes y gráficas.
-   Ejecutar pruebas unitarias e integración.
-   Revisar seguridad y privacidad.
-   Probar backups y restauración.

### Fase 7 --- Despliegue

-   Configurar hosting y base de datos de producción.
-   Configurar correo, monitoreo y backups.
-   Ejecutar pruebas de aceptación.

## 18. Criterios de aceptación de la primera versión

La primera versión se considera funcional cuando:

-   Los usuarios pueden iniciar sesión.
-   Se pueden crear familias e incorporar integrantes.
-   Se registran ingresos y gastos individuales y compartidos.
-   Se permite distribuir opcionalmente movimientos compartidos.
-   El consolidado calcula correctamente ingresos, gastos y balance.
-   Las asignaciones no duplican importes.
-   Los movimientos individuales están protegidos por permisos.
-   Propietarios y padres pueden autorizar según las reglas.
-   Las ediciones autorizadas quedan auditadas.
-   Las eliminaciones requieren aprobación y son lógicas.
-   El calendario usa la fecha del movimiento.
-   Ningún usuario accede a información de otra familia.
-   Las pruebas críticas de seguridad, permisos e integridad pasan.

## 19. Puntos técnicos por verificar antes de producción

1.  Confirmar si un usuario puede pertenecer a varias familias desde la
    primera versión.
2.  Definir si los permisos se aplican a todos los movimientos del
    propietario o pueden limitarse por categoría, período o tipo.
3.  Definir la experiencia de usuario al cambiar importes de movimientos
    distribuidos.
4.  Decidir si la auditoría guardará instantáneas de valores anteriores
    y nuevos.
5.  Definir conservación, anonimización y eliminación de datos
    personales.
6.  Implementar restricciones SQL o lógica transaccional para reglas que
    involucren varias tablas.
7.  Evitar decisiones concurrentes inconsistentes sobre permisos y
    solicitudes de eliminación.

## 20. Comandos iniciales de Prisma

Con el proyecto configurado y la variable `DATABASE_URL` definida:

``` bash
npx prisma format
npx prisma migrate dev --name initial_familyfinance
npx prisma generate
```

Las restricciones SQL adicionales deben incorporarse a las migraciones y
revisarse antes de aplicarlas. No se debe ejecutar una migración de
producción sin revisar el SQL generado y contar con un respaldo.

## Conclusión

FamilyFinance combina finanzas individuales, movimientos compartidos y
consolidación familiar, protegiendo la privacidad de cada integrante.
Una arquitectura monolítica modular con Next.js, TypeScript, Prisma y
PostgreSQL ofrece una base adecuada para la primera versión.

Las reglas de permisos, distribución, auditoría y aprobación de
eliminaciones deben implementarse en el backend y reforzarse con
restricciones de base de datos cuando corresponda. Este documento es la
referencia general del producto; el esquema Prisma, las migraciones, los
diagramas y las pruebas deben mantenerse alineados con la
implementación.
