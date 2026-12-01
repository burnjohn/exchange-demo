# AGENTS.md — database (schemas and seed)

MySQL 8 holds reference data that people edit: companies, endpoints and managers. ClickHouse 24.8 holds
statistics: the raw table, aggregating materialized views, and dictionaries that read MySQL. In the target
architecture this folder becomes the separate `database/` part
([target-architecture.md](../docs/architecture/target-architecture.md#database)).

**Read [INSIGHTS.md](INSIGHTS.md) first.** Skills: `mysql-table-design`, `clickhouse-best-practices`.

## Where things are

| Path | What |
|---|---|
| `migrations/` | MySQL schema: users, `ssp_companies`, `dsp_companies`, `ssp_settings` and `dsp_settings` (endpoints), SWYM deals |
| `clickhouse/01_dictionaries.sql` | ClickHouse dictionaries that read MySQL (LIFETIME about 1 min) |
| `clickhouse/02_platform_statistics.sql` | Raw statistics table and materialized views (monthly, yearly, hourly, profit history) |
| `seeders/` | Synthetic demo data: 14 SSP and 12 DSP companies, about 14 months of statistics |
| `factories/` | Factories for tests |

## Rules

- **Ids, not names.** Company dictionaries are keyed by name today (legacy). New tables, dictionaries and joins
  use ids.
- **Materialized views read the raw table.** `yearly_platform_statistics` reads `platform_statistics` directly
  because a view on top of another view did not fire here. The official docs say cascades work, so the likely
  cause is `sumState` vs `sumMergeState` over `AggregateFunction` columns. This is unverified: see the cascade
  probe in the `clickhouse-best-practices` skill before building a cascade.
- **The seed is part of the product.** Demos and golden tests depend on it. If you change it, update the
  dependent tests in the same change, and keep the cases the rules need: a company on both sides, a renamed
  company, a loss-making company, a SWYM deal.
- **Schema changes go through migrations and SQL files here,** never ad hoc in a running database.

## Commands

`make fresh` recreates both databases and regenerates the demo data. Tests use separate `workshop_test`
databases and never touch the demo data.
