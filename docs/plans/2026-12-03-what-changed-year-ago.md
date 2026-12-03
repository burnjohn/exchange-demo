---
spec: ../specs/2026-12-03-what-changed-year-ago.md
status: approved         # approved by the person 2026-12-03; the plan is deleted after merge
date: 2026-12-03
mode: big
base: 838908b            # plan commit; tag cmp-base-year-ago = 3d2fd19
---

# Plan: "What changed" against the same period last year

## Overview
"What changed" gains a "Compare with" choice: the previous period (today's behaviour, still the default) or the
same calendar dates one year earlier, cut for a period that ends today and for Feb 29, with a notice when the
year-ago period has no data or only some of it. "What changed" also becomes an item in the exchange header
nav. Kinds, thresholds, order and formulas stay as they are.

## Decisions taken with the person (2026-12-03, while planning)
- **AC-7 "compare the covered days only" cuts both windows.** When data starts on day D inside the year-ago
  period, the system compares D … baseline end against D + 1 year … period end (Sep – Nov 2026 vs Sep – Nov 2025
  with data from 1 Oct 2025 → Oct 1 – Nov 30 2026 vs Oct 1 – Nov 30 2025). The card figures then cover the
  compared days, not the whole period; the heading, the period select and "Open in the report" (AC-9) keep the
  whole period.
- **The `compare` echo is always sent.** The existing `company-changes` golden snapshot gains exactly one line,
  `"compare": "previous"`; every number in it stays byte-identical. That is the only allowed diff to it.

## Lanes

### L0 — contract
- **Runs:** first, alone, committed before L1 and L2
- **Owned paths:** `backend/api/openapi.yaml`, `docs/architecture/api-contract.md`, `ui/src/api/contract.js`, `ui/src/mocks/fixtures/changes-*.json`, `ui/src/mocks/catalog.js`, `ui/src/mocks/README.md`, `ui/tests/contract/**`, `ui/tests/fixtures/**`
- **Skills:** `security`, `frontend-architecture`
- **Gotchas:**
  - `openapi.yaml` is the contract: only add things. No field is removed or renamed; `compare` stays optional
    with default `previous`.
  - `CompanyChangesRequest` has `additionalProperties: false`. The backend FormRequest mirrors it in L1, not here.
  - Fixtures are validated against `openapi.yaml` (`docker compose run --rm ui-tests contract`) and by the Vitest
    fixture invariants (`ui/tests/fixtures/*.test.js`). Fixture numbers must follow the kinds' rules (3 % **and**
    $1,000).
  - Nothing under `ui/src/components` or `ui/src/reports` imports `src/mocks` (boundaries test).
- **Tasks:**
  - T1 OpenAPI: `compare` enum `[previous, year]` with a description of both; response gains a required `compare`
    (enum, echo) and an optional `coveredFrom` (date, only when the year-ago period is partly covered);
    `previousPeriod` is described as "the baseline period" (cut as in AC-3/AC-4/AC-7). Update the
    `company-changes` part of `docs/architecture/api-contract.md`. JSDoc types and the `CHANGES_COMPARE_YEAR`
    constant (next to `CHANGES_COMPARE_PREVIOUS`) in `ui/src/api/contract.js` — AC-2, AC-6, AC-7, AC-8 — test:
    the existing `ui/tests/contract/*.contract.test.js` stay green with the new shape — check:
    `docker compose exec -T ui npx vitest run tests/contract`
  - T2 Contract fixtures and catalog: `changes-year` (Sep – Nov 2026 vs Sep – Nov 2025, `compare: year`, covered
    from 2025-10-01: compared Oct – Nov; every kind present), `changes-year-no-data` (a period whose year-ago period
    has no data, `hasData: false`, only `new`/`loss`), and `compare: "previous"` added to the existing
    `changes-*.json` — AC-5, AC-6, AC-7 — test: `ui/tests/fixtures/changes.test.js` (cases for both new fixtures)
    + `docker compose run --rm ui-tests contract` — check:
    `docker compose exec -T ui npx vitest run tests/fixtures tests/contract`

