# INSIGHTS.md

Raw, non-obvious lessons about this module, written by agents while working. This is not working context: agents
write here but don't read it before tasks. At each retro a person turns confirmed lessons into improvements
(`AGENTS.md`, docs, skills, checks, code fixes) and removes them from this file.

**Rules:**
- **One entry per lesson.** Each entry is `### YYYY-MM-DD — title`. Name the exact `file:line`, function or
  observed behavior.
- **Extend, don't duplicate.** If the lesson is already here, extend that entry. To correct an entry, add a new
  dated one that supersedes it.
- **Record only what changes a future session's behavior.** Leave out general best practice and anything obvious
  from the code.
- **Curated at each retro.** Confirmed rules move into this module's `AGENTS.md` or `docs/`, and stale entries are
  removed. A person makes that move. Keep the file under 300 lines.

## Codebase patterns

### 2026-12-03 — `PlatformStatisticRepository::getMetrics()` is a second metric list beside the registry
A registry metric missing from `getMetrics()` is treated as a dimension: no `m_` prefix, and it lands in GROUP BY.
`wins` had to be added to both `MetricRegistry` and `getMetrics()`. Found by the L2 implementer (traffic-charts-v2).

### 2026-12-03 — An `IN` filter on `sspCompanyId`/`dspCompanyId` can silently unscope a query
`PlatformStatisticRepository::optimizeDto` and the filter loop (around lines 294 and 460–470) turn an `IN` on an
account id into a list of endpoint ids. For an account with no endpoints the list is empty and the filter is
dropped, so the query returns the whole exchange. A caller scoping by one account must use `=`.

### 2026-12-03 — Unpinned whole-month queries with `hour` get hour 0
`TableSelector` sends a whole-month period with `country`, `deviceType` or `hour` to the monthly table, which maps
`hour` to `'0'` (`Models/PlatformStatisticsMonthly.php:89`). No error, wrong hours. Traffic pins the raw table.

### 2026-12-03 — Actor ids are account ids, request `companyId` is a company id
A buyer or seller `Actor::companyId` is its dsp or ssp account id; a both-sided company has one account per side,
found through `CompanyRepository::companies()`. `companyId` in report requests and `ByCompany` ids are company ids.
The `InteractsWithClickHouse` fixture also needs `account_manager_id` to be a real `users` row (foreign key).

### 2026-12-02 — "Gross Profit %" / "Net Profit %" are period-over-period growth, and "margin" has three formulas
`profit_percent` and `netProfit_percent` are written by `StatisticGroupedByDateTransformer::transform()` (~lines 85–95)
as `(cur − prev) / prev × 100` per period, with 100 when prev = 0; the UI labels them "%" next to profit
(`FinancialReportAll.vue` fields), so they read as a percentage of spend. Margin differs by source: transformer
`marginAverage` = `profitTotal / dspSpendTotal` (gross), SQL `margin` in `PlatformStatistics` = `(gross + SWYM margin)
/ dspSpend` (adds SWYM while `netProfit` subtracts it), Total row = average of row margins. `…Average` divides by
periods with profit > 0, not all periods. Do not reuse any of these as "margin" or "average" without naming which;
open question Q3 in `docs/design/financial-report-views.md`.

### 2026-12-02 — UI requests almost never reach the monthly, yearly or raw tables
`PlatformStatisticRepository::getQuery()` checks the endpoint hourly table first, and that table maps nearly every
column, `netProfit` and `date`/`dateWeek`/`dateMonth` included. All three tabs' requests (except Profit By, which
goes to profit history) land in `endpoints_hourly_statistics`. Monthly, yearly and raw are chosen only when a
column the hourly model lacks is selected (`requests`, `clicks`, `bids`, `format`…). A metric test that sends only
UI-like columns tests one table. To pin the others, add such a column: see the `table-*` cases in
`tests/Golden/GoldenCases.php`.

## What doesn't work

