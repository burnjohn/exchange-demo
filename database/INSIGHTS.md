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

### 2026-12-03 — The seed cannot show a traffic funnel or a country mix as it is
`StatisticsSeeder::makeRow()` and `sliceRow()` set `'wins' => $impressions`, so render rate (impressions ÷ wins)
is always 100%. `country` is the seller company's own `country` (one per pair, picked from 6 codes in the
factories), so a seller's traffic has exactly one country and the exchange has at most 6, which means no "Other"
row. `sliceRow()` also picks `deviceType` 1–4 at random and only `$slices` random hours a day. Any chart by wins,
country, device or hour needs demo-path changes first. Keep them in the slices > 1 path (see the entry below).

### 2026-12-03 — Seed density changes only the `mt_rand` sequence after `getTradingPairs()`
`StatisticsSeeder` draws trading pairs first and then consumes `mt_rand` per day in `makeRow()`. Slicing
(`sliceRow()`, when `workshop.statistics_slices_per_day` > 1) draws extra numbers, so the demo numbers differ from
the golden ones, while slices = 1 stays identical to the golden seed. Never add a random draw to the slices = 1 path;
it would shift all 46 golden snapshots.

## What doesn't work

## Tool and library notes

### 2026-12-03 — The migration spec says name-keyed dictionaries stay; the SQL has none
`docs/specs/2026-12-02-migration-to-target-architecture.md` (R8 row) says `sa_ssp_company` / `sa_dsp_company` stay
because settings reference accounts by name. `database/clickhouse/01_dictionaries.sql` defines no such dictionary and
`2026_12_02_000004_add_account_id_to_settings_tables.php` drops `company_name` from the settings tables. Trust the
SQL and `database/docs/architecture/data-model.md`; the spec row is stale.

## Open questions

### 2026-12-02 — The seed has no company on both sides, though the scenarios name one
`ReferenceDataSeeder` has BrightBid only in `DSP_COMPANIES` and no "Bright Bid Inc." seller; no seller and buyer
share a name. `docs/product/user-scenarios.md` (UC-03, UC-04, UC-10) and DEMO-AC-3 assume it exists ("names must
exist in the demo seed"). Any by-company report, cabinet mock or test built on today's seed has zero both-sided rows.
Who answers: the R7 spec author, when the seed is extended (with tests that depend on seed numbers).
