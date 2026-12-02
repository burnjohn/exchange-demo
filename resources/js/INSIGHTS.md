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

### 2026-12-02 — `lineChartData` sorts `tableItems` in place
`lineChartData` in `views/finance/financialReport/FinancialReportAll.vue:643-644` and
`FinancialReportAllProfitBy.vue:453` calls `.sort()` on the computed `tableItems` array, which mutates it. Any
other computed that reads `tableItems` sees an order that depends on which computed ran first. New code that
reads `tableItems` must not depend on its order (the pie helper `lib/finance/shareChart.js` sorts its own
copy). Found independently by the implementer and the reviewer in the B1 run (commit 98a94cb).

## What doesn't work

## Tool and library notes

## Open questions

### 2026-12-02 — The "Other" pie slice never appears on the demo seed
The share pie charts show the top 20 rows plus "Other" (`lib/finance/shareChart.js`, limit 20). The demo seed
has 14 SSP and 12 DSP companies (`database/seeders/ReferenceDataSeeder.php`), and the Profit By groupings
have 4–7 rows, so every chart on the demo data has 20 rows or fewer and "Other" is never drawn, before or
after the B1 fix. Only the unit tests with 25 rows exercise it. To show the fix in a workshop, either the
seed needs more than 20 companies on one side or the demo needs a lower limit. Owner: Ivan.
