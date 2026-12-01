# Mermaid Diagram Examples

Ready-to-use templates for the Exchange Financial Reporting project: Vue SPA, Laravel API (onion layers),
MySQL reference data, ClickHouse statistics. Sources: `docs/architecture/target-architecture.md`,
`docs/specs/abstract-project-spec.md`, `docs/product/personas.md`.

Names such as `RunReport`, `AccessPolicy`, `MetricRegistry`, `ActorResolver` are the target architecture's;
the legacy request flow (section 12) shows what exists today.

---

## 1. Flowchart: three parts and their contracts

```mermaid
flowchart LR
    subgraph FE[frontend: Vue SPA]
        UI[Report pages, filters, charts]
        SW[Persona switcher]
    end
    subgraph BE[backend: Laravel API]
        API[Versioned JSON API]
    end
    subgraph DB[database]
        MY[(MySQL: reference data)]
        CH[(ClickHouse: statistics)]
    end

    UI -->|HTTP JSON, openapi.yaml| API
    SW -->|persona and company hint| API
    API -->|repositories| MY
    API -->|statistics store| CH
    CH -.->|dictionaries keyed by id| MY
```

---

## 2. Sequence: report request from SPA to ClickHouse

```mermaid
sequenceDiagram
    actor User
    participant SPA as Vue SPA
    participant C as ReportController
    participant UC as RunReport use case
    participant AR as ActorResolver
    participant AP as AccessPolicy
    participant ST as ClickHouseStatisticsStore
    participant CH as ClickHouse

    User->>SPA: Open report URL (state in query string)
    SPA->>C: POST /api/v1/reports/financial (report, metrics, period)
    C->>C: Validate with Form Request
    C->>UC: RunReportInput DTO
    UC->>AR: current()
    AR-->>UC: Actor (persona, company)
    UC->>AP: authorize(actor, request)
    alt Metric not allowed for persona
        AP-->>UC: MetricNotAllowed
        UC-->>C: error
        C-->>SPA: 403
    else Allowed
        AP-->>UC: ReportQuery scoped to actor
        UC->>ST: run(query)
        ST->>CH: SELECT ... GROUP BY ...
        CH-->>ST: rows
        ST-->>UC: ReportResult (weighted totals)
        UC-->>C: RunReportOutput DTO
        C-->>SPA: 200 JSON (allowed columns only)
    end
    SPA-->>User: Table and charts
```

---

## 3. Flowchart: onion layers and the dependency rule

```mermaid
flowchart TB
    subgraph PRES[Presentation]
        CTRL[Controllers, Form Requests, Resources, middleware]
    end
    subgraph INFRA[Infrastructure]
        CHS[ClickHouseStatisticsStore]
        REPO[Eloquent repositories]
        RES[ActorResolver adapters]
        EXP[CSV and XLSX writers]
    end
    subgraph APP[Application]
        UCS[RunReport, ExportReport, LinkCompanyAccounts, GetCurrentActor]
    end
    subgraph DOM[Domain]
        ENT[Company, Metric, MetricRegistry, Report, Actor, AccessPolicy]
        PORTS[Ports: StatisticsStore, CompanyRepository, ActorResolver]
    end

    CTRL --> UCS
    UCS --> ENT
    UCS --> PORTS
    CHS -.->|implements| PORTS
    REPO -.->|implements| PORTS
    RES -.->|implements| PORTS
    EXP -.->|implements| PORTS
    INFRA --> DOM
    INFRA --> APP
```

Solid arrows are "depends on"; dashed arrows are "implements". Nothing points from Domain outward. Deptrac
checks this in CI.

---

## 4. Sequence: persona switch (temporary mode)

```mermaid
sequenceDiagram
    actor User
    participant SW as Header switcher
    participant SPA as Vue SPA
    participant MW as Actor middleware
    participant PR as PersonaSwitcherResolver
    participant CR as CompanyRepository
    participant API as Use case and AccessPolicy

    User->>SW: Choose Buyer, company 42
    SW->>SPA: Store persona and company, show in header
    SPA->>MW: Request with persona and company hint
    MW->>PR: current()
    alt Switcher disabled (not demo env)
        PR-->>MW: UnauthenticatedActor
        MW-->>SPA: 401
    else Switcher enabled (demo env)
        PR->>CR: findById(42)
        CR-->>PR: Company
        PR-->>MW: Actor(buyer, company 42)
        MW->>API: Run with this actor
        API-->>SPA: Own purchases only, no profit or margin
    end
```

Sign-in replaces `PersonaSwitcherResolver` with `SessionActorResolver` by one binding; the rest of the
sequence is identical.

---

## 5. Sequence: sign-in with session (permanent mode)

```mermaid
sequenceDiagram
    actor User
    participant SPA as Vue SPA
    participant API as Laravel API
    participant S as Session store

    SPA->>API: GET /sanctum/csrf-cookie
    API-->>SPA: XSRF-TOKEN cookie
    User->>SPA: Enter credentials
    SPA->>API: POST /login (X-XSRF-TOKEN)
    API->>S: Regenerate session id
    API-->>SPA: 204 and session cookie
    SPA->>API: GET /api/me
    API-->>SPA: Actor and capabilities
```

---

## 6. ER diagram: company and accounts (MySQL)

