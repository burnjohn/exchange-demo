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

## What doesn't work

## Tool and library notes

## Open questions

### 2026-12-02 — The seed has no company on both sides, though the scenarios name one
`ReferenceDataSeeder` has BrightBid only in `DSP_COMPANIES` and no "Bright Bid Inc." seller; no seller and buyer
share a name. `docs/product/user-scenarios.md` (UC-03, UC-04, UC-10) and DEMO-AC-3 assume it exists ("names must
exist in the demo seed"). Any by-company report, cabinet mock or test built on today's seed has zero both-sided rows.
Who answers: the R7 spec author, when the seed is extended (with tests that depend on seed numbers).