### L1 — backend
- **Runs:** after L0, parallel with L2
- **Owned paths:** `backend/src/Domain/Reporting/**`, `backend/src/Application/Reporting/**`, `backend/src/Presentation/Http/**`, `backend/tests/**`, `backend/INSIGHTS.md`
- **Skills:** `onion-architecture`, `phpunit-testing`
- **Gotchas:**
  - Do not touch `backend/api/openapi.yaml` (L0 owns it). If it is wrong, stop and hand off.
  - Both windows go through `StatisticsStore` and the `by-company` report. Do not write new SQL or a metric
    expression; nothing in `MetricRegistry` changes.
  - Date arithmetic is pure Domain (no Laravel, no Carbon facade); follow `PreviousPeriod`.
    `DateTimeImmutable::modify('-1 year')` on Feb 29 gives Mar 1, so clamp to the last day of February (AC-4).
  - 403 for a buyer/seller comes from `CompanyChangesHttpRequest::authorize()` **before** validation; keep that
    order for `compare=year` (AC-12).
  - `ReportRequestValidationTest::test_company_changes_unknown_kind_compare_and_extra_fields_are_422` asserts
    today that `compare=year` is 422. Change it to an unknown value (`week`), do not delete it.
  - Golden runs as its own suite (`--testsuite=Golden`); `--filter=Company` also matches golden case names. The
    Golden seed is frozen at 2026-12-01 with data from Oct 2025. Regenerate only `company-changes` (one added line)
    and the new `company-changes-year`; every other snapshot stays byte-identical.
  - Tests clean MySQL with `DatabaseTruncation`, and ClickHouse dictionaries are reloaded explicitly
    (`InteractsWithClickHouse`).
- **Tasks:**
  - T3 Domain `YearAgoPeriod::of(from, to)`: same calendar dates one year back; Feb 29 (in the period or in its
    year-ago period) ends on the last day of February; a period that ends today is cut to the same days, as in
    `PreviousPeriod`. Plus a pure helper that cuts both windows to the covered days (`coveredFrom` → baseline from
    = coveredFrom, period from = coveredFrom + 1 year, clamped) — AC-3, AC-4, AC-7 — test:
    `tests/Unit/Domain/Reporting/YearAgoPeriodTest.php` (Sep–Nov 2026 → Sep–Nov 2025; Dec 1–3 2026 → Dec 1–3 2025;
    Feb 2028 → Feb 2027; Feb 28 2027 → Feb 29 2026 is not invented; a period over a year long) — check:
    `docker compose exec -T backend php artisan test --compact --filter=YearAgoPeriodTest`
  - T4 Request: `compare` accepts `previous|year` (unknown → 422); the controller passes it through; 403 for
    buyer and seller with `compare=year` — AC-8 (server side), AC-12 — test:
    `tests/Contract/ReportRequestValidationTest.php` (year → 200, `week` → 422),
    `tests/Feature/Access/CompanyChangesAccessTest::test_a_buyer_and_a_seller_get_403_for_the_year_ago_comparison`
    — check: `docker compose exec -T backend php artisan test --compact --filter='ReportRequestValidationTest|CompanyChangesAccessTest'`
  - T5 `RunCompanyChanges` takes the baseline: `previous` → `PreviousPeriod` (unchanged), `year` → `YearAgoPeriod`;
    response echoes `compare`. For `year` only: find the first day with a deal on the exchange inside the baseline
    (by-company report by day, no manager filter); none → `hasData: false` (AC-6); after the baseline start → cut
    both windows (T3 helper), `previousPeriod` = the compared baseline, `coveredFrom` = that day (AC-7). The
    kinds, thresholds, order, counts, deal dates and the `kind`/`manager` filters stay as they are — AC-2, AC-3,
    AC-6, AC-7 — test: `tests/Feature/Reporting/CompanyChangesYearAgoTest.php` (every kind against the year-ago
    period on a fixed insert; a mid-month period; no year-ago data; partly covered year-ago data; figures equal
    the by-company rows of the compared windows; manager and kind filters) — check:
    `docker compose exec -T backend php artisan test --compact --filter=CompanyChanges`
  - T6 Contract and golden: `OpenApiResponseTest` case with `compare=year` (partly covered); new golden case
    `company-changes-year` (Sep – Nov 2026, `compare: year`) and its snapshot; the `company-changes` snapshot
    regenerated with exactly the `"compare": "previous"` line added — AC-2, AC-7, the spec's Numbers — test:
    `tests/Contract/OpenApiResponseTest.php`, `tests/Golden/GoldenSnapshotTest` — check:
    `docker compose exec -T backend php artisan test --compact --testsuite=Golden` then `git diff --stat backend/tests/Golden/snapshots`
    (only those two files) and `scripts/verify.sh --scope backend`

