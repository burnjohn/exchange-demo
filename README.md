# AdExchange Workshop: Financial Report (demo template)

> **Demo template** for the AI-assisted engineering workshops (spec-driven development, agent harness, AI review).
> Use it as a starting point: click **Use this template** on GitHub to create your own copy, then follow
> [Quick start](#quick-start). The code is a sandbox. It has no authentication and contains only synthetic data,
> so never deploy it to a public host.

A training sandbox containing a single module from the main project: the **Finance** reports (*Financial Report*,
*Profit by*, *ARPC*, *By company*). The repository has three parts: `frontend/` (Vue SPA), `backend/` (Laravel API
in onion layers) and `database/` (MySQL migrations, ClickHouse SQL, seed). The SPA talks to the API only through
`/api/v1`. There is no authentication (a persona switcher stands in for it), and the data is synthetic.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | PHP 8.4, Laravel 12, `the-tinderbox/clickhouse-builder` + `smi2/phpclickhouse` (ClickHouse query builder and client), `maatwebsite/excel` (export) |
| Frontend | Vue 2.7 (Options API), Vue Router 3, Pinia 2, Bootstrap 3.3 + bootstrap-vue, vue-google-charts, vue-multiselect, Vite 5, Sass |
| Reference data | MySQL 8.0 (companies, endpoints, managers) |
| Statistics | ClickHouse 24.8 (raw table, aggregating materialized views, dictionaries that read from MySQL) |
| Infrastructure | Docker Compose: `backend` (`php:8.4-fpm`, Xdebug installed, disabled), `frontend` (`node:20-alpine`, Vite dev server, mounts only `frontend/`), `web` (`nginx:1.27-alpine` on :8080: `/api` to php-fpm, the rest to the frontend), `mysql:8.0`, `clickhouse/clickhouse-server:24.8` |
| Quality | PHPUnit 11 (feature tests against a real ClickHouse), PHPStan / Larastan level 5 with a baseline, Laravel Pint |
| CI | GitLab CI (`.gitlab-ci.yml`): Pint, PHPStan, PHPUnit with MySQL and ClickHouse service containers |

## Quick start

Requirements: Docker Desktop (or Docker Engine + Compose v2) with **at least 4 GB of RAM** for containers, `make`, and free
ports 8080, 5173, 33306 and 18123.

```bash
git clone <your-copy-of-this-repo> exchange-workshop
cd exchange-workshop
make up          # builds images, installs dependencies, runs migrations, seeds ~14 months of statistics
make logs        # follow the first start (a few minutes)
```

Open http://localhost:8080 → **Finance → Financial Report**. Check the setup with `make test`, or everything with `scripts/verify.sh --full`.

### Troubleshooting

| Symptom | Fix |
|---|---|
| A port is already in use | Stop the other service, or change the published ports in `docker-compose.yml` |
| Empty report right after the first start | Seeding is still running: wait for it in `make logs` |
| Company names are missing in the report | ClickHouse dictionaries refresh from MySQL within about a minute (LIFETIME) |
| Broken data after experiments | `make fresh` recreates both databases and regenerates the demo data |
| Start from scratch | `make down`, then `docker compose down -v` to drop volumes, then `make up` |

## Running

Only Docker is required.

```bash
make up            # or: docker compose up -d --build
```

First start: building the PHP image, `composer install`, `npm install`, migrations, the ClickHouse schema and demo data
(about 14 months of statistics). This takes a few minutes; you can follow progress with `make logs`.

| What | Where |
|---|---|
| UI | http://localhost:8080 |
| API | http://localhost:8080/api/v1/... ([contract](backend/api/openapi.yaml)) |
| Vite dev server (HMR) | http://localhost:5173 |
| MySQL | localhost:33306, `workshop` / `secret` |
| ClickHouse HTTP | http://localhost:18123, `workshop` / `secret` |

Other commands:

```bash
make test      # PHPUnit (code suites, then Golden), separate workshop_test databases (does not touch demo data)
make fresh     # recreate the databases and regenerate demo data
make lint      # Pint
make stan      # PHPStan (Larastan)
make shell     # bash in the PHP container
make build     # production frontend build
scripts/verify.sh --full   # Pint, PHPStan, Deptrac, all tests, frontend tests and build
```

Xdebug is installed but disabled: set `XDEBUG_MODE=debug` in `.env` and run `docker compose up -d backend`.
In PhpStorm, configure a server with the path mapping `<project>/backend → /var/www/backend`.

## Architecture

```
Vue 2 SPA ──► Laravel (/api/v1/*) ──► ClickHouse: platform_statistics + materialized views
                    │                        │ dictGet('sa_ssp_account', ...)
                    └──► MySQL ◄─────────────┘  ClickHouse dictionaries read reference data from MySQL
```

- **MySQL**: reference data. Companies (`companies`), their supply and demand accounts (`ssp_companies`,
  `dsp_companies`) with the links between them (`company_links`), endpoints (`ssp_settings`, `dsp_settings`),
  managers (`users`).
- **ClickHouse**: statistics. The raw `platform_statistics` table and aggregating materialized views
  (`monthly_*`, `yearly_*`, `endpoints_hourly_*`, `platform_statistics_profit_history`).
  Company names, managers, priorities and statuses are resolved at query time via dictionaries
  (`database/clickhouse/01_dictionaries.sql`), which ClickHouse loads from MySQL on its own.
  After you edit reference data in MySQL, the report picks up the changes within a minute (the dictionary LIFETIME).

### Request flow

1. `frontend/src/reports/*.js` (one config per report) build a request; `frontend/src/api/` sends it as
   `POST /api/v1/reports/{name}` with the persona headers.
2. `backend/src/Presentation` validates it against the named `ReportDefinition` (allow-list, else 422) and calls the
   `RunReport` use case (`backend/src/Application`), which scopes it to the actor and strips what the persona may not see.
3. `backend/src/Infrastructure/ClickHouse`: `TableSelector` picks the statistics table, the `PlatformStatistics*`
   models turn logical columns (`dspCompanyName`, `netProfit`, ...) into ClickHouse expressions (metrics come from
   the domain `MetricRegistry` via `MetricCompiler`), `Models/Builder.php` substitutes them.
4. `StatisticGroupedByDateTransformer` pivots rows into per-period columns (`2026-05__profit`) and computes
   totals, averages and percentages. `/export` runs the same use case.

To see the resulting SQL: `Log::info($builder->toSql())` in `PlatformStatisticRepository::getStatistics()`.
Layers and rules: [docs/architecture/target-architecture.md](docs/architecture/target-architecture.md).

### Differences from the main project

- No authentication: the persona (exchange, buyer, seller) and company come from the `X-Persona` / `X-Company-Id`
  headers, honoured only while `DEMO_PERSONA_SWITCHER` is on (the demo stack). Without them the API answers 401.
- Reference-data endpoints (companies, managers, countries) are cut down to the minimum the filters need.
- ClickHouse dictionaries are created via DDL in the ClickHouse database rather than XML configs. This lets tests
  get their own pair of `workshop_test` databases.
- `yearly_platform_statistics` reads `platform_statistics` directly: ClickHouse 24.x does not trigger
  a materialized view on top of another materialized view.
- The `appProvider` and `trafficTypes` filters, which depend on other modules, have been removed from
  `PlatformStatisticRepository`.
- The name-keyed dictionaries `sa_ssp_company` / `sa_dsp_company` still exist next to the id-keyed
  `sa_company` / `sa_*_account`: the settings tables reference their account by name.

## Tests

Suites (`backend/phpunit.xml`): `Unit`, `Feature`, `Contract` (against `openapi.yaml`), `Architecture` (layout,
Deptrac, `NoLegacyTest`), `Database` (`database/tests`) and `Golden` (snapshots of the numbers; run on their own).
`backend/tests/Feature/*` hit a real ClickHouse instance. The `tests/Concerns/InteractsWithClickHouse.php` trait
recreates the test database once and clears the statistics before each test. First create the
reference data with factories, then call `insertStatistics([...])`: the method reloads the dictionaries
and inserts the rows. MySQL is cleaned with `DatabaseTruncation` rather than transactions, because
ClickHouse reads MySQL over its own connection and cannot see uncommitted data.

## CI

`.gitlab-ci.yml` runs on pushes to `main`/`dev` and on merge requests: `pint --test` and PHPStan first, then
PHPUnit against MySQL and ClickHouse service containers. PHPStan runs at level 5; the few errors that came from the
code ported from the main project are recorded in `backend/phpstan-baseline.neon`, so only new errors fail the
pipeline. The baseline only shrinks: fix an error and remove its entry.
