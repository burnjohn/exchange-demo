---
status: current
date: 2026-12-03
spec: ../../../docs/specs/abstract-project-spec.md
---

# Backend architecture

The `backend/` part is the Laravel API behind the UI: business rules, metrics, access, reports and export. Code
lives in `backend/src` (namespace `Exchange\`) in onion layers. How the backend sits between the UI and the
database, and the checks that keep the three parts apart: [target architecture](../../../docs/architecture/target-architecture.md).
The HTTP contract: [`../../api/openapi.yaml`](../../api/openapi.yaml), explained in
[api-contract.md](../../../docs/architecture/api-contract.md). Rules for agents and how a request flows through
the code: [`../../AGENTS.md`](../../AGENTS.md).

## Onion layers

```
            ┌──────────────────────────────────────────────────────────┐
            │ Presentation (HTTP)                                       │
            │  controllers, form requests, middleware                   │
            │  ┌────────────────────────────────────────────────────┐  │
            │  │ Infrastructure                                      │  │
            │  │  ClickHouse statistics store, Eloquent repositories │  │
            │  │  actor resolver, export writers, console commands   │  │
            │  │  ┌──────────────────────────────────────────────┐  │  │
            │  │  │ Application                                   │  │  │
            │  │  │  use cases: RunReport, ExportReport,          │  │  │
            │  │  │  LinkCompanyAccounts, GetCurrentActor, …      │  │  │
            │  │  │  ┌────────────────────────────────────────┐  │  │  │
            │  │  │  │ Domain                                  │  │  │  │
            │  │  │  │  Company, SupplyAccount, DemandAccount  │  │  │  │
            │  │  │  │  Metric, MetricRegistry, Report…,       │  │  │  │
            │  │  │  │  Actor, Persona, AccessPolicy,          │  │  │  │
            │  │  │  │  ports (interfaces)                     │  │  │  │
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
| **Infrastructure** | Implementations of domain ports: ClickHouse store, MySQL repositories, actor resolver, exporters | Domain, Application, the framework | Hold business rules |
| **Presentation** | HTTP controllers, request validation, middleware | Application (and Domain types, see below), the framework | Call Infrastructure or the database directly |

Deptrac checks these rules ([`../../deptrac.yaml`](../../deptrac.yaml), no baseline). Ports declared in the
domain are bound to their implementations in service providers in `Infrastructure` (for example
`StatisticsStore` → `ClickHouseStatisticsStore` in `Infrastructure/Auth/ApiServiceProvider.php`,
`CompanyRepository` → `CompanyDatabaseRepository` in `Infrastructure/Persistence/CompanyServiceProvider.php`).

> **Target vs now.** The target lets Presentation depend on Application only; `deptrac.yaml` today also allows
> Presentation → Domain (controllers use domain types such as `Actor`).

## Layout

`backend/src` as it is in the code. A **target** mark means the target architecture names it but the code does not
have it yet.

| Folder | What is there now | Target, not in the code yet |
|---|---|---|
| `Domain/Company/` | `Company`, `SupplyAccount`, `DemandAccount`, `CompanyLink`, `LinkSuggestion`, `NameSimilarity`, port `CompanyRepository`, errors | — |
| `Domain/Reporting/` | `Traffic` (funnel steps per side, weekday counts, top 8 + Other, top-5 per month, device names), `Metric`, `MetricRegistry` (every metric formula), `Measure`, `MetricVisibility`, `ReportDefinition`, `ReportCatalog`, `ReportRequest`, `ReportScope`, `StatisticsTable`, port `StatisticsStore`, errors | `ReportQuery` (today `ReportRequest`) |
| `Domain/Reporting/Reports/` | The named reports: `FinancialOverview`, `ProfitBy`, `Arpc`, `ByCompany`, `PlatformStatistics`; the internal `TrafficStatistics` (not in `ReportCatalog`) | — |
| `Domain/Access/` | `Actor`, `Persona`, `AccessPolicy`, ports `ActorResolver` and `CompanyDirectory` | — |
| `Domain/Shared/` | `PassThroughIds` (hard-coded ids, see `../../AGENTS.md` → Rules) | **target:** `Money`, `Period`, `Granularity` |
| `Application/Reporting/` | `RunReport`, `ExportReport`, `RunTraffic`, `ReportResult`, port `ReportExporter` | — |
| `Application/Company/` | `LinkCompanyAccounts`, `SuggestLinks`, `ListCompanyLinks`, `RenameCompany` | — |
| `Application/Access/` | `GetCurrentActor`, `DescribeActor` | — |
| `Application/Reference/` | `GetReference`, port `ReferenceData` (filter lists, including `device-types`) | not in the target layout |
| `Infrastructure/ClickHouse/` | `ClickHouseStatisticsStore`, `MetricCompiler`, `TableSelector`, `PlatformStatisticRepository`, `StatisticGroupedByDateTransformer`, `Models/` (one model per statistics table + `Builder`), `Query/` | — |
| `Infrastructure/Persistence/` | Eloquent models and enums (MySQL), `CompanyDatabaseRepository`, `ReferenceDataRepository`, `ReferenceCompanyDirectory` | — |
| `Infrastructure/Auth/` | `PersonaSwitcherResolver`, `ApiServiceProvider` | **target:** `SessionActorResolver` (sign-in) |
| `Infrastructure/Export/` | `SpreadsheetReportExporter` (CSV and XLSX) | — |
| `Infrastructure/Console/` | `workshop:setup`, `clickhouse:install` | not in the target layout |
| `Presentation/Http/` | `Controllers/` (reports, companies, reference, me), `Requests/`, `Middleware/RequireActor` | **target:** API resources |

Next to `src/`: [`api/openapi.yaml`](../../api/openapi.yaml) (the contract), `routes/api-v1.php` (every route is
under `/api/v1`), `config/`, `tests/`.

## Domain concepts

- **Company.** A real business identified by id. It can have a supply account (sells traffic, SSP), a demand
  account (buys traffic, DSP), or both. Names are display data only. How accounts and companies are stored:
  [database data model](../../../database/docs/architecture/data-model.md).
- **Metric.** It is defined once in `MetricRegistry`: an expression over base measures (`dspSpend`, `sspSpend`,
  …), a unit, how it aggregates, how it is weighted in totals, and a visibility class
  (`MetricVisibility`):
  - `everyone`: visible to every persona;
  - `buyer-side`: the buyer's own spend, visible to the buyer and the exchange;
  - `seller-side`: the seller's own payout, visible to the seller and the exchange;
  - `exchange-only`: profit, margin, share, SWYM and anything that reveals them.

  Earlier target docs called these `public`, `own-side` and `exchange-only`; the names above are the ones in the code.

  `MetricCompiler` compiles it for each statistics table; `TableSelector` picks the table and routes a metric a
  table lacks to the next capable one.
- **Report.** A named definition of allowed dimensions, metrics, filters and granularities, and the personas
  that may run it. Totals are recomputed from base measures, so percentages are weighted.
- **Actor and persona.** Every request runs on behalf of an actor. An actor has a persona (`exchange`, `buyer`,
  `seller`) and, for buyer and seller, the company it acts for.
  - **AccessPolicy** turns a request plus an actor into a permitted query. It scopes the query to the actor's
    company and removes or rejects metrics the persona may not see.
  - The policy runs before any query is built, so a forbidden column never reaches SQL.

- **Traffic report.** `POST /api/v1/reports/traffic` is its own endpoint (`TrafficController` -> `RunTraffic`), not
  a named report: the response is a funnel, an hour-by-weekday heatmap, countries and device types, and for the
  exchange a 12-month concentration card.
  - It reads `StatisticsStore` with the internal `TrafficStatistics` definition, whose allow-listed dimensions
    `weekday`, `hour`, `country` and `deviceType` have fixed expressions. No request string reaches SQL.
  - The table is pinned to raw `platform_statistics`: only it has the hour together with `wins`, `requests`,
    `bids`, `country` and `deviceType`.
  - `wins` is a registry count (`everyone`); the rates are not metrics, the API returns sums and the UI divides.
  - The scope comes from the actor. A buyer or seller sending `companyId`, `side` or `managerId` gets 422. The
    concentration part is exchange-only and absent for the other personas.
  - The money is `netProfit`, `dspSpend` or `sspSpend` by persona; the `margin` of the card is the registry one
    and equals by-company for the same month.

Who sees what, in product terms: [personas](../../../docs/product/personas.md).

## Who the actor is: temporary and permanent

The domain only needs an `Actor`. Where it comes from is an infrastructure detail behind one port,
`ActorResolver`:

| Mode | Resolver | How it works | Now |
|---|---|---|---|
| **Temporary: persona switcher** | `PersonaSwitcherResolver` | The UI header has a switcher (exchange / buyer / seller, plus a company for buyer and seller). The choice is sent with each request (`X-Persona`, `X-Company-Id`) and resolved on the server. Enabled only while `DEMO_PERSONA_SWITCHER=true`. | in the code |
| **Permanent: sign-in** | `SessionActorResolver` | Three accounts sign in: an exchange user, a buyer company and a seller company. The actor comes from the session. | **target** |

Both resolvers return the same `Actor`, and `AccessPolicy` enforces the same rules for both. Replacing the
switcher with sign-in is a change of one infrastructure binding, not of business code. This is why the switcher
goes through the server instead of hiding columns in the UI.

## Checks

| Rule | Check |
|---|---|
| Layers depend inward only | Deptrac (`tests/Architecture/DeptracViolationTest.php` also proves it fails on a violation) |
| No legacy code, routes only under `/api/v1`, no metric expression outside the registry | `tests/Architecture/NoLegacyTest.php` |
| API responses match `openapi.yaml` | `tests/Contract/` |
| Exchange-only metrics never reach a buyer or seller | `tests/Feature/Access/` |
| Every metric resolves for every table that has its base measures | `tests/Unit/Domain/Reporting/MetricRegistryTest.php`, `tests/Feature/ClickHouse/MetricParityTest.php` |
| Numbers on the seed do not change without an approved spec | `tests/Golden/` |

Commands and suites: [`../../AGENTS.md`](../../AGENTS.md) → Tests.