### L2 — frontend
- **Runs:** after L0, parallel with L1
- **Owned paths:** `ui/src/stores/changes.js`, `ui/src/stores/useCompanyChanges*.js`, `ui/src/stores/periods.js`, `ui/src/reports/exchange/WhatChanged*`, `ui/src/reports/exchange/exchangeCopy.js`, `ui/src/reports/exchange/urlState.js`, `ui/src/reports/screenHeader.js`, `ui/src/components/AppHeader/**`, `ui/src/mocks/mockTransport*.js`, `ui/src/mocks/generate.mjs`, `ui/src/mocks/fixtures/changes-year*.json`, `ui/tests/whatChanged.test.js`, `ui/tests/urlState.test.js`, `ui/tests/router.test.js`, `ui/tests/ui/__screenshots__/**`, `ui/INSIGHTS.md`
- **Skills:** `vue2-best-practices`, `frontend-architecture`
- **Gotchas:**
  - No business rules in the UI: the baseline dates, `hasData` and `coveredFrom` come from the response. The
    only client date logic is the **label** of the "Same period last year (…)" option before a request (AC-1);
    once data arrives, every baseline label uses the response's `previousPeriod`.
  - Kit controls only: "Compare with" is a `SelectField` with a `tip`, never a native `<select>`.
  - Report parameters live in the URL: `compare=year` only when it is not the default; an unknown value →
    `previous` (AC-8). Switching the baseline keeps `kind` and `manager`.
  - "Open in the report" (`exchangeLink`) and the Totals link "What changed since …" must not carry `compare`
    (AC-9, AC-10).
  - Stories: names end with ` · AC-n`, the screen stories carry `tags: ['screen']` and `layout: 'fullscreen'`, play
    stories carry `tags: ['layout']`; nothing imports `src/mocks` from `src/reports`. The mock transport answers
    `compare: year` from the L0 fixtures.
  - The new nav item changes the header of every exchange screen: screenshot baselines are rewritten **only
    inside `ui-tests`** (`docker compose run --rm ui-tests screens --update`), never on macOS. Review every PNG diff.
