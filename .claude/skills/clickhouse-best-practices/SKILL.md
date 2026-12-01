---
name: clickhouse-best-practices
description: Design and query ClickHouse 24.8 for the exchange statistics store - table engines, ORDER BY, materialized views, dictionaries keyed by id, weighted-ratio queries, source-table choice, safe parameterized SQL. Follow it before touching database/clickhouse/ or ClickHouse query code.
when_to_use: Use when adding or changing a ClickHouse table, materialized view or dictionary in database/clickhouse/, writing a ClickHouse query or a metric expression, choosing between platform_statistics / monthly_* / yearly_* / endpoints_hourly_*, debugging a view that stays empty or a dictGet that returns a default, or writing a ClickHouse feature test. NOT for MySQL reference tables or Laravel migrations - that is mysql-table-design. NOT for PHP layering or access rules - those live in docs/architecture/target-architecture.md.
version: 1.0.0
---

# ClickHouse best practices (ClickHouse 24.8, exchange workshop)

Stack facts: ClickHouse 24.8 holds statistics; MySQL 8 holds reference data; ClickHouse reads MySQL through
dictionaries. DDL lives in `database/clickhouse/*.sql` (`01_dictionaries.sql`, `02_platform_statistics.sql`),
placeholders `{{host}}` etc. are filled by the `clickhouse:install` artisan command. Tests run against a real
ClickHouse (`workshop_test` database).

This skill aligns with ClickHouse's official agent skills (`ClickHouse/agent-skills`, rule set
`clickhouse-best-practices`, Apache 2.0; section 11 is adapted from it, see `THIRD_PARTY.md`). When you apply a rule, cite its name (for example
`schema-pk-cardinality-order`) or say "general ClickHouse guidance". See `references.md`. Rules tagged
`[repo]` are specific to this codebase.

## 0. Current vs target (read first)

| Topic | Today in the repo | Target (docs/architecture/target-architecture.md) |
|---|---|---|
| Company identity in dictionaries | `sa_ssp_company` / `sa_dsp_company` are keyed by company **name** (`COMPLEX_KEY_HASHED`, `PRIMARY KEY name`); statistics reach them via `dictGetString('sa_ssp','company_name', sspId)` then `tuple(name)` | Dictionaries keyed by **id**. Renaming a company changes a label only |
| Metrics | Per-model `$mappedColumns` strings, copied five times (`PlatformStatistics`, `...Monthly`, `...Yearly`, `...EndpointHourly`, `...ProfitHistory`) | One `MetricRegistry` definition compiled per storage table |
| Company ids in formulas | Hard-coded `has([7504, 8562, 8563, 1891], dspId)` and `has([2598,8299,8300], sspId)` | Open business question; never copy them into new code, never "fix" them silently (CON-03) |

Mark anything name-keyed as **legacy** in code comments and specs. New dictionaries are keyed by id.

## 1. Engine choice

| Need | Engine | Notes |
|---|---|---|
| Raw facts, append-only | `MergeTree` | `platform_statistics` |
| Pre-summed numeric columns, same grain every time | `SummingMergeTree` | `endpoints_hourly_statistics`, `platform_statistics_profit_history`. Merges are eventual; rows with the same key can coexist, so queries **still** use `sum()` + `GROUP BY` |
| Several aggregate kinds, or states you must re-merge at coarser grain | `AggregatingMergeTree` with `AggregateFunction(sum, UInt32)` columns | `monthly_*`, `yearly_*`. Write with `sumState`, read with `sumMerge` |
| Corrections to existing rows | `ReplacingMergeTree` | Do not model corrections as UPDATE (section 8) |

Rules:

- Keep the raw table. Aggregated targets are derived and can be rebuilt from raw; a bad key in a Summing/Aggregating
  table must never be the only copy of the data (docs recommend raw in MergeTree).
- `SummingMergeTree` sums **all** numeric non-key columns on merge and keeps an arbitrary value for other
  non-key columns. Put every dimension in `ORDER BY`; do not rely on non-key columns.
- `AggregatingMergeTree` columns hold binary states. Selecting the column plain returns unreadable bytes;
  always `sumMerge(col)` (or `finalizeAggregation(col)` per row, as `netProfit` does in `PlatformStatisticsMonthly`).
- `-State` / `-Merge` pairs must match the declared type: `sumState(x)` into `AggregateFunction(sum, T)`.
  A second-level MV reading a state column must use `sumMergeState(col)` (state-to-state) or `sumMerge(col)` into a
  plain `Summing` target. `sumState(stateColumn)` is a type error or a wrong result.
