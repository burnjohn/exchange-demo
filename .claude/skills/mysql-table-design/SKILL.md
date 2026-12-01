---
name: mysql-table-design
description: Design MySQL 8 reference-data tables and Laravel 12 migrations for the exchange workshop - InnoDB, keys, indexes, utf8mb4, lookup tables vs enums, soft delete, and the target companies / supply_accounts / demand_accounts model keyed by id that feeds ClickHouse dictionaries.
when_to_use: Use when adding or changing a MySQL table, migration, factory or reference-data seeder; modelling companies, accounts, endpoints, managers or SWYM deals; deciding enum vs lookup table or soft vs hard delete; making a table a ClickHouse dictionary source (ids, updated_at, invalidate_query); writing the demo seed cases. NOT for ClickHouse tables, views or queries - that is clickhouse-best-practices. NOT for PHP layering or access rules - see docs/architecture/target-architecture.md.
version: 1.0.0
---

# MySQL table design (MySQL 8.0, Laravel 12, exchange workshop)

MySQL holds **reference data that people edit**: companies, accounts, endpoints, managers, deals. ClickHouse holds
statistics and reads this data through dictionaries keyed by id. Stack: `mysql:8.0` in Docker Compose
(localhost:33306), Laravel migrations in `database/migrations/` (target: `database/mysql/` as part of the
separate `database/` part), factories in `database/factories/`, seeders in `database/seeders/`.

Sections marked **Target** describe the model we are aiming for (target-architecture.md "Database",
spec CMP-01..04). They are a description, not a migration plan: each step becomes its own feature spec.

## 1. Current schema in one table

| Table | Role | Notes |
|---|---|---|
| `users` | Exchange managers (`role`: account manager / bizdev) | Dictionary `sa_exchange_users` |
| `ssp_companies`, `dsp_companies` | One row per company **per side**, `name` unique | Dictionaries `sa_ssp_company`, `sa_dsp_company` keyed by **name** (legacy) |
| `ssp_settings`, `dsp_settings` | Endpoints; **id is the `sspId` / `dspId` in ClickHouse statistics**; link to company by `company_name` string | Dictionaries `sa_ssp`, `sa_dsp` |
| `swym_ai_deals` | SWYM deals (`id`, `name`, `margin`) | Dictionary `sa_swym_deals`, joined by `dspDealId` |

Legacy problems the target model removes: company links by **name string** (`company_name` indexed, not a foreign
key), the same real company duplicated in `ssp_companies` and `dsp_companies` with no link, `status` as free
`string`, `country` as `string(3)` with no check.

## 2. Target model (ids, one company, two sides)

```
companies            id PK, name, country, created_at, updated_at, (deleted_at | status)
supply_accounts      id PK, company_id FK -> companies.id, manager_id FK -> users.id NULL,
                     account_manager_id FK -> users.id NULL, status, potential, integration_date, date_lost, ...
demand_accounts      id PK, company_id FK -> companies.id, (same per-side attributes), revenue_share, ...
supply_endpoints     id PK (= sspId in statistics), supply_account_id FK, statname, region, protocol flags...
demand_endpoints     id PK (= dspId in statistics), demand_account_id FK, keyname, region, ...
company_links        confirmed link between a supply and a demand account when they are separate
                     records of the same company (see below), confirmed_by, confirmed_at
users                id PK, name, email, role
swym_ai_deals        id PK, name, margin
```

Principles (CMP-01..04, "Ids, not names"):

- **Identity by id.** Every relation, in MySQL and in ClickHouse, is by id. `name` is display data only; renaming a
  company changes one row and nothing else.
- **One company, two sides (CMP-02).** A `companies` row can have a supply account, a demand account or both. When
  the same business exists as two separate records, the **link is stored explicitly and confirmed by a person**
  (`company_links` or a shared `company_id`); name matching only *suggests* links (`SuggestLinks` use case). Never
  merge two companies because the names are similar: the demo seed deliberately contains a name that differs only
  in spelling.
