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