- `[repo]` Money is `Float32` today (`sspSpend`, `dspSpend`). Float32 has ~7 significant digits, so large
  sums drift. Do not change types casually (numbers are the contract, CON-03), but never widen reports of
  exact cents without a spec. Prefer `Decimal` or `Float64` for new money columns and say why.

## 2. ORDER BY, primary key, partitioning

- ORDER BY **is** the sparse primary index and cannot be changed after creation: decide it before `CREATE`
  (`schema-pk-plan-before-creation`).
- Put frequently filtered columns first, low cardinality before high (`schema-pk-prioritize-filters`,
  `schema-pk-cardinality-order`). Filters must hit a **prefix** of the key to prune granules
  (`schema-pk-filter-on-orderby`).
- For `Summing/AggregatingMergeTree` the ORDER BY is also the **merge key**: two rows collapse only if every
  ORDER BY column is equal. Adding a high-cardinality column (a campaign id, a timestamp) destroys compaction.
- `[repo]` `platform_statistics` has `PARTITION BY YMD` (one partition per day) and an ORDER BY that starts with
  `YMDH` and has ~35 columns. Daily partitions are acceptable for ~14 months (about 430 parts of data) but do not
  scale to years. For new tables prefer partitioning by month
  (`toYYYYMM`) or none (`schema-partition-start-without`, `schema-partition-lifecycle`: partition for lifecycle,
  not for query speed). Do not add partitions "to speed queries up".
- Types: smallest native type that fits (`UInt32` ids, `Date`/`DateTime`, not strings), `LowCardinality(String)` for
  small value sets, avoid `Nullable` and use defaults (`schema-types-*`). `[repo]` `sa_*_company.integration_date`
  is `Nullable(DateTime)` because MySQL has NULLs; keep that at the dictionary edge only.

## 3. Materialized views are insert triggers

An MV is a trigger on **inserts into its source table**. It transforms the inserted **block** and writes it to
the target. It does not see existing data, merged data, updates or deletes.

- Creating an MV does not backfill. Backfill with an explicit `INSERT INTO target SELECT ...` for the historic
  range, in a controlled window (or create the MV `TO` an existing table you already filled).
- Every MV `SELECT` must `GROUP BY` all non-aggregate selected columns, and the result columns must line up with
  the target table columns by name and type.
- Inserting into the raw table fans out to every MV on it, synchronously. A failing MV fails the insert.
- `[repo]` Values computed at insert time are **frozen**. `platform_statistics_profit_history` calls `dictGet` for
  account/sales manager ids inside the MV `SELECT`: reassigning a manager in MySQL does not change history already
  written. That is the point of a "history" table; do not use the same trick where the current value is wanted.
  Resolve current values at query time instead (section 5).
- `[repo]` Cascading: the README says `yearly_platform_statistics` reads `platform_statistics` directly because
  "ClickHouse 24.x does not trigger a materialized view on top of another materialized view". The official guide
  ("Cascading materialized views", see `references.md`) documents cascades as supported: an MV can select from the
  target table of another MV and fires when the first MV writes a block. Treat the README sentence as an
  **unverified local observation**, not a ClickHouse rule. The likely cause in this repo is the state-column
  mismatch above (a second-level view applied `sumState` to `AggregateFunction` columns instead of
  `sumMergeState`). Before you rely on either claim, reproduce it on a scratch database
  (see `examples.md`, "Cascade probe") and record the result. Also keep the caveat from the guide: a cascade sees
  the inserted block, not the merged state of the first target.
- Prefer the **same grain from raw** for new aggregates (as today) unless you have measured a cascade benefit.
  Direct-from-raw views double the insert-time work but are independent and easy to rebuild.
- Refreshable MVs (`REFRESH EVERY ...`) are for complex joins, not for hot aggregation (`query-mv-refreshable`).

## 4. Dictionaries (reference data from MySQL)

Syntax (24.8 DDL): `CREATE DICTIONARY name (...) PRIMARY KEY ... SOURCE(MYSQL(...)) LIFETIME(MIN a MAX b) LAYOUT(...)`.

- **LIFETIME is in seconds.** `MIN 30 MAX 60` means each reload happens at a random time 30-60 s after the last;
  `LIFETIME(0)` disables reloading. `[repo]` values come from `config/database.php`
  (`CLICKHOUSE_DICTIONARY_LIFETIME_MIN/MAX`, defaults 30/60), which is why the README says "within a minute".