- **Per-side attributes (CMP-04).** Manager, status, priority/potential, integration and loss dates belong to the
  account (side), not the company. A company-level report must say which side an attribute comes from.
  `[NEEDS CLARIFICATION]` in the spec: which manager to show for a company on both sides. Do not decide it in a
  schema; keep both per account.
- **Endpoints belong to accounts**, and their auto-increment ids are the ids that statistics carry (`sspId`,
  `dspId`). Never renumber or reuse them: historical statistics point at them.
- Open question in the spec: can one company have several supply or demand accounts? Do not add a unique
  constraint on `(company_id)` in an account table or forbid it until that is answered; model accounts as
  their own rows with their own ids.
- Table names: plural snake_case, English, `supply_*` / `demand_*` for the two sides (domain language;
  SSP/DSP are glossary terms and may stay in legacy names).

## 3. InnoDB, keys, types

- Engine **InnoDB** (MySQL 8 default). Foreign keys exist only in InnoDB. Parent and child must both be InnoDB.
- Primary key: `id` `BIGINT UNSIGNED AUTO_INCREMENT` (Laravel `$table->id()`). Short, monotonic, and it is the
  `UInt64` key ClickHouse dictionaries want. ClickHouse `FLAT` layout needs a dense `UInt64` key
  (`max_array_size` default 500000): auto-increment ids fit.
- Foreign key columns must match the parent type exactly, including sign and size:
  `$table->foreignId('company_id')->constrained()` creates `unsignedBigInteger` pointing at `companies.id`.
  A mismatch fails with error 3780/1215. Referenced columns need an index (InnoDB creates the child side).
- Referential actions (InnoDB): `RESTRICT`/`NO ACTION` (default, rejects the parent change), `CASCADE`,
  `SET NULL` (column must be nullable). `SET DEFAULT` is rejected by InnoDB.
  - Parent to owned children (company -> accounts): `restrictOnDelete()` or soft delete; do **not** cascade away
    accounts that statistics reference.
  - Optional pointer (account -> manager user): `nullOnDelete()` with a nullable column (as the repo does).
- Types: `string` -> `VARCHAR(255)`; use `string('col', N)` when the domain has a limit. `boolean` -> `TINYINT(1)`.
  Money and rates: `decimal(p, s)`, never `float`. Percent as `unsignedTinyInteger` (as `revenue_share`) or `decimal`.
  Dates: `dateTime` for instants (store UTC), `date` for calendar days. Use `timestamps()` on every table
  (`created_at`, `updated_at`).
- `NOT NULL` by default; nullable only when "unknown" is a real state (`date_lost`, `manager_id`). Put the default in
  the migration when it has business meaning.
- JSON column only for opaque settings (`traffic_quality_settings` today is `text` holding JSON). Anything you filter
  or join on gets its own column.
- Charset/collation: **utf8mb4** everywhere (`utf8` is a deprecated alias of utf8mb3 in 8.0 and cannot store
  supplementary characters). MySQL 8 default collation for utf8mb4 is `utf8mb4_0900_ai_ci`
  (accent- and case-insensitive). So `unique('name')` treats "Cafe" and "CAFÉ" as equal; decide that on purpose.
  Laravel's default connection already sets utf8mb4; do not override per table without a reason.

## 4. Indexes

- Index every foreign key (MySQL creates one if you do not) and every column used in a frequent `WHERE`/`JOIN`.
- Composite index order: equality columns first, then range, selective first; the leftmost prefix is usable.
- Unique constraints encode business rules, not only performance: `unique(company_id)` per side if exactly one
  account per side is a rule; unique `(supply_account_id, statname)` for endpoints.
- Index names: let Laravel generate (`table_col_index`) unless over 64 chars (MySQL identifier limit).
- Do not index low-selectivity flags alone (`boolean`).
- Check with `EXPLAIN` on realistic row counts. Reference data is small (hundreds of rows); correctness of keys
  matters more than index tuning here.

