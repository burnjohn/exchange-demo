---
status: current
date: 2026-12-03
---

# Data model: what is stored where

What the two databases hold today, read from the migrations in [`../../mysql/`](../../mysql/) and the SQL in
[`../../clickhouse/`](../../clickhouse/). If this page and those files disagree, the files win and this page is a
bug. How the two stores work together: [overview.md](overview.md).

```mermaid
erDiagram
    companies ||--o{ ssp_companies : "company_id"
    companies ||--o{ dsp_companies : "company_id"
    companies ||--o{ company_links : "company_id"
    ssp_companies ||--o| company_links : "supply_account_id"
    dsp_companies ||--o| company_links : "demand_account_id"
    ssp_companies ||--o{ ssp_settings : "account_id"
    dsp_companies ||--o{ dsp_settings : "account_id"
    users ||--o{ ssp_companies : "account_manager_id, manager_id"
    users ||--o{ dsp_companies : "account_manager_id, manager_id"
```

## MySQL: reference data people edit

| Table | What one row is | Key columns | Migration |
|---|---|---|---|
| `users` | A person of the exchange (an account manager or a sales manager) | `id`, `name`, `email` (unique), `role` | [`0001_01_01_000000_create_users_table.php`](../../mysql/0001_01_01_000000_create_users_table.php) |
| `companies` | A real business, the identity behind its accounts. The name is a label only | `id`, `name` | [`2026_12_02_000001_create_companies_table.php`](../../mysql/2026_12_02_000001_create_companies_table.php) |
| `ssp_companies` | A **supply account** (a seller, SSP) | `id`, `company_id` → `companies`, `name` (unique), `account_manager_id` and `manager_id` → `users`, `potential`, `status`, `country`, `integration_date`, `date_lost` | [`…000001_create_ssp_companies_table.php`](../../mysql/2026_10_27_000001_create_ssp_companies_table.php), `company_id` from [`…000002_add_company_id…`](../../mysql/2026_12_02_000002_add_company_id_to_ssp_and_dsp_companies.php) |
| `dsp_companies` | A **demand account** (a buyer, DSP); same columns as `ssp_companies` | as above | [`…000002_create_dsp_companies_table.php`](../../mysql/2026_10_27_000002_create_dsp_companies_table.php), `company_id` as above |
| `ssp_settings` | A supply **endpoint**: one technical integration of a supply account. Its `id` is the `sspId` in the statistics | `id`, `account_id` → `ssp_companies.id`, `statname`, `region`, integration flags (`vast`, `prebid`, `pow`, `nimbus`, `getpublica`, `scanned_by_human`) | [`…000003_create_ssp_settings_table.php`](../../mysql/2026_10_27_000003_create_ssp_settings_table.php), `account_id` from [`…000004_add_account_id…`](../../mysql/2026_12_02_000004_add_account_id_to_settings_tables.php) |
| `dsp_settings` | A demand endpoint. Its `id` is the `dspId` in the statistics | `id`, `account_id` → `dsp_companies.id`, `keyname`, `region`, `revenue_share`, `use_vast`, `use_prebid`, `traffic_quality_settings` | [`…000004_create_dsp_settings_table.php`](../../mysql/2026_10_27_000004_create_dsp_settings_table.php), `account_id` as above |
| `company_links` | A supply account and a demand account confirmed as one company (who linked them and when) | `company_id`, `supply_account_id` (unique), `demand_account_id` (unique), `linked_by`, `linked_at` | [`2026_12_02_000003_create_company_links_table.php`](../../mysql/2026_12_02_000003_create_company_links_table.php) |
| `swym_ai_deals` | A SWYM deal with its margin; it affects net profit | `id`, `name`, `margin` | [`2026_10_27_000005_create_swym_ai_deals_table.php`](../../mysql/2026_10_27_000005_create_swym_ai_deals_table.php) |

Notes:

- `account_id` on `ssp_settings` / `dsp_settings` replaced a `company_name` column (the migration filled it by
  name once and dropped the name). Nothing joins by name any more.
- `company_id` on accounts is nullable: an account without a company is allowed.
- There is no separate roles or managers table: a manager is a `users` row, the role is the `users.role` string.

## ClickHouse: statistics, appended and aggregated

### Raw table