- A reload runs the whole source query unless you configure `invalidate_query` (a one-row fingerprint query; the
  dictionary reloads only when its result changes, for example `SELECT max(updated_at) FROM ssp_settings`) or
  `update_field` (partial reload of rows with `update_field >= last update time`; use `update_lag` for clock
  slack). These need an always-changing column such as `updated_at`; Laravel `timestamps()` provides it.
  `update_field` does **not** see hard deletes: use full reloads or soft delete flags for dictionaries.
  The MySQL source page documents `invalidate_query`, `where`, `fail_on_connection_loss`, replicas; check the
  sources page for the exact `update_field` support in your version before using it.
- Layout: `FLAT` needs a `UInt64` key and allocates an array up to the largest key (`max_array_size` default
  500000; exceeding it fails the dictionary creation). Good for dense auto-increment ids like the ids here.
  Use `HASHED` for sparse or large ids, `COMPLEX_KEY_HASHED` for composite or string keys.
- **Key by id, not by name** (CMP-01). `[repo] legacy`: `sa_ssp_company` and `sa_dsp_company` use
  `PRIMARY KEY name`. A rename breaks the link between endpoint rows (`company_name` in `ssp_settings`) and the
  company row, two spellings of one company become two rows, and two-hop `dictGet` is slower. Target shape:
  `sa_company(id) -> name, ...`, `sa_ssp(id) -> company_id, ...`, `sa_dsp(id) -> company_id, ...`, then
  `dictGet('sa_company','name', dictGet('sa_ssp','company_id', toUInt64(sspId)))`.
- `[repo]` Key type mismatch to avoid repeating: `sa_ssp_company.id` is `UInt64`, `sa_dsp_company.id` is `UInt32`
  (models read them with `dictGetUInt64` / `dictGetUInt32`). Use `UInt64` for dictionary ids.
- `[repo]` `sa_swym_deals` (id -> name, margin) is the only dictionary already keyed by a real id. Deals are
  referenced from statistics by `dspDealId` (a `String` column), converted with `toUInt64OrZero(dspDealId)`.
  Unknown deals resolve to the attribute default (`margin 0`). Use `dictHas` when "missing" must differ from
  "zero" (as `netProfit` does with `SUMIf(..., dictHas(...))`) and `dictGetOrDefault` for an explicit default.
- `[repo]` The models also call dictionaries `tz_new` and `formats` that are **not defined** in
  `database/clickhouse/*.sql`. Any query that reaches those expressions (`dateWithTimeZoneSSP`, `typeTraf`)
  fails on a clean install. Do not add expressions that depend on undefined dictionaries; add the DDL first.
- A dictionary created from a DDL file is in the **current database**, so `dictGet('sa_ssp', ...)` resolves to
  `<db>.sa_ssp`. Tests use a separate `workshop_test` database for that reason.
- Dictionary attributes use `DEFAULT` for missing keys, so a missing company shows the default ('Not set',
  'company_name'), not an error. Tests must assert a **known** name, not just "no error".
- MySQL credentials in `SOURCE(...)`: give the dictionary a dedicated read-only MySQL user. Never put real
  credentials in committed DDL; the repo uses `{{...}}` placeholders.

## 5. Query patterns

- Resolve names **after** aggregation: group by the id, then `dictGet` on the grouped result, instead of
  grouping by `dictGetString(...)` expressions (the current `$mappedColumns` do the latter; it is correct but
  evaluates the dictionary per row).
- Aggregate tables: read `AggregateFunction` columns only through `-Merge` and always `GROUP BY` the dimensions
  you want; never assume one row per key.
- Avoid `FINAL` on Summing/Aggregating tables: `sum(...) GROUP BY` already gives the right answer without the
  single-threaded merge cost. Use `FINAL` only for `ReplacingMergeTree` read-your-latest semantics and keep the
  scan narrow. Never run `OPTIMIZE ... FINAL` to "fix" results (`insert-optimize-avoid-final`).
- **Ratios are computed from sums, never averaged.** Margin % = `sum(profit) / sum(dspSpend) * 100`
  (glossary: weighted). Average of per-row or per-period percentages is wrong. Guard the divisor:
  `if(sum(dspSpend) = 0, 0, ...)` (or `nullIf` and decide what the report shows). Totals rows recompute from base
  measures (`dspSpend`, `sspSpend`, ...), never from rounded displayed values. Round once, at the end.