## 5. Enums vs lookup tables, soft vs hard delete

- **Enum vs lookup.** Status and priority are fixed vocabularies the code must switch on: store as `string`/`varchar`
  validated by a PHP backed enum (the repo uses `App\Enums\CompanyStatus`, `UserRole`) with a `CHECK` constraint
  (MySQL 8.0.16+ enforces CHECK) when you want the DB to guard it. A native MySQL `ENUM` makes adding a value an
  `ALTER TABLE`; avoid it. Use a **lookup table** only when users add or edit the values, they carry attributes (a
  label, an order), or other tables reference them by id.
- Persona and role names are code concepts: enum in PHP, string in the DB.
- **Soft vs hard delete.** Statistics reference these ids forever, so a hard delete of a company, account or
  endpoint orphans history and breaks dictionary lookups (names fall back to defaults). Default: do not delete
  referenced reference data. Prefer a `status` (`lost`, `inactive`) plus `date_lost` (a domain concept already in
  the model) or `deleted_at` via `softDeletes()`. Hard delete only for rows no statistic can reference (a draft
  company with no endpoints) and with `restrictOnDelete()` as the safety net.
- A soft-deleted row is still in the table, so a ClickHouse dictionary reading the table still sees it and names keep
  resolving. Decide per dictionary whether to `where 'deleted_at IS NULL'` (hides the name from history) -
  usually do **not** filter.

## 6. Laravel 12 migration conventions

- One table per migration, file `YYYY_MM_DD_HHMMSS_create_<table>_table.php`, anonymous class
  `return new class extends Migration`. Always implement a working `down()` (`Schema::dropIfExists`).
- Create tables in dependency order (users -> companies -> accounts -> endpoints). Timestamps in file names set the
  order; the repo uses fixed `2026_10_27_00000N_` stamps.
- **Never edit a migration that has run in a shared environment.** Add a new migration. For a demo that is rebuilt
  with `make fresh` you may rewrite, but say so in the spec.
- Foreign keys: `foreignId('x_id')->constrained()` (table inferred from the name) or
  `->constrained('companies')`, then `->restrictOnDelete()` / `->nullOnDelete()` / `->cascadeOnDelete()`.
- Changing a column (`->change()`): Laravel 11+ requires you to **restate every modifier** you want to keep
  (nullable, default, ...); anything omitted is dropped. Renaming/changing columns on a big table is a table
  rebuild; check the lock time.
- Data changes (backfills, ids from names) are separate migrations or seeders, not mixed with DDL, and are
  idempotent and re-runnable on the demo seed.
- Do not put reference data in migrations unless the application cannot run without it (fixed vocabularies).
  Demo data goes in seeders.
- Factories (`database/factories`) produce valid rows for tests (a company, an account, endpoints); tests create
  reference data with factories, and `DatabaseTruncation` cleans MySQL (not transactions: ClickHouse reads MySQL on a
  separate connection and cannot see uncommitted rows).
- Mass assignment: models declare `$fillable`/guarded; enums cast via `casts()`.

## 7. Feeding ClickHouse dictionaries

How a MySQL table becomes a ClickHouse dictionary (`database/clickhouse/01_dictionaries.sql`):

- The dictionary `SOURCE(MYSQL(... db ... table '...'))` runs a `SELECT` of the dictionary's columns against the
  table; **column names in the dictionary must equal MySQL column names**, and an attribute cannot be renamed
  in ClickHouse only. Renaming a MySQL column breaks the dictionary at the next reload (it keeps the old data and
  logs an error in `system.dictionaries.last_exception`).
- **Key = MySQL primary key id** (`UInt64`). Keep auto-increment ids; never recycle them. Use `UInt64` on both
  sides, not `UInt32` (the repo has a `UInt32` id in `sa_dsp_company`, an inconsistency to avoid).
