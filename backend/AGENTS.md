# AGENTS.md — backend (Laravel API, onion layers)

The API behind the SPA: reports on what sellers sold, what buyers bought and what the exchange earned. Code lives in
`backend/src` (namespace `Exchange\`) in four layers; the rules are in
[docs/architecture/overview.md](docs/architecture/overview.md) and are enforced by Deptrac
(`backend/deptrac.yaml`, no baseline). The HTTP contract is [openapi.yaml](api/openapi.yaml), described in
[api-contract.md](../docs/architecture/api-contract.md).

**Every document about this part** (its own `docs/` and the shared specs, plans and product docs it relies on) is
listed in [README.md → Documents about this module](README.md#documents-about-this-module).

Skills: `onion-architecture`, `laravel-best-practices`, `clickhouse-best-practices`, `security`, and
`phpunit-testing` for tests.

## Layers

| Layer | Folder | What lives there |
|---|---|---|
| Domain | `src/Domain` | `MetricRegistry` (every metric formula), `ReportDefinition` + the named reports, `Actor`/`Persona`/`AccessPolicy`, `Company`; ports (`StatisticsStore`, `CompanyRepository`). No Laravel, no SQL. |
| Application | `src/Application` | Use cases: `RunReport`, `ExportReport`, `GetCurrentActor`, `LinkCompanyAccounts`, `SuggestLinks`, `RenameCompany`, reference lists. |
| Infrastructure | `src/Infrastructure` | `ClickHouse/` (query engine, `MetricCompiler`, `TableSelector`, `ClickHouseStatisticsStore`), `Persistence/` (Eloquent models, repositories), `Export/` (spreadsheet), `Auth/` (persona switcher), `Console/` (artisan). |
| Presentation | `src/Presentation` | Controllers, FormRequests, API resources under `/api/v1`. Calls use cases only. |

## How a request flows

1. `POST /api/v1/reports/{name}` → `ReportHttpRequest` validates dimensions, metrics, filters and date group against
   the named `ReportDefinition` (allow-list, else 422).
2. Middleware resolves the `Actor` (persona and company); `RunReport` scopes the request to the actor's own company
   and strips what the persona may not see.
3. `ClickHouseStatisticsStore` hands the request to the query engine: `TableSelector` picks the statistics table,
   `Models/PlatformStatistics*` take metric expressions from `MetricCompiler` (which reads the registry),
   `Models/Builder` substitutes them, `PlatformStatisticRepository` runs the query and
   `StatisticGroupedByDateTransformer` pivots rows into per-period columns with weighted totals.
4. `/export` runs the same use case and writes the same rows and columns.

To see the SQL, add `Log::info($builder->toSql())` in `PlatformStatisticRepository::getStatistics()`.

## Rules for this part

- **One formula per metric, in the registry.** Metric expressions live in `Domain/Reporting` (the registry) and are
  compiled per table by `Infrastructure/ClickHouse/MetricCompiler`. The five `PlatformStatistics*` models carry
  none (`MetricParityTest`, `NoLegacyTest`). Monthly and yearly impressions still differ from the raw table
  (unpaid inventory); `MetricParityTest` characterises it.
- **The table choice must not change the result.** `TableSelector` routes a metric a table lacks to the next
  capable table, or answers 422 (`MetricNotAvailable`).
- **No client strings in SQL.** Names come from the report definition; ids, not names, identify companies.
- **Margin stays inside the exchange.** The actor decides the scope and the visible columns, never a request filter.
- **Hard-coded ids** (`Domain/Shared/PassThroughIds`: dsp `[7504, 8562, 8563, 1891]`, ssp `[2598, 8299, 8300]`) are
  business rules with unknown meaning. Do not remove or extend them without a decision.
- **Total row:** `marginAverage` and `shareAverage` are averages of percentages today (transformer). That is a
  known bug with its own spec, not something to fix in passing.
- **No legacy namespaces.** `NoLegacyTest` fails on `Modules\`, `App\`, a route outside `/api/v1`, a `columns`
  request key or a metric expression outside the registry.

## Tests

`vendor/bin/phpunit` suites: `Unit`, `Feature`, `Contract` (against `openapi.yaml`), `Architecture` (layout,
Deptrac, no legacy), `Golden` (snapshots of the numbers), `Database` (`../database/tests`). `Golden` runs on its own:
it shares ClickHouse with the other suites. Use `tests/Concerns/InteractsWithClickHouse.php`: create reference data
with factories, then call `insertStatistics([...])`.

Narrow check: `docker compose exec -T backend php artisan test --compact --filter=<Name>`. The whole thing:
`scripts/verify.sh --scope backend` (Pint, PHPStan level 5, Deptrac, tests).
