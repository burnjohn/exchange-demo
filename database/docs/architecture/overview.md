---
status: current
date: 2026-12-03
---

# Database architecture

The `database/` part owns both schemas, the demo seed and the schema tests. It has no application code: the
backend reads it through its infrastructure layer only. Where this part sits among the three:
[target architecture](../../../docs/architecture/target-architecture.md). What each table holds:
[data-model.md](data-model.md).

## Layout

| Folder | Holds | Target (from the target architecture) | Now |
|---|---|---|---|
| `mysql/` | MySQL migrations (Laravel), loaded by the backend through `loadMigrationsFrom(database_path('mysql'))` in `backend/src/Infrastructure/InfrastructureServiceProvider.php` | companies, supply and demand accounts, endpoints, users, roles, seed | companies, accounts, endpoints, users, company links, SWYM deals. **No roles table** (a role is `users.role`); the seed lives in `seed/`, not here |
| `clickhouse/` | `01_dictionaries.sql`, `02_platform_statistics.sql`, installed by the backend's `clickhouse:install` command (placeholders `{{...}}` substituted there) | raw statistics table, aggregating views, dictionaries keyed by id | as targeted |
| `seed/` | Seeders and factories (namespaces `Database\Seeders`, `Database\Factories`) | synthetic demo data: companies on both sides, loss-making ones, renames | as targeted |
| `tests/` | The PHPUnit `Database` suite, run from the backend (`backend/phpunit.xml`) | views populated, dictionaries resolve, ids consistent | `SchemaTest`, `SeedCasesTest` |

The backend container mounts `database/` read-only at `/var/www/database`; Laravel's database path points there
(`backend/bootstrap/app.php`). `make up` runs `php artisan workshop:setup` (migrations, ClickHouse install, seed
on an empty database); `make fresh` recreates both databases.

## Principles

- **Two stores, two jobs.** MySQL holds reference data that people edit. ClickHouse holds statistics that are
  appended and aggregated. ClickHouse reads reference data from MySQL through dictionaries keyed by id, which
  refresh about once a minute.
- **Ids, not names.** Every relation between statistics and companies is by id (endpoint → account → company), so
  renaming a company changes nothing but a label. The chain is drawn in [data-model.md](data-model.md#dictionaries-read-mysql-refresh-about-once-a-minute).
- **Views read the raw table.** Each materialized view is filled from `platform_statistics` on insert; none is
  built on another view (why: [`../../AGENTS.md`](../../AGENTS.md) → Rules).
- **The seed is part of the product.** It must contain the cases every rule needs: a company on both sides, a
  renamed company, a loss-making company, and a deal that affects net profit. Demos and golden snapshots depend on
  it.
- **Schema changes only through files here** (migrations and SQL), never ad hoc in a running database.

## Checks

| Check | Where |
|---|---|
| Views are populated, dictionaries resolve | `database/tests/SchemaTest.php` |
| The seed has the cases the rules need | `database/tests/SeedCasesTest.php` |
| Report numbers on the seed do not change without a spec | backend `Golden` suite |

Commands: [`../../AGENTS.md`](../../AGENTS.md) → Commands.
