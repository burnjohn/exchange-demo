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

## Tool and library notes

## Open questions
