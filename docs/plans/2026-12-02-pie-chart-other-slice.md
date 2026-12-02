---
spec: ../specs/2026-12-02-pie-chart-other-slice.md
status: approved
date: 2026-12-02
mode: small
base: 10fbccf
---

# Plan: "Other" slice in the share pie charts

## Overview
Both report tabs build their pie chart data inline and never count the rows outside the top 20, so
"other" is always 0. Move the computation into one tested helper used by both tabs, and add the first
frontend test runner so the helper is tested in `verify.sh`.

Mode: **small** (4 tasks, frontend only, no contract). By the rules the main session would do it itself;
for this trial run the single lane is handed to an `implementer` to exercise the lane workflow.

## Lanes

### L1 — frontend
- **Runs:** alone (no other lanes, no contract)
- **Owned paths:** `package.json`, `package-lock.json`, `vite.config.mjs`, `vitest.config.mjs`, `resources/js/lib/finance/**`, `resources/js/views/finance/financialReport/FinancialReportAll.vue`, `resources/js/views/finance/financialReport/FinancialReportAllProfitBy.vue`, `resources/js/AGENTS.md`, `scripts/verify.sh`
- **Skills:** `vue2-best-practices`, `frontend-architecture`
- **Gotchas:**
  - npm runs inside the `node` container (`docker compose exec -T node …`); `node_modules` is a named
    Docker volume, so install there and commit the updated `package-lock.json`.
  - The stack is Vite 5 and Vue 2.7: pick a Vitest major that supports Vite 5.
  - `lineChartData` in both views sorts `tableItems` in place (`Array.prototype.sort` on a computed
    array), so the order of `tableItems` is not stable between computeds. The helper must not depend on
    input order.
  - Do not grow the big views: the views only call the helper (`resources/js/AGENTS.md`).
  - `routes.json` and `public/build/` are generated; do not edit them.
- **Tasks:**
  - T1 Add Vitest as a dev dependency with an `npm test` script (`vitest run`, quiet reporter) and a
    config that finds `resources/js/**/*.test.js` — AC-6 — test: a trivial run finds 0 failures —
    check: `docker compose exec -T node npm test`
  - T2 Add `resources/js/lib/finance/shareChart.js` with a pure function that takes rows, the name column,
    the measure key and the limit (default 20) and returns the chart rows with the header first; plus
    `shareChart.test.js` — AC-1, AC-2, AC-3, AC-4 — tests: 25 rows (top 20 + Other = sum), exactly 20 rows
    (no Other), 3 rows, empty, repeated name, input order does not matter — check:
    `docker compose exec -T node npx vitest run resources/js/lib/finance`
  - T3 Replace `pieChartData` in both views with the helper: Financial Report uses `netProfitTotal` and the
    header `["Name", "Net Profit"]`, Profit By uses `profitTotal` and `["Name", "Profit"]` — AC-5 — test:
    the helper tests + `scripts/verify.sh --scope frontend` — check: `scripts/verify.sh --scope frontend`
  - T4 Make `scripts/verify.sh --scope frontend` run `npm test` before the build, failing on a non-zero
    exit or when no test passed; add the narrow test commands to `resources/js/AGENTS.md` (replace "No
    frontend tests yet") — AC-6 — test: `scripts/verify.sh --scope frontend` prints the test summary —
    check: `scripts/verify.sh --scope frontend`

## Contracts
None.

## Dependency graph
```mermaid
flowchart LR
    T1 --> T2 --> T3
    T1 --> T4
```

## AC coverage
| AC | Task | Test |
|---|---|---|
| AC-1 | T2 | `shareChart.test.js`: more than 20 rows |
| AC-2 | T2 | `shareChart.test.js`: exactly 20 rows, 3 rows, empty |
| AC-3 | T2 | `shareChart.test.js`: slices sum to the total in every case |
| AC-4 | T2 | `shareChart.test.js`: repeated name |
| AC-5 | T3 | both views import the helper; reviewer reads the diff |
| AC-6 | T1, T4 | `scripts/verify.sh --scope frontend` output |

## Golden snapshots
None may change.

## Risks
- A Vitest version that needs Vite 6 breaks the build → pin a Vite 5-compatible major; T4's build step
  catches it.
