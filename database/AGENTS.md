# AGENTS.md — database (schemas and seed)

MySQL 8 holds reference data that people edit: companies, their supply and demand accounts, endpoints and
managers. ClickHouse 24.8 holds statistics: the raw table, aggregating materialized views, and dictionaries that read
MySQL. This is the `database/` part of the repository
([architecture](docs/architecture/overview.md), [what each table stores](docs/architecture/data-model.md)); the
backend loads the migrations and seeders from here.

**Every document about this part** (its own `docs/` and the shared specs and product docs it relies on) is listed
in [README.md → Documents about this module](README.md#documents-about-this-module).

Skills: `mysql-table-design`, `clickhouse-best-practices`.

## Where things are

| Path | What |
|---|---|
| `mysql/` | MySQL migrations: users, `ssp_companies` and `dsp_companies` (the accounts, with `company_id`), `ssp_settings` and `dsp_settings` (endpoints), SWYM deals, `companies`, `company_links` |
| `clickhouse/01_dictionaries.sql` | ClickHouse dictionaries that read MySQL (LIFETIME about 1 min); id-keyed `sa_company`, `sa_ssp_account`, `sa_dsp_account` |
| `clickhouse/02_platform_statistics.sql` | Raw statistics table and materialized views (monthly, yearly, hourly, profit history) |
| `seed/` | Seeders and factories (namespace `Database\Seeders`, `Database\Factories`): 14 SSP and 12 DSP accounts, companies with 6 linked pairs, one rename, one spelling variant, about 14 months of statistics (one row per trading pair a day; the demo splits it into 6 hour/device slices, see Commands) |
| `tests/` | The `Database` suite: `SchemaTest` (views populated, dictionaries resolve) and `SeedCasesTest` (the cases the rules need) |

## Rules

- **Ids, not names.** New tables, dictionaries and joins use ids. `ssp_settings` / `dsp_settings` carry `account_id`;
  `sa_ssp` / `sa_dsp` expose it and the views and engine expressions go endpoint id -> `account_id` ->
  `sa_ssp_account` / `sa_dsp_account` (managers, status, potential, name) and `sa_company` (label). There are no
  name-keyed dictionaries: renaming an account or a company changes a label and no number.
- **Materialized views read the raw table.** `yearly_platform_statistics` reads `platform_statistics` directly
  because a view on top of another view did not fire here. The official docs say cascades work, so the likely
  cause is `sumState` vs `sumMergeState` over `AggregateFunction` columns. This is unverified: see the cascade
  probe in the `clickhouse-best-practices` skill before building a cascade.
- **The seed is part of the product.** Demos and golden tests depend on it. If you change it, update the
  dependent tests in the same change, and keep the cases the rules need: a company on both sides, a renamed
  company, a loss-making company, a SWYM deal.
- **Schema changes go through migrations and SQL files here,** never ad hoc in a running database.

## Commands

`make fresh` recreates both databases and regenerates the demo data, ending today. The demo gets 6 rows per
trading pair a day (`workshop:setup --slices=6`, the default), spread over hours and device types; the golden tests
seed with one row a day, so their numbers do not depend on the demo density. Tests use separate `workshop_test`
databases and never touch the demo data. `scripts/verify.sh --scope db` runs the `Database` and `Golden` suites.