### 2026-12-03 — Since R1 the tests ran against the demo databases, not `workshop_test`
`docker-compose.yml:19,22` passes `DB_DATABASE`/`CLICKHOUSE_DATABASE=workshop` to the backend container. A plain
`<env>` in `phpunit.xml` does not override a real environment variable, and Laravel reads `$_SERVER` first, so
Feature, Contract, Architecture and Golden truncated and reseeded the demo (the "demo" data was really the golden seed
frozen at 2026-12-01). Fixed with `force="true"` plus `<server>` entries in `phpunit.xml`. To check, count
`workshop.users` before and after `--testsuite=Feature`. Any new env var that compose sets and tests override needs both.

### 2026-12-02 — An empty column expression returns HTTP 500, not 422
`PlatformStatisticsProfitHistory` maps `clicks` and `requests` to `''` (`Models/PlatformStatisticsProfitHistory.php:91`,
`:107`). `Models/Builder.php` still emits them, producing `SELECT …,  as m_requests`, and ClickHouse fails with
`UNKNOWN_IDENTIFIER`. Any request with `dateGroup: history` (Profit By tab) plus one of those columns returns 500.
Validation does not catch it, because `columns` are not checked against the chosen model. R3/R4 must reject such columns per table
(AC-14 in `docs/specs/2026-12-02-migration-to-target-architecture.md`).

### 2026-12-03 — Fixed in R3: a metric a table lacks now routes or answers 422
The entry above is resolved: `Infrastructure/ClickHouse/TableSelector` picks the first table that can serve every requested
metric, else `MetricNotAvailable` → 422 (`TableRoutingTest`).

### 2026-12-03 — The pivot transformer needs all four base metrics
`StatisticGroupedByDateTransformer` reads `profitTotal` and friends; a pivoted request without `sspSpend`, `dspSpend`,
`profit` and `netProfit` fails with "Undefined array key" (500). `ClickHouseStatisticsStore` therefore always adds them to the
query and `AccessPolicy::strip` removes the unrequested ones for buyer/seller — do not drop either half.

## Tool and library notes

### 2026-12-03 — The single-file mount of `docker-compose.yml` goes stale
The backend mounts `./docker-compose.yml:/var/www/docker-compose.yml:ro` as a single file. When git or an editor
replaces the host file (new inode), the container sees a deleted file (`ls` shows link count 0, reads fail), and
`LayoutTest` fails with "service backend is missing". Fix: `docker compose up -d --force-recreate backend`.

### 2026-12-03 — Golden must run as its own suite
The Golden suite shares ClickHouse with the other suites; running all suites in one PHPUnit process truncates data mid-run and
golden fails spuriously (`fr-*-month-*` lose periods). Use `scripts/verify.sh` or `--testsuite=Golden`. `--filter=Company`
also matches golden case names.

### 2026-12-03 — ClickHouse `round` and JS `toFixed` disagree on ties
ClickHouse rounds Float ties to even, JS `toFixed` rounds them up. A value computed on both sides (ARPC was) differs by a cent;
compute a metric in one place only.

### 2026-12-03 — `uniqueCompanies` counts accounts by name, approximately
`MetricCompiler` (`Measure::uniqueCompanies`) uses `uniqCombined` over the account name, so two accounts with one name count
once and the count is approximate. ARPC divides by it.

### 2026-12-03 — `php artisan serve` drops environment variables
Without `--no-reload` the served child process only gets a passthrough list (APP_ENV, PATH, …); everything else comes from
`.env`. `DEMO_PERSONA_SWITCHER` set in the environment is then off and every request is 401.

### 2026-12-03 — Metric visibility names in the code differ from the old architecture docs
`Domain/Reporting/MetricVisibility.php` has `everyone`, `buyer-side`, `seller-side`, `exchange-only`; the earlier
target-architecture text said `public`, `own-side`, `exchange-only`. Search the code names.

## Open questions
