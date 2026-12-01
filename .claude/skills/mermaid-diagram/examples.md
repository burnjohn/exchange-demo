# Mermaid examples for this project

Templates that match `docs/architecture/target-architecture.md`. Copy one and adjust.

## 1. Request flow

```mermaid
sequenceDiagram
    autonumber
    participant SPA as Vue SPA
    participant API as Laravel API
    participant Policy as AccessPolicy
    participant CH as ClickHouse
    participant My as MySQL

    SPA->>API: GET /api/reports/{name} with filters
    API->>API: ActorResolver returns Actor
    API->>Policy: request + actor
    Policy-->>API: permitted query (scoped, columns removed)
    API->>CH: aggregate statistics by id
    CH-->>API: rows
    API->>My: load company names by id
    My-->>API: labels
    API-->>SPA: JSON matching openapi.yaml
```

## 2. Onion layers

```mermaid
flowchart TB
    subgraph Presentation
        ctrl[Controllers, requests, resources]
    end
    subgraph Infrastructure
        ch[ClickHouse statistics store]
        repo[Eloquent repositories]
        actor[ActorResolver implementations]
    end
    subgraph Application
        uc[RunReport, ExportReport, GetCurrentActor]
    end
    subgraph Domain
        dom[Company, Metric, Report, Actor, AccessPolicy]
    end
    ctrl --> uc
    ch --> uc
    repo --> uc
    actor --> uc
    uc --> dom
```

Arrows point toward the layer that is depended on. Infrastructure implements interfaces owned by Application and Domain.

## 3. Persona switch

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant SPA as Vue SPA
    participant API as Laravel API
    participant Res as PersonaSwitcherResolver
    participant Policy as AccessPolicy

    User->>SPA: choose persona and company
    SPA->>API: request with persona and company
    API->>Res: resolve actor
    Res-->>API: Actor(persona, company)
    API->>Policy: authorize query for actor
    Policy-->>API: allowed metrics only
    API-->>SPA: response without forbidden columns
    SPA->>API: GET /api/me
    API-->>SPA: capabilities for the UI
```

## 4. Company and accounts

```mermaid
erDiagram
    COMPANY ||--o| SUPPLY_ACCOUNT : "may have"
    COMPANY ||--o| DEMAND_ACCOUNT : "may have"
    SUPPLY_ACCOUNT ||--o{ ENDPOINT : "owns"
    COMPANY ||--o{ USER : "employs"

    COMPANY {
        int id PK
        string name "display only"
    }
    SUPPLY_ACCOUNT {
        int id PK
        int company_id FK
    }
    DEMAND_ACCOUNT {
        int id PK
        int company_id FK
    }
    ENDPOINT {
        int id PK
        int supply_account_id FK
    }
    USER {
        int id PK
        int company_id FK
        string role
    }
```