- **Refresh.** `LIFETIME(MIN a MAX b)` is in seconds with a random reload time in the window. Config
  `CLICKHOUSE_DICTIONARY_LIFETIME_MIN/MAX` (30/60) makes edits visible within about a minute. For cheaper reloads
  add `invalidate_query 'SELECT max(updated_at) FROM <table>'` to the MySQL source: the dictionary reloads only
  when the value changes. That requires the table to have `updated_at` maintained on every change
  (`timestamps()` does; raw `DB::table()->update()` and bulk queries do **not** touch it unless you set it).
  `update_field` loads only changed rows, but misses hard deletes, which is one more reason to soft-delete.
- A dictionary shows **defaults for a missing key** (names like 'Not set'). Deleting or never inserting a company
  therefore shows up as a default label in reports, not an error. Cover it in a test.
- MySQL access for ClickHouse: a dedicated read-only MySQL user (`SELECT` on the reference schema), credentials
  from env, never in committed DDL.
- Statistics store **ids only** (`sspId`, `dspId`, deal id as string, manager ids). Anything people rename
  (company name, manager name) must be resolved through dictionaries at query time.
- Data that ClickHouse **freezes at insert time** via `dictGet` inside a materialized view (manager ids in
  `platform_statistics_profit_history`) is not corrected by later MySQL edits. If the business wants "current
  manager", resolve at query time instead.

## 8. Seed requirements (the seed is part of the product)

The demo seed must contain, and `database/tests` must check (DEMO-AC-3, target-architecture "The seed"):

| Case | Why |
|---|---|
| >= 5 companies on **both** sides | One-row-per-company report; sold + bought + balance |
| One **renamed** company (same id, new `name`, history unchanged) | Proves ids not names; dictionary refresh shows the new name for old statistics |
| One company whose name differs only in **spelling** from another (for example "Acme Media" vs "ACME Media Inc.") that is a **different** company, or an unconfirmed suggested link | Proves links are explicit and confirmed, not guessed |
| A **loss-making** company (`dspSpend < sspSpend`) | Loss-making filter (RPT-04), negative margin, share charts |
| A deal in `swym_ai_deals` referenced by statistics (`dspDealId`) | `netProfit` / `margin` deduct SWYM margin |
| Companies with statuses active / passive / lost / unactivated; one account without an account manager | Filter and "n/a" manager cases |
| A company with 1 to 3 endpoints in different regions | Endpoint-level reports |

Seeding rules:

- Deterministic: seed the RNG (`mt_srand(2026)` in `ReferenceDataSeeder`). Numbers on the seed must not change
  without an approved spec (NFR-01 golden snapshots).
- Fictional names only (CON-06). No real companies, people or domains.
- Order: users -> deals -> companies -> accounts -> endpoints -> **commit** -> reload dictionaries -> statistics.
  Statistics generation reads endpoint ids, so ids must be stable across `make fresh`.
- The renamed-company case needs two states: the seed creates the company with its current name; the
  statistics were generated under the same id, so only the label changed. A test renames a company, reloads the
  dictionary and asserts the old statistics now show the new name, while totals stay equal.

## 9. Checklist

1. Ids everywhere; no relation by name; `name` is display data.
2. InnoDB, `utf8mb4`, bigint unsigned PK and FK, FK type equals parent type.
3. Delete policy chosen: restrict/soft delete for anything statistics can reference.
4. `timestamps()` on any table that is a dictionary source (`updated_at` for `invalidate_query`).
5. Enum in PHP + string column (+ `CHECK`), lookup table only when users edit the values.
6. New migration, never an edit of a run one; working `down()`.
7. Dictionary column names equal MySQL column names; dictionary key `UInt64` = PK.
8. Factory and seed updated; seed contains every case in section 8; schema tests green.
9. Numbers on the seed unchanged, or an approved spec lists the change.

Sources: `references.md`. Worked DDL: `examples.md`.
