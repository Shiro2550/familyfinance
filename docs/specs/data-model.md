# Data model

12 tablas en PostgreSQL, definidas en [`prisma/schema.prisma`](../../prisma/schema.prisma). Los importes son `DECIMAL(12,2)` (nunca `Float`) y se calculan en centavos enteros.

```mermaid
erDiagram
    User ||--o| FamilyMember : "pertenece (máx. 1 familia)"
    Family ||--o{ FamilyMember : tiene
    Family ||--o{ Invitation : envía
    User ||--o{ Invitation : invita
    Family ||--o{ Category : tiene
    Category ||--o{ Category : "grupo → categoría"
    User ||--o{ Category : "personales"
    Family ||--o{ PaymentMethod : tiene
    User ||--o{ PaymentMethod : "personales"
    Family ||--o{ Transaction : tiene
    User ||--o{ Transaction : "registra / es dueño"
    Category |o--o{ Transaction : clasifica
    PaymentMethod |o--o{ Transaction : "se paga con"
    Transaction ||--o{ TransactionAllocation : "se reparte en"
    User ||--o{ TransactionAllocation : "pone su parte"
    Family ||--o{ AccessPermission : tiene
    User ||--o{ AccessPermission : "dueño / recibe / autoriza"
    Transaction ||--o{ TransactionDeletionRequest : "solicitud de borrar"
    User ||--o{ TransactionDeletionRequest : "pide / revisa"
    Family ||--o{ AuditLog : registra
    User |o--o{ AuditLog : "actor"

    User {
        string id PK
        string email UK
        string passwordHash
        enum locale
    }
    Family {
        string id PK
        string name
        string currency
        string timezone
    }
    FamilyMember {
        string id PK
        string familyId FK
        string userId UK
        enum role
        enum status
    }
    Invitation {
        string id PK
        string code UK
        string email
        enum role
        enum status
        datetime expiresAt
    }
    Category {
        string id PK
        string familyId FK
        string ownerUserId FK
        string parentId FK
        string systemKey
        enum type
    }
    PaymentMethod {
        string id PK
        string familyId FK
        string ownerUserId FK
        string systemKey
    }
    Transaction {
        string id PK
        enum type
        enum scope
        decimal amount
        date transactionDate
        string counterparty
        datetime deletedAt
    }
    TransactionAllocation {
        string id PK
        string transactionId FK
        string userId FK
        decimal amount
    }
    AccessPermission {
        string id PK
        string ownerUserId FK
        string granteeUserId FK
        enum status
        bool canViewMovements
        bool canViewReports
        datetime expiresAt
    }
    TransactionDeletionRequest {
        string id PK
        string transactionId FK
        string reason
        enum status
        string reviewedById FK
    }
    AuditLog {
        string id PK
        string action
        string entityType
        json details
    }
    LoginAttempt {
        string id PK
        string email
        string ip
        bool success
    }
```

## Tablas

| Tabla | Qué guarda |
|---|---|
| `User` | Usuarios: nombre, correo único, hash de la contraseña, idioma. |
| `Family` | Familias: nombre, moneda (USD), zona horaria (America/Panama). |
| `FamilyMember` | Quién es de qué familia, con rol (`PARENT`/`MEMBER`) y estado. |
| `Invitation` | Invitaciones con código único, para un correo, con caducidad. |
| `Category` | Categorías en dos niveles; de la familia o personales; `systemKey` para traducir las iniciales. |
| `PaymentMethod` | Métodos de pago de la familia o personales. |
| `Transaction` | Ingresos y gastos: tipo, alcance (`INDIVIDUAL`/`SHARED`), importe, fecha, «para / de quién», borrado lógico. |
| `TransactionAllocation` | El reparto de un compartido: cuánto pone cada integrante (una fila por persona). |
| `AccessPermission` | Permisos para ver movimientos o reportes privados de otro, con estado y caducidad. |
| `TransactionDeletionRequest` | Solicitudes de eliminación y quién las revisó. |
| `AuditLog` | Historial de acciones, con detalles en JSON. |
| `LoginAttempt` | Intentos de inicio de sesión para el límite de 5 por correo / 20 por IP en 15 min. |

## Enumeraciones

`Locale` (es, en, zh) · `FamilyRole` (PARENT, MEMBER) · `MembershipStatus` (PENDING, ACTIVE, INACTIVE) · `TransactionType` (INCOME, EXPENSE) · `TransactionScope` (INDIVIDUAL, SHARED) · `PermissionStatus` (PENDING, APPROVED, DENIED, REVOKED) · `DeletionRequestStatus` (PENDING, APPROVED, REJECTED, CANCELLED) · `InvitationStatus` (PENDING, ACCEPTED, EXPIRED, REVOKED).
