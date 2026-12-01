# AGENTS.md — Modules/Statistic (backend reporting, legacy)

The query engine behind all finance reports. Legacy code: it works and its numbers are the contract, but its
structure is not the target. New reporting code follows the onion layers in
[target-architecture.md](../../docs/architecture/target-architecture.md).

**Read [INSIGHTS.md](INSIGHTS.md) first.** Skills: `onion-architecture`, `laravel-best-practices`,
`clickhouse-best-practices`, `security`, and `phpunit-testing` for tests.

## How a request flows

1. `app/Http/Controllers/Finance/FinancialReportController.php` → `QueryFiltersRequest` → `QueryFiltersDTO`.
2. `Services/StatisticService.php` → `Repositories/PlatformStatisticRepository.php`. `getQuery()` picks the table:
   hourly, monthly, yearly, raw or profit history.
3. `Models/PlatformStatistics*.php`: `$mappedColumns` turn logical columns into ClickHouse expressions.
   `Models/Builder.php` substitutes them.
4. `Transformers/StatisticGroupedByDateTransformer.php` pivots rows into per-period columns and computes Total and
   Average.

To see the SQL, add `Log::info($builder->toSql())` in `PlatformStatisticRepository::getStatistics()`.

## Rules for this module

- **Five models, one truth.** `PlatformStatistics`, `…Monthly`, `…Yearly`, `…EndpointHourly` and
  `…ProfitHistory` carry copies of the same formulas. A metric change goes into all five, with a test per table.
  The copies have already drifted: `netProfit` differs in Profit History.
- **The table choice must not change the result.** If you add a metric, make sure every table that
  `getQuery()` can pick can answer it, or route it explicitly.
- **Never widen the free-form contract.** `filters[].field` and `columns` reach SQL as expressions
  (`Models/Builder.php`). Do not add new paths that accept client strings; validate against an allow-list.
- **Hard-coded ids** (`dspId in [7504, 8562, 8563, 1891]`, `sspId in [2598, 8299, 8300]`) are business rules with
  unknown meaning. Do not remove or extend them without a decision.
- **Total row:** `marginAverage` and `shareAverage` are averages of percentages today (transformer, lines 135–136).
  That is a known bug with its own spec, not something to fix in passing.

## Tests

`tests/Feature/*` and `tests/Unit/StatisticGroupedByDateTransformerTest.php`. Use the
`tests/Concerns/InteractsWithClickHouse.php` trait: create reference data with factories, then call
`insertStatistics([...])`.
