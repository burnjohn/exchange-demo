# Decisions

Decisions made during a run that no spec or plan covered: an escalated question, a default chosen, a
contract changed mid-run. One entry per decision; `scripts/ship.sh` copies this file into the PR body.
Lasting architecture choices become ADRs, product behavior becomes PDRs (see
[docs/README.md](docs/README.md)); this file is the run's journal, not their replacement.

Entry: `- YYYY-MM-DD <spec or task id>: <decision> — why: <reason> — by: <orchestrator | person>`

## Current run
- 2026-12-02 SPEC-2026-12-02-pie-chart-other-slice: "Other" is hidden when there are 20 rows or fewer — why: slices still add up to the total, a 0 slice is noise — by: person
- 2026-12-02 SPEC-2026-12-02-pie-chart-other-slice: add Vitest as the first frontend test runner — why: the implementer writes tests with the code; there was no runner — by: person
- 2026-12-02 plan pie-chart-other-slice: small mode, but the lane goes to an implementer — why: trial run of the lane workflow — by: orchestrator
- 2026-12-02 plan pie-chart-other-slice: spec and plan approved together, one gate instead of two — why: trial run, fewer interruptions — by: orchestrator
- 2026-12-02 L1 (implementer): vitest pinned to 2.1.9 exact, test environment node, dot reporter, no passWithNoTests — why: matches exact pins, Vite 5 support, an empty run must fail — by: orchestrator (accepted)
- 2026-12-02 L1 (implementer): ties at the top-20 limit broken by name (localeCompare) — why: identical chart for any input order — by: orchestrator (accepted)
- 2026-12-02 L1 (implementer): missing or non-numeric measure counts as 0 — why: a bad value must not make the sum NaN — by: orchestrator (accepted)
- 2026-12-02 run: check-owned-paths now measures from the plan's base: commit, base moved to 10fbccf — why: comparing with main flagged the whole branch — by: orchestrator