- **Tasks:**
  - T7 View model: `compare` in the screen filters (default `previous`), the request carries it, the options
    "Previous period (<months>)" / "Same period last year (<months>)", the baseline label from
    `previousPeriod`, the heading/lead/bar/empty copy of AC-5, the no-data notice of AC-6, the partial notice
    "Data from 1 Oct 2025: Sep 2025 is not compared" of AC-7 — AC-1, AC-2, AC-5, AC-6, AC-7 — test:
    `ui/tests/whatChanged.test.js` + `ui/src/stores/useCompanyChanges.test.js` (labels, request, copy, notices on
    the L0 fixtures) — check: `docker compose exec -T ui npx vitest run tests/whatChanged.test.js src/stores`
  - T8 URL state: `parseChangesQuery`/`changesStateToQuery` carry `compare=year`, an unknown value falls back to
    previous; `exchangeLink` and the Totals link are unchanged — AC-8, AC-9, AC-10 — test:
    `ui/tests/urlState.test.js` — check: `docker compose exec -T ui npx vitest run tests/urlState.test.js`
  - T9 Screen: the "Compare with" `SelectField` in the filter row (with `tip`), the store reloads on `compare`,
    the URL updates, the partial notice next to the no-data notice — AC-1, AC-8 — test: `ui/tests/whatChanged.test.js`
    (mount, switch, URL) — check: `docker compose exec -T ui npx vitest run tests/whatChanged.test.js`
  - T10 Header nav: "What changed" after "Financial report", `current` on the What changed screen; buyer, seller
    and both-sided headers unchanged — AC-11 — test: `ui/src/components/AppHeader/AppHeader.test.js` + a
    `screenHeader` case in `ui/tests/whatChanged.test.js` — check:
    `docker compose exec -T ui npx vitest run src/components/AppHeader tests/whatChanged.test.js`
  - T11 Mock transport and stories: `compare: year` answered from `changes-year*`; stories `Year ago · AC-1, AC-5`,
    `Year ago, partly covered · AC-7`, `Year ago, no data · AC-6`, `Open in the report, year ago · AC-9` (play),
    `Header nav · AC-11` — AC-1, AC-5, AC-6, AC-7, AC-9, AC-11 — test: `ui/src/mocks/mockTransport.test.js`, the
    story runner, traceability — check: `make storybook-build && docker compose run --rm ui-tests stories && docker compose run --rm -e TRACE_STRICT=1 ui-tests trace`
  - T12 Screenshot baselines: rewrite inside `ui-tests` for the new What changed stories and the exchange headers
    that gained the nav item; review each PNG diff — AC-5, AC-11 — test: `ui/tests/ui/screens.spec.js` — check:
    `scripts/verify.sh --scope ui`
  - T13 (added at the L0 hand-off) `generate.mjs` produces `changes-year` and `changes-year-no-data` (L0 wrote them by
    hand; the generator wipes `fixtures/*.json` and throws on a catalog case without a file). The regenerated files
    keep L0's shape (AC-7 cut windows, `coveredFrom`); no other fixture changes — AC-6, AC-7 — test:
    `ui/tests/fixtures/changes.test.js` — check: `docker compose exec -T ui node src/mocks/generate.mjs && git diff --stat ui/src/mocks/fixtures && docker compose exec -T ui npx vitest run tests/fixtures tests/contract`

