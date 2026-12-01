# ClickHouse examples (exchange workshop)

All SQL targets ClickHouse 24.8. Run read-only probes against the local stack
(`http://localhost:18123`, user `workshop`). Create scratch objects in a throwaway database, never in the demo one.

## Weighted ratio from sums

```sql
-- Margin % per month: sum first, divide once. Never avg(margin).
SELECT
    toStartOfMonth(YMD)                                    AS month,
    sum(dspSpend)                                          AS dspSpend,
    sum(dspSpend) - sum(sspSpend)                          AS grossProfit,
    if(sum(dspSpend) = 0, 0,
       round((sum(dspSpend) - sum(sspSpend)) / sum(dspSpend) * 100, 2)) AS marginPct
FROM platform_statistics
GROUP BY month
ORDER BY month;
```

Same over an aggregating table (`sumMerge` on each state column):

```sql
SELECT
    month,
    sumMerge(dspSpend) AS dspSpend,
    if(sumMerge(dspSpend) = 0, 0,
       round((sumMerge(dspSpend) - sumMerge(sspSpend)) / sumMerge(dspSpend) * 100, 2)) AS marginPct
FROM monthly_platform_statistics
GROUP BY month
ORDER BY month;
```

Total row: recompute from base measures of all rows, not from the displayed percentages.

## Names after aggregation, ids in storage

```sql
-- Target shape (dictionaries keyed by id)
SELECT
    dspId,
    dictGetString('sa_dsp', 'company_name', toUInt64(dspId)) AS company,
    sum(dspSpend) AS spend
FROM platform_statistics
WHERE YMD >= {from:Date} AND YMD < {to:Date}
GROUP BY dspId
ORDER BY spend DESC
LIMIT 20;
```

Group by `dspId` and resolve the name last. A rename in MySQL then changes only `company`.

Legacy two-hop lookup that exists today (do not copy into new code):

```sql
dictGetUInt64('sa_dsp_company', 'manager_id',
              tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))
```

## Target dictionary shape keyed by id

```sql
CREATE DICTIONARY IF NOT EXISTS sa_company
(
    id     UInt64,
    name   String DEFAULT 'Unknown'
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}'
             db '{{database}}' table 'companies'
             invalidate_query 'SELECT max(updated_at) FROM companies'))
LIFETIME(MIN 30 MAX 60)
LAYOUT(FLAT());
```

`invalidate_query` returns a single value; the dictionary reloads only when it changes. It needs a column that
always changes on update (`updated_at`). Hard deletes do not move `max(updated_at)`: use a soft-delete flag or
accept the next full reload (no `invalidate_query`).

## State and merge, one level and two levels

```sql
-- level 1: raw -> monthly states
sumState(sspSpend) AS sspSpend           -- target column: AggregateFunction(sum, Float32)

-- read
SELECT month, sumMerge(sspSpend) FROM monthly_platform_statistics GROUP BY month;

-- level 2 (cascade): monthly states -> yearly states; use the *MergeState* combinator
sumMergeState(sspSpend) AS sspSpend      -- NOT sumState(sspSpend)

-- level 2 into a plain Summing target
sumMerge(sspSpend) AS sspSpend           -- target column: Float64 in a SummingMergeTree
```

## Cascade probe (verify the README claim in a scratch database)

```sql
CREATE DATABASE probe;
CREATE TABLE probe.raw (d Date, id UInt32, v UInt32) ENGINE = MergeTree ORDER BY (d, id);
CREATE MATERIALIZED VIEW probe.m1
  ENGINE = AggregatingMergeTree ORDER BY (m, id)
  AS SELECT toStartOfMonth(d) AS m, id, sumState(v) AS v FROM probe.raw GROUP BY m, id;
CREATE MATERIALIZED VIEW probe.m2
  ENGINE = AggregatingMergeTree ORDER BY (y, id)
  AS SELECT toStartOfYear(m) AS y, id, sumMergeState(v) AS v FROM probe.m1 GROUP BY y, id;

INSERT INTO probe.raw VALUES ('2026-03-05', 1, 10), ('2026-04-09', 1, 5);
SELECT y, id, sumMerge(v) FROM probe.m2 GROUP BY y, id;   -- expect 15
DROP DATABASE probe;
```

If `m2` stays empty on 24.8, record the exact version (`SELECT version()`) and the DDL, then update the README
sentence. If it works, the README's "does not trigger" explanation is wrong for the cause that was observed.

## Parity check (raw vs aggregate)

```sql
SELECT
  (SELECT round(sum(dspSpend), 2) FROM platform_statistics
     WHERE YMD >= '2026-01-01' AND YMD < '2026-04-01') AS raw_total,
  (SELECT round(sumMerge(dspSpend), 2) FROM monthly_platform_statistics
     WHERE month >= '2026-01-01' AND month < '2026-04-01') AS monthly_total,
  abs(raw_total - monthly_total) <= 0.0001 * greatest(1, abs(raw_total)) AS ok;
```

Float32 sums can differ slightly; pick a tolerance in a spec and test it. Repeat per metric and per eligible table.

## Dictionary health probes

```sql
SELECT name, status, element_count, loading_duration, last_exception
FROM system.dictionaries WHERE database = currentDatabase();

SYSTEM RELOAD DICTIONARY sa_ssp;      -- after changing MySQL data in a test
SELECT dictGet('sa_swym_deals', 'margin', toUInt64(1));
SELECT dictHas('sa_swym_deals', toUInt64(999));   -- 0 for unknown id
```

## Parameterized query (HTTP)

```bash
curl -s -u workshop:secret 'http://localhost:18123/' \
  --data-urlencode 'query=SELECT sum(dspSpend) FROM platform_statistics WHERE dspId = {id:UInt32} AND YMD >= {from:Date}' \
  --data-urlencode 'param_id=7' --data-urlencode 'param_from=2026-01-01'
```

Identifiers cannot be bound. Map a client field name to an expression through an allowlist.

## Backfill a new materialized view

```sql
-- 1. create the MV (applies to new inserts only)
-- 2. backfill history from raw into the same target, in bounded windows
INSERT INTO monthly_platform_statistics
SELECT ... FROM platform_statistics
WHERE YMD >= '2025-01-01' AND YMD < '2025-02-01';
```

Pause or coordinate live inserts during the window so a row is not counted twice (once via the MV, once via backfill).