- Joins: prefer a dictionary (`dictGet`) over a JOIN for small reference data (`query-join-consider-alternatives`).
  If you must JOIN, filter before joining, use `ANY` when one match is enough, set `join_use_nulls = 0`
  (`query-join-*`).
- Select only the columns you need; filter on the ORDER BY prefix and the date column so granules are pruned.
- Inspect plans with `EXPLAIN indexes = 1 SELECT ...` before claiming a query is fast (NFR-02: reports over 14
  months under 2 s p95).
- Agents exploring a database: discover the schema first (`DESCRIBE`, `system.tables`), then follow section 11.

## 6. Choosing the source table without changing results

`PlatformStatisticRepository::getQuery()` picks the table. The invariant: **the same request returns the same
numbers from every eligible table**. Eligible means the table contains every column and filter the query uses.

| Table | Grain | Holds | Pick when |
|---|---|---|---|
| `endpoints_hourly_statistics` | hour x ssp x dsp x nopay | impressions, sspSpend, dspSpend | Only those columns/filters (company, endpoint, date, hour). Fastest. Checked first |
| `monthly_platform_statistics` | month x many dims | all measures as states | Date group is month/quarter, or the interval is >= 1 month without a finer date column |
| `yearly_platform_statistics` | year x many dims | same | Date group is year, or the interval is whole years |
| `platform_statistics_profit_history` | hour x ssp x dsp x manager ids | impressions, spends | Date group `history` (manager as of insert time) |
| `platform_statistics` | raw | everything | Anything the above lack (day/week/hour grain, geo, creative, `netProfit` with deals...) |

Rules:

- A coarser table is only valid if the requested period boundaries align with its grain. Monthly tables cannot
  answer 5-14 March; the repo switches to them only when the interval is whole months/years and the date column
  is not finer (`notSuitableDateColumns`). `[repo]` that branch calls `dto->setTimezone(0)`: monthly/yearly
  buckets are built from `YMD` with no per-company timezone shift, so timezone-shifted reports need raw or hourly.
- `[repo]` The metric must compile for the chosen table. Raw uses `SUM(x)`, aggregated uses `sumMerge(x)` or
  `finalizeAggregation(x)`. This is why a metric belongs in one registry compiled per table (target) and why a
  domain test "every metric resolves for every storage table that has its base measures" is required.
- Adding a table or changing selection logic needs a **golden parity check**: run the same report from raw and
  from the aggregate and compare totals (see `examples.md`, "Parity check"). Float32 sums can differ in the last
  digits between tables; compare with a tolerance, not equality, and round as the report does.
- Do not let hard-coded company-id lists diverge between tables: a change to one `$mappedColumns` copy must be
  made in all five or the same report returns different numbers by table.

## 7. Inserting data

- Insert in batches (10K-100K rows per insert) in `Native` or `JSONEachRow`; many tiny inserts create too many
  parts (`insert-batch-size`, `insert-async-small-batches`). Every insert also runs every MV on that table.
- Seeders should generate rows in memory and insert in large chunks; the workshop seeds ~14 months.
- Dictionary-dependent seeds: create MySQL reference data first, commit it, `SYSTEM RELOAD DICTIONARIES`
  (or the test helper `insertStatistics`, which reloads dictionaries), then insert statistics, because MV
  `dictGet` calls are evaluated at insert time.

## 8. No UPDATE / DELETE thinking

ClickHouse is append-oriented. `ALTER TABLE ... UPDATE/DELETE` are heavy asynchronous mutations that rewrite
parts (`insert-mutation-avoid-update`, `insert-mutation-avoid-delete`).

- A correction is a new fact: insert a compensating row (negative amounts) or a replacement version in a
  `ReplacingMergeTree` keyed for it. Summing tables then absorb it.
- A rename or reassignment is a **reference data** change in MySQL; ClickHouse picks it up via the dictionary. Do
  not rewrite statistics rows for it. This is the reason statistics store ids.
- Dropping old data: `DROP PARTITION` (cheap), not `DELETE`. Lightweight `DELETE FROM` exists but is a last resort.
- Rebuilding an aggregate: `TRUNCATE` the target and `INSERT INTO ... SELECT` from raw, or create a new table,
  fill it, and swap names (`EXCHANGE TABLES`).

## 9. Safe SQL from PHP