```mermaid
erDiagram
    COMPANY ||--o| SUPPLY_ACCOUNT : "has (seller side)"
    COMPANY ||--o| DEMAND_ACCOUNT : "has (buyer side)"
    SUPPLY_ACCOUNT ||--|{ ENDPOINT : exposes
    DEMAND_ACCOUNT ||--|{ ENDPOINT : exposes
    USER ||--o{ SUPPLY_ACCOUNT : manages
    USER ||--o{ DEMAND_ACCOUNT : manages

    COMPANY {
        bigint id PK
        string display_name "label only, may be renamed"
    }
    SUPPLY_ACCOUNT {
        bigint id PK
        bigint company_id FK
        bigint manager_id FK
        string status
        string priority
    }
    DEMAND_ACCOUNT {
        bigint id PK
        bigint company_id FK
        bigint manager_id FK
        string status
        string priority
    }
    ENDPOINT {
        bigint id PK
        bigint account_id FK
        string region
        string protocol
    }
    USER {
        bigint id PK
        string name
        string role "exchange, am, bizdev"
    }
```

`status` and `priority` belong to the account (side), not to the company (CMP-04). A company with both
accounts is one row in the *by company* report.

---

## 7. Flowchart: how an exchange-only metric is kept from a buyer

```mermaid
flowchart TD
    A([Request with metrics]) --> B[Resolve Actor]
    B --> C{Persona}
    C -->|exchange| D[All metrics allowed]
    C -->|buyer or seller| E{Any metric exchange-only?}
    E -->|Yes| F[Reject: 403 MetricNotAllowed]
    E -->|No| G[Scope query to actor company]
    D --> H[Compile metrics to SQL]
    G --> H
    H --> I[(ClickHouse)]
    I --> J[Weighted totals in domain]
    J --> K([Response])
```

The policy runs before SQL is compiled, so a forbidden column never reaches ClickHouse.

---

## 8. Class diagram: reporting domain

```mermaid
classDiagram
    class Metric {
        +MetricId id
        +Expression expression
        +Aggregation aggregation
        +Visibility visibility
        +visibleTo(Persona) bool
    }
    class MetricRegistry {
        +get(MetricId) Metric
        +all() Metric[]
    }
    class ReportDefinition {
        +string name
        +dimensions() string[]
        +metrics() MetricId[]
        +allowedPersonas() Persona[]
    }
    class Actor {
        +Persona persona
        +companyScope() CompanyScope
    }
    class AccessPolicy {
        +authorize(Actor, ReportRequest) ReportQuery
    }
    class StatisticsStore {
        <<interface>>
        +run(ReportQuery) ReportResult
    }
    class ClickHouseStatisticsStore

    MetricRegistry o-- Metric
    ReportDefinition --> MetricRegistry
    AccessPolicy ..> Actor
    AccessPolicy ..> ReportDefinition
    ClickHouseStatisticsStore ..|> StatisticsStore
```

---

## 9. State diagram: company link between accounts

```mermaid
stateDiagram-v2
    [*] --> Unlinked
    Unlinked --> Suggested : name match suggests a link
    Suggested --> Linked : person confirms
    Suggested --> Unlinked : person rejects
    Linked --> Unlinked : person unlinks
    Linked --> [*]
```

Links are stored explicitly and confirmed by a person; name matching only suggests (CMP-02).

---

## 10. Flowchart: statistics data path in ClickHouse

```mermaid
flowchart LR
    RAW[(platform_statistics raw)] --> MV1[monthly materialized view]
    RAW --> MV2[yearly materialized view]
    RAW --> MV3[endpoints hourly view]
    RAW --> MV4[profit history view]
    MYSQL[(MySQL reference data)] -.->|dictionary, LIFETIME refresh| DICT[dictionaries by id]
    DICT -.->|dictGet at query time| RAW
    MV1 --> Q[Store picks the table that has the needed measures]
    MV2 --> Q
    MV3 --> Q
    MV4 --> Q
    RAW --> Q
```

Company names resolve through dictionaries at query time, so a rename changes only the label.

---

## 11. Flowchart: CI checks

```mermaid
flowchart LR
    PR([Merge request]) --> L[Pint]
    PR --> S[PHPStan]
    PR --> D[Deptrac layers]
    L --> T[PHPUnit with MySQL and ClickHouse]
    S --> T
    D --> T
    T --> G[Golden snapshots on seed]
    G --> OK([Green])
```

---

## 12. Flowchart: legacy request flow (today's code)

```mermaid
flowchart TD
    V[Vue view collects filters] --> SVC[JS StatisticService]
    SVC -->|POST /web-api/finance/financial-report| FC[FinancialReportController]
    FC --> RQ[QueryFiltersRequest to QueryFiltersDTO]
    RQ --> ST[StatisticService]
    ST --> PR[PlatformStatisticRepository]
    PR --> M[PlatformStatistics models: mappedColumns]
    M --> B[Builder substitutes columns]
    B --> CH[(ClickHouse)]
    CH --> TR[StatisticGroupedByDateTransformer]
    TR --> FC
```

Legacy: the client names columns and filter fields, and there is no actor or access check. See the
onion-architecture skill for where each piece belongs in the target.

---

## 13. Gantt: example delivery plan for the first demo

```mermaid
gantt
    dateFormat YYYY-MM-DD
    title First demo (illustrative dates)
    section Foundation
        Layer rules and Deptrac        :a1, 2026-12-07, 3d
        Seed with the required cases   :a2, 2026-12-07, 4d
    section Access
        Actor, AccessPolicy, switcher  :b1, after a1, 4d
        Persona leak tests             :b2, after b1, 2d
    section Reports
        Financial report on new stack  :c1, after b1, 5d
        By company report             :c2, after c1, 4d
```

---

## Notes for this project

- Name nodes with domain words (`AccessPolicy`, `RunReport`), not file names, unless the diagram is about
  legacy code.
- Keep one idea per diagram: layers (3), a request (2), a persona flow (4, 5), data (6, 10).
- Mark exchange-only data explicitly when a diagram shows a response to buyer or seller.
