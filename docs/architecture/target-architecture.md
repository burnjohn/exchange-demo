---
status: current
date: 2026-12-02
spec: ../specs/abstract-project-spec.md
---

# Target Architecture

> This document describes the architecture the repository has after the migration (steps R1–R8 of
> [the migration spec](../specs/2026-12-02-migration-to-target-architecture.md)). The legacy code is removed;
> `backend/tests/Architecture/NoLegacyTest.php` and Deptrac keep it that way.

## Three separate parts

The system consists of three independent parts. Each has its own folder, its own container and its own
`AGENTS.md`. They talk to each other only through explicit contracts.

```
┌───────────────┐   HTTP / JSON (versioned API)   ┌────────────────┐   SQL / drivers   ┌──────────────────┐
│   frontend/   │ ──────────────────────────────► │    backend/    │ ────────────────► │    database/     │
│ Vue SPA       │ ◄────────────────────────────── │ Laravel API    │                   │ MySQL: reference │
│ no business   │   OpenAPI contract              │ onion layers   │                   │ ClickHouse: stats│
│ rules         │                                 │                │                   │ schema, seed     │
└───────────────┘                                 └────────────────┘                   └──────────────────┘
```

| Part | Responsibility | Knows about | Does not know about |
|---|---|---|---|
| **frontend/** | Rendering, navigation, filters, persona switcher, charts, design system | The API contract only | Tables, SQL, formulas, permissions logic |
| **backend/** | Business rules, metrics, access, reports, export | Its domain; the database only through repository and store interfaces | How the UI looks |
| **database/** | Schemas, materialized views, dictionaries, seed data, schema tests | Nothing above it | Application code |

**Rules between parts:**

- **The API contract is the only bridge between frontend and backend.** It is described in
  `backend/api/openapi.yaml`. The frontend never builds column expressions or filters by raw field name; it asks
  for a named report with parameters.
- **The database is owned by `database/`.** Schema changes, views, dictionaries and the seed live there, not in
  backend code. The backend depends on the schema through its infrastructure layer only.
- **Each part builds, tests and runs on its own:** `frontend/` with its own `package.json`, `backend/` with its own
  `composer.json`, `database/` as containers plus schema files and the seed.

## Backend: onion architecture

```
            ┌──────────────────────────────────────────────────────────┐
            │ Presentation (HTTP)                                       │
            │  controllers, form requests, API resources, middleware    │
            │  ┌────────────────────────────────────────────────────┐  │
            │  │ Infrastructure                                      │  │
            │  │  ClickHouse statistics store, Eloquent repositories │  │
            │  │  auth / actor resolver, export writers, cache       │  │
            │  │  ┌──────────────────────────────────────────────┐  │  │
            │  │  │ Application                                   │  │  │
            │  │  │  use cases: RunReport, ExportReport,          │  │  │
            │  │  │  LinkCompanyAccounts, GetCurrentActor         │  │  │
            │  │  │  ┌────────────────────────────────────────┐  │  │  │
            │  │  │  │ Domain                                  │  │  │  │
            │  │  │  │  Company, SupplyAccount, DemandAccount  │  │  │  │
            │  │  │  │  Metric, MetricRegistry, Report,        │  │  │  │
            │  │  │  │  Actor, Persona, AccessPolicy,          │  │  │  │
            │  │  │  │  Money, Period, ports (interfaces)      │  │  │  │
            │  │  │  └────────────────────────────────────────┘  │  │  │
            │  │  └──────────────────────────────────────────────┘  │  │
            │  └────────────────────────────────────────────────────┘  │
            └──────────────────────────────────────────────────────────┘
                        dependencies point inward only
```

| Layer | Contains | May depend on | Must not |
|---|---|---|---|
| **Domain** | Entities, value objects, metric definitions, report definitions, access policy, ports (interfaces) | Nothing | Use Laravel, Eloquent, SQL or HTTP |
| **Application** | Use cases that orchestrate the domain; DTOs in and out | Domain | Know about HTTP or a concrete database |
| **Infrastructure** | Implementations of domain ports: ClickHouse store, MySQL repositories, actor resolver, exporters | Domain, Application | Hold business rules |
| **Presentation** | HTTP controllers, request validation, API resources | Application | Call Infrastructure or the database directly |

The layer rules are checked by Deptrac in CI.

### Backend layout

```
backend/
  src/
    Domain/
      Company/        Company, SupplyAccount, DemandAccount, CompanyRepository (port)
      Reporting/      Metric, MetricRegistry, ReportDefinition, ReportQuery, ReportResult, StatisticsStore (port)
      Access/         Actor, Persona, AccessPolicy
      Shared/         Money, Period, Granularity
    Application/
      Reporting/      RunReport, ExportReport
      Company/        LinkCompanyAccounts, SuggestLinks
      Access/         GetCurrentActor
    Infrastructure/
      ClickHouse/     ClickHouseStatisticsStore (compiles metrics to SQL)
      Persistence/    Eloquent models and repositories (MySQL)
      Auth/           ActorResolver implementations (persona switcher, login)
      Export/         CSV and XLSX writers
    Presentation/
      Http/           controllers, requests, resources, middleware
  api/openapi.yaml
  tests/              unit (domain), feature (use cases), contract (API)
```

### Domain concepts

- **Company.** A real business identified by id. It can have a supply account (sells traffic, SSP), a demand
  account (buys traffic, DSP), or both. Names are display data only.
- **Metric.** It is defined once: an expression over base measures (`dspSpend`, `sspSpend`, …), a unit, how it
  aggregates, how it is weighted in totals, and a visibility class:
  - `public`: visible to everyone;
  - `own-side`: visible to the account owner;
  - `exchange-only`: margin, profit, the other side's spend.
- **Report.** A named definition of allowed dimensions, metrics, filters and granularities, and the personas
  that may run it. Totals are recomputed from base measures, so percentages are always weighted.
- **Actor and persona.** Every request runs on behalf of an actor. An actor has a persona (`exchange`, `buyer`,
  `seller`) and, for buyer and seller, the company it acts for.
  - **AccessPolicy** turns a request plus an actor into a permitted query. It scopes the query to the actor's
    company and removes or rejects metrics the persona may not see.
  - The policy runs before any query is built, so a forbidden column never reaches SQL.

### Who the actor is: temporary and permanent

The domain only needs an `Actor`. Where it comes from is an infrastructure detail behind one port,
`ActorResolver`:

| Mode | Resolver | How it works |
|---|---|---|
| **Temporary: persona switcher** | `PersonaSwitcherResolver` | The UI header has a switcher (exchange / buyer / seller, plus a company for buyer and seller). The choice is sent with each request and resolved on the server. It is enabled only in the demo environment. |
| **Permanent: sign-in** | `SessionActorResolver` | Three accounts sign in: an exchange user, a buyer company and a seller company. The actor comes from the session. |

Both resolvers return the same `Actor`, and `AccessPolicy` enforces the same rules for both. Replacing the
switcher with sign-in is a change of one infrastructure binding, not of business code. This is the main reason
the switcher goes through the server instead of hiding columns in the UI.

## Frontend

```
frontend/
  src/
    app/            bootstrap, router, persona switcher / sign-in shell
    design/         tokens and base styles (design system)
    components/     ReportPage, FilterPanel, ReportTable, TrendChart, ShareChart, states
    reports/        one folder per report: config (columns, filters, charts) + thin page
    api/            typed client generated from or checked against openapi.yaml
    stores/         one store per report; URL ⇄ store sync
    access/         current actor and capabilities from the API
```

- **The frontend shows what the API returns.** It holds no formulas and no permission rules; it hides UI
  elements based on capabilities from `GET /api/me`, for convenience only.
- **A report page is configuration** on top of shared components, so adding a report means adding a config file.
- **The persona switcher is a shell component.** Turning it into a sign-in page changes the shell only.

## Database

```
database/
  mysql/          schema (companies, supply and demand accounts, endpoints, users, roles), seed
  clickhouse/     raw statistics table, aggregating materialized views, dictionaries keyed by id
  seed/           synthetic demo data generator: companies on both sides, loss-making ones, renames
  tests/          schema and seed checks (views populated, dictionaries resolve, ids consistent)
```

- **Two stores, two jobs.** MySQL holds reference data that people edit. ClickHouse holds statistics that are
  appended and aggregated. ClickHouse reads reference data from MySQL through dictionaries keyed by id.
- **Ids, not names.** Every relation between statistics and companies is by id, so renaming a company changes
  nothing but a label.
- **The seed is part of the product.** It must contain the cases every rule needs: a company on both sides, a
  renamed company, a loss-making company, and a deal that affects net profit.

## Checks that keep the architecture honest

| Rule | Check |
|---|---|
| Backend layers depend inward only | Deptrac (backend) |
| Frontend talks to the backend only through `api/` | lint rule on imports (frontend) |
| API responses match `openapi.yaml` | contract tests |
| Exchange-only metrics never reach a buyer or seller response | feature tests per persona |
| Every metric resolves for every storage table that has its base measures | domain unit test |
| Numbers on the seed do not change without an approved spec | golden snapshot tests |
| Schema and seed are consistent | `database/tests` |
