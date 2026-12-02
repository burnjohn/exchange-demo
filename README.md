# AdExchange Workshop: Financial Report (demo template)

> **Demo template** for the AI-assisted engineering workshops (spec-driven development, agent harness, AI review).
> Use it as a starting point: click **Use this template** on GitHub to create your own copy, then follow
> [Quick start](#quick-start). The code is a sandbox. It has no authentication and contains only synthetic data,
> so never deploy it to a public host.

A training sandbox containing a single module from the main project: the **Finance → Financial Report** page
(tabs *Financial Report*, *Profit by*, *ARPC*). The module code was ported from the main repository almost
unchanged. There is no authentication, and the data is synthetic.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | PHP 8.4, Laravel 12, `the-tinderbox/clickhouse-builder` + `smi2/phpclickhouse` (ClickHouse query builder and client), `maatwebsite/excel` (export) |
| Frontend | Vue 2.7 (Options API), Vue Router 3, Pinia 2, Bootstrap 3.3 + bootstrap-vue, vue-google-charts, vue-multiselect, Vite 5, Sass |
| Reference data | MySQL 8.0 (companies, endpoints, managers) |
| Statistics | ClickHouse 24.8 (raw table, aggregating materialized views, dictionaries that read from MySQL) |
| Infrastructure | Docker Compose: `backend` (`php:8.4-fpm`, Xdebug installed, disabled), `frontend` (`node:20-alpine`, Vite dev server, mounts only `frontend/`), `web` (`nginx:1.27-alpine` on :8080: `/api` and `/web-api` to php-fpm, the rest to the frontend), `mysql:8.0`, `clickhouse/clickhouse-server:24.8` |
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

Open http://localhost:8080 → **Finance → Financial Report**. Check the setup with `make test`.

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
| API | http://localhost:8080/web-api/... |
| Vite dev server (HMR) | http://localhost:5173 |
| MySQL | localhost:33306, `workshop` / `secret` |
| ClickHouse HTTP | http://localhost:18123, `workshop` / `secret` |

Other commands:

```bash
make test      # PHPUnit, separate workshop_test databases (does not touch demo data)
make fresh     # recreate the databases and regenerate demo data
make lint      # Pint
make stan      # PHPStan (Larastan)
make shell     # bash in the PHP container
```

Xdebug is installed but disabled: set `XDEBUG_MODE=debug` in `.env` and run `docker compose up -d backend`.
In PhpStorm, configure a server with the path mapping `<project> → /var/www/html`.

## Architecture

```
Vue 2 SPA ──► Laravel (web-api/*) ──► ClickHouse: platform_statistics + materialized views
                    │                        │ dictGet('sa_dsp_company', ...)
                    └──► MySQL ◄─────────────┘  ClickHouse dictionaries read reference data from MySQL
```

- **MySQL**: reference data. Companies (`ssp_companies`, `dsp_companies`), their endpoints
  (`ssp_settings`, `dsp_settings`), managers (`users`).
- **ClickHouse**: statistics. The raw `platform_statistics` table and aggregating materialized views
  (`monthly_*`, `yearly_*`, `endpoints_hourly_*`, `platform_statistics_profit_history`).
  Company names, managers, priorities and statuses are resolved at query time via dictionaries
  (`database/clickhouse/01_dictionaries.sql`), which ClickHouse loads from MySQL on its own.
  After you edit reference data in MySQL, the report picks up the changes within a minute (the dictionary LIFETIME).

### Request flow

1. `frontend/legacy/js/views/finance/financialReport/*.vue` collects filters into `StatisticFiltersDTO`
   and sends them via `lib/services/StatisticService.js`.
2. `backend/legacy/app/Http/Controllers/Finance/FinancialReportController.php` → `QueryFiltersRequest` → `QueryFiltersDTO`.
3. `backend/legacy/Modules/Statistic/Services/StatisticService.php` → `Repositories/PlatformStatisticRepository.php`
   picks the table (`getQuery()`) and builds the SQL.
4. `backend/legacy/Modules/Statistic/Models/PlatformStatistics*.php`: `$mappedColumns` turn "logical" columns
   (`dspCompanyName`, `netProfit`, ...) into ClickHouse expressions, and `Models/Builder.php` substitutes them.
5. `Transformers/StatisticGroupedByDateTransformer.php` pivots rows into per-period columns
   (`2026-05__profit`) and computes totals, averages and percentages.

To see the resulting SQL: `Log::info($builder->toSql())` in `PlatformStatisticRepository::getStatistics()`.

### Differences from the main project

- No authentication or roles: `hasPermission()` on the frontend always returns `true`, and the API has no middleware.
- Reference-data endpoints (companies, managers, countries) are cut down to the minimum the filters need.
- ClickHouse dictionaries are created via DDL in the ClickHouse database rather than XML configs. This lets tests
  get their own pair of `workshop_test` databases.
- `yearly_platform_statistics` reads `platform_statistics` directly: ClickHouse 24.x does not trigger
  a materialized view on top of another materialized view.
- The `appProvider` and `trafficTypes` filters, which depend on other modules, have been removed from
  `PlatformStatisticRepository`.

## Tests

`tests/Feature/*` hit a real ClickHouse instance. The `tests/Concerns/InteractsWithClickHouse.php` trait
recreates the test database once and clears the statistics before each test. First create the
reference data with factories, then call `insertStatistics([...])`: the method reloads the dictionaries
and inserts the rows. MySQL is cleaned with `DatabaseTruncation` rather than transactions, because
ClickHouse reads MySQL over its own connection and cannot see uncommitted data.

## CI

`.gitlab-ci.yml` runs on pushes to `main`/`dev` and on merge requests: `pint --test` and PHPStan first, then
PHPUnit against MySQL and ClickHouse service containers. PHPStan runs at level 5; errors in the code ported from
the main project are recorded in `phpstan-baseline.neon`, so only new errors fail the pipeline. After fixing one
of them, regenerate the baseline: `docker compose exec backend vendor/bin/phpstan analyse --generate-baseline`.