Client strings, identifier allowlists, operators and the access-scope rule are in
[laravel-best-practices](../laravel-best-practices/SKILL.md) section 1 and [security](../security/SKILL.md) R1-R2.
ClickHouse-specific syntax only:

- Server-side parameters: placeholders `{name:Type}` in the query, values sent as `param_name` (HTTP) - or the
  client's native-parameter binding (`smi2/phpclickhouse` supports native query parameters).
  Example: `WHERE dspId IN {ids:Array(UInt32)} AND YMD >= {from:Date}`.
- Identifiers (column and table names) cannot be parameters.
- The tinderbox builder escapes bound values but `selectRaw`, `whereRaw`, and the `$mappedColumns` strings are raw
  SQL: they must come from constants in code only.
- Ids are `UInt32/UInt64`: cast request ids to `int` in the DTO before they reach the builder.

## 10. Testing against a real ClickHouse

- Feature tests hit a real server (`tests/Concerns/InteractsWithClickHouse.php`): the trait recreates the
  `workshop_test` database once and truncates statistics before each test. Do not mock ClickHouse for SQL
  correctness; mocks cannot catch `sumMerge`, dictionary or view errors.
- Test setup order (`DatabaseTruncation` instead of transactions, `insertStatistics()` reloading dictionaries after
  MySQL rows exist) is owned by [phpunit-testing](../phpunit-testing/SKILL.md) section 4. Do not duplicate it here.
- Assert against hand-computed expected values from a tiny dataset (2-3 rows), not against "whatever the query
  returned". Include: a company on both sides, a renamed company, a loss-making company, a SWYM deal, and a
  zero-spend row (divisor guard).
- Add a **schema test** per object in `database/tests` (target): every MV target gets rows after one insert;
  every dictionary resolves a known id to a known name; every `dictGet` used in `$mappedColumns`/MetricRegistry
  names an existing dictionary and attribute.
- Parity tests: the same report over the same data from raw and from each aggregate must match (section 6).

## 11. Agent query safety

For ad-hoc queries an agent (or a person in a console) runs against the dev ClickHouse. Adapted from the official rule
`agent-query-safety` (see `references.md`). Setting names checked against the ClickHouse 24.8 settings list.

- Every exploratory query has `LIMIT` (start at 100-1000). `LIMIT` alone does not stop a full scan: also cap the scan.
- Bound the scan with `max_rows_to_read` or `max_bytes_to_read` (0 = unlimited by default, so set them explicitly).
- Set `max_execution_time` (for example 30 s) together with `timeout_before_checking_execution_speed = 0`. With the
  default grace period a query gets about 10 s before the check applies, so the time limit is not a strict wall clock.
- `max_estimated_execution_time` rejects a query whose projected runtime is too long before it does the work.
  `max_result_rows` with `result_overflow_mode = 'break'` caps output, but only to the next block boundary.
- Limits are checked per block, so a query can overshoot slightly.
- Filter on the ORDER BY prefix and the date/partition column; no `SELECT *` on `platform_statistics` without a
  date filter, `LIMIT` and scan caps.
- Go narrow to wide: `count()` for one day, then `LIMIT 10`, then the real aggregate. `EXPLAIN ESTIMATE` shows scan size.
- Per-query `SETTINGS` apply only if the author remembers them. The fence is the ClickHouse user: a settings profile
  plus `readonly` on the account used for ad-hoc queries (and for the app's report queries), and quotas for many small
  queries.

```sql
SELECT dspId, sum(impressions) AS imps
FROM platform_statistics
WHERE YMD >= today() - 7
GROUP BY dspId
ORDER BY imps DESC
LIMIT 100
SETTINGS max_execution_time = 30, max_rows_to_read = 1000000000, timeout_before_checking_execution_speed = 0
```

## Checklist before you finish a ClickHouse change

1. ORDER BY, partitioning and engine chosen up front and justified in the PR (cite the rule).
2. New dictionaries keyed by id, `UInt64`, with a LIFETIME and a source user with read-only access.
3. Every `-State` has a matching `-Merge` on read; no `FINAL` on Summing/Aggregating tables.
4. Ratios computed from sums with a zero guard; totals recomputed from base measures.
5. Same numbers from every eligible source table (parity test).
6. No client string reaches SQL except as a bound parameter or via an allowlist.
7. Feature test on a real ClickHouse with hand-computed expectations.
8. Numbers on the seed unchanged, or an approved spec lists the change (CON-03, NFR-01).

More worked SQL: `examples.md`. Sources: `references.md`.