### L3 — ui-tests repair (added 2026-12-03, decided by the person)
- **Runs:** after L2; its own commit `fix(ui-tests): pre-existing failures`
- **Owned paths:** `ui/src/components/**/*.stories.js`, `ui/src/components/MultiSelect/**`, `ui/src/reports/**/*.stories.js`, `ui/tests/ui/**`, `ui/INSIGHTS.md`, `docker/ui-tests/entrypoint.sh`, `ui/vite.config.mjs`, `ui/tests/e2e/**`
- **Skills:** `vue2-best-practices`, `frontend-architecture`
- **Gotchas:**
  - These failures exist on the base `cmp-base-year-ago` (3d2fd19) before any of this run's code: 4 story tests
    (Exchange report "By period: Week … guard" and "Switch to Month brings the grid back" plays call
    `toHaveDisplayValue` on a `SelectField`, which is not a native select; "Persona from the toolbar" play;
    MultiSelect "Countries with a group" has 1 axe violation) and 114/176 stale screenshot baselines
    (backlog follow-up "rewrite the Storybook screenshot baselines").
  - Fix the test, not the behaviour: a play asserts what the user sees (the SelectField's shown value); a real
    product bug found on the way is reported, not fixed silently. An axe violation is fixed in the component
    (accessible name, role), not by disabling the rule.
  - Buyer, seller and both cabinets render 10 px taller from the filter row down than their baselines; find out
    why (env drift vs a regression since the baselines were made) before rewriting them, and say which.
  - Baselines only inside `ui-tests` (`docker compose run --rm ui-tests screens --update`); `make storybook-build` first.
  - Do not change any What changed file (L2's work) or any non-story code outside `ui/src/components/MultiSelect/**`.
- **Tasks:**
  - T14 Story plays and axe green on the base failures — check: `make storybook-build && docker compose run --rm ui-tests stories`
  - T15 Screenshot baselines rewritten and reviewed (cabinet drift explained) — check: `scripts/verify.sh --scope ui`

## Contracts
| Contract | File | Lane |
|---|---|---|
| `company-changes` request (`compare: previous \| year`) and response (`compare`, `coveredFrom`, `previousPeriod` = baseline) | `backend/api/openapi.yaml` | L0 |
| The same shape for the SPA (JSDoc types, `CHANGES_COMPARE_YEAR`) | `ui/src/api/contract.js` | L0 |
| Fixtures of the year-ago response | `ui/src/mocks/fixtures/changes-year*.json` | L0 |

## Dependency graph
```mermaid
flowchart LR
    L0[L0 contract: T1-T2] --> L1[L1 backend: T3-T6]
    L0 --> L2[L2 frontend: T7-T12]
    L1 --> R[integrate, verify --full, reviewer]
    L2 --> R
```
L1 and L2 run in parallel (owned paths `backend/**` vs `ui/**` do not overlap; they meet only through L0).

## AC coverage
| AC | Task | Test |
|---|---|---|
| AC-1 | T7, T9, T11 | `ui/tests/whatChanged.test.js` (option labels); story `Year ago · AC-1, AC-5` |
| AC-2 | T5, T6 | `tests/Feature/Reporting/CompanyChangesYearAgoTest.php`; golden `company-changes-year` |
| AC-3 | T3, T5 | `tests/Unit/Domain/Reporting/YearAgoPeriodTest.php`; mid-month case in `CompanyChangesYearAgoTest` |
| AC-4 | T3 | `YearAgoPeriodTest` (Feb 2028 → Feb 2027) |
| AC-5 | T7, T11, T12 | `ui/tests/whatChanged.test.js` (copy); story `Year ago · AC-1, AC-5` |
| AC-6 | T5, T7, T11 | `CompanyChangesYearAgoTest` (no data); `whatChanged.test.js`; story `Year ago, no data · AC-6` |
| AC-7 | T3, T5, T7, T11 | `YearAgoPeriodTest` (cut); `CompanyChangesYearAgoTest` (partly covered); `OpenApiResponseTest`; story `· AC-7` |
| AC-8 | T4, T8, T9 | `ReportRequestValidationTest`; `ui/tests/urlState.test.js`; `whatChanged.test.js` (URL reproduces the screen) |
| AC-9 | T8, T11 | `ui/tests/urlState.test.js` (`exchangeLink` has no `compare`); story `Open in the report, year ago · AC-9` |
| AC-10 | T8 | `ui/tests/urlState.test.js` (Totals link opens the previous-period comparison) |
| AC-11 | T10, T11 | `AppHeader.test.js`, `screenHeader` case; story `Header nav · AC-11`; cabinet stories unchanged |
| AC-12 | T4 | `CompanyChangesAccessTest::test_a_buyer_and_a_seller_get_403_for_the_year_ago_comparison` |

## Golden snapshots
- **New:** `company-changes-year` (Sep – Nov 2026, `compare: year`, on the seed: partly covered from 2025-10-01).
- **Changed, one line only:** `company-changes` gains `"compare": "previous"` (decided with the person
  2026-12-03); no number changes.
- Every other snapshot stays byte-identical.

## Risks
- Coverage is measured on the whole exchange, not per manager: a manager whose companies started later still
  sees `hasData: true`, and their companies show as New → accepted by the spec's edge cases (New = no deals a
  year ago); the decision is recorded in L1's decisions report.
- With both windows cut (AC-7), card figures for the default period are Oct – Nov, not Sep – Nov, and differ from
  the Totals row for Sep – Nov 2026 → the partial notice says which days are compared; this was decided with the
  person.
- The nav item rewrites the screenshot baselines of every exchange screen → T12 runs only inside `ui-tests`, and
  the PR lists the PNGs.
- `PreviousPeriod` behaviour must not move (the default stays byte-identical) → T5 leaves the `previous` path
  as it is; the existing `CompanyChangesTest` and golden `company-changes` (one added line) prove it.