| Table | Engine, partition, order | What it holds |
|---|---|---|
| `platform_statistics` | `MergeTree`, `PARTITION BY YMD`, ordered by hour, `sspId`, `dspId` and the other dimensions | One row per hour (`YMD`, `YMDH`) and combination of dimensions: supply endpoint `sspId`, demand endpoint `dspId`, advertiser, campaign, creative, traffic/device/request type, site or app, publisher, geography, OS, browser, size, deals, placement, `inventoryId` (`'nopay'` marks unpaid inventory). Measures: `requests`, `impressions`, `bids`, `wins`, `clicks`, `conversions`, `backfills`, `views*`, and money `sspSpend` (the seller-payout column), `dspSpend` (the buyer-spend column), `dmpSpend`, `agencySpend`. Metric formulas over these columns, with their exceptions, live only in the backend `MetricRegistry` |

Source: [`02_platform_statistics.sql`](../../clickhouse/02_platform_statistics.sql).

### Materialized views (written on every insert into `platform_statistics`)

| View | Engine | Grain | What it is for |
|---|---|---|---|
| `endpoints_hourly_statistics` | `SummingMergeTree` | hour × `sspId` × `dspId` × `nopay` | Fast hourly totals of `impressions`, `sspSpend`, `dspSpend` per endpoint pair |
| `monthly_platform_statistics` | `AggregatingMergeTree` (`sum` states) | month × endpoints × the main dimensions | Monthly reports; measures stored as `AggregateFunction(sum, …)` |
| `yearly_platform_statistics` | `AggregatingMergeTree` (`sum` states) | year × the same dimensions | Yearly reports. Reads `platform_statistics` directly, not the monthly view (see [`../../AGENTS.md`](../../AGENTS.md) → Rules) |
| `platform_statistics_profit_history` | `SummingMergeTree` | hour × endpoints × the four managers × `nopay` | "Profit by" manager reports. The manager ids are looked up through dictionaries **at insert time**, so the row keeps the manager assigned when the traffic happened |

Which table a report reads is chosen in the backend (`TableSelector`): see
[backend architecture](../../../backend/docs/architecture/overview.md).

### Dictionaries (read MySQL, refresh about once a minute)

All are `LAYOUT(FLAT())` with `LIFETIME` set at install time; source: [`01_dictionaries.sql`](../../clickhouse/01_dictionaries.sql).

| Dictionary | MySQL source | Key → attributes |
|---|---|---|
| `sa_ssp` | `ssp_settings` | endpoint `id` → `account_id`, `statname`, `region`, integration flags |
| `sa_dsp` | `dsp_settings` | endpoint `id` → `account_id`, `keyname`, `region`, … |
| `sa_ssp_account` | `ssp_companies` | account `id` → `company_id`, `name`, managers, `potential`, `status`, `country`, dates |
| `sa_dsp_account` | `dsp_companies` | the same for demand accounts |
| `sa_company` | `companies` | company `id` → `name` (label) |
| `sa_exchange_users` | `users` | user `id` → `name` |
| `sa_swym_deals` | `swym_ai_deals` | deal `id` → `name`, `margin` |
| `sa_ssp_working_account_managers`, `sa_dsp_working_account_managers` | `ssp_companies` / `dsp_companies` where `account_manager_id IS NOT NULL` | manager id → "working" (assigned to at least one account) |
| `sa_ssp_working_sales_managers`, `sa_dsp_working_sales_managers` | the same where `manager_id IS NOT NULL` | manager id → "working" |

The lookup chain from a statistics row to a company is by id only:

```
platform_statistics.sspId ─ sa_ssp ─► account_id ─ sa_ssp_account ─► company_id ─ sa_company ─► name (label)
platform_statistics.dspId ─ sa_dsp ─► account_id ─ sa_dsp_account ─► company_id ─ sa_company ─► name (label)
```

Some columns reference dictionaries that do not exist in this sandbox (`tz_new`, `formats`, `sa_deviceType`,
`sa_swym_integration`); selecting them fails ([root AGENTS.md](../../../AGENTS.md) → Gotchas).

## Demo data

The seed ([`../../seed/`](../../seed/)) fills both stores: reference data first, then statistics, then companies
and links (ClickHouse resolves managers through MySQL at insert time). Its sizes and the cases the rules need are
listed in [`../../AGENTS.md`](../../AGENTS.md) → Where things are and Rules; `database/tests/SeedCasesTest.php`
checks them.
