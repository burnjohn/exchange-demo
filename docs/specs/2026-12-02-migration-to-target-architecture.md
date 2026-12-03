---
id: SPEC-2026-12-02-migration-to-target-architecture
status: done
date: 2026-12-02
requirements: [CON-01, CON-02, CON-03, CON-05, NFR-01, NFR-03, RPT-01, RPT-02, RPT-03, ACC-01, ACC-02, ACC-03, ACC-04, ACC-05, CMP-01, EXP-01]
supersedes: none
---

# Spec: Migration from the legacy code to the target architecture

## Problem and why

The code is legacy: the backend lives in `app/` + `Modules/Statistic/`, the frontend in `resources/js/`,
formulas are copied across five models, the client sends raw columns that reach SQL, and access is not
enforced. [target-architecture.md](../architecture/target-architecture.md) describes where we are going.
This spec fixes **the order of the steps, what each step must achieve and how parity is proven**, so every
step can run through the workflow ([docs/process/workflow.md](../process/workflow.md)) as its own spec and
plan.

## Goals and non-goals

- Goal: reach the three parts, the onion backend, named reports, server-side access and company identity
  by id, in steps that each leave the repo green and runnable.
- Goal: prove at every step that the numbers did not change unless a spec says so.
- Non-goal: a rewrite. Legacy code is moved, then replaced path by path and deleted; it is not copied.
- Non-goal: new product behavior inside a structural step. Behavior changes have their own steps.
- Non-goal: the Vue 3 migration (CON-06), production deployment, sign-in (ACC-06).

## Steps

Each step is one PR and gets its own spec (`docs/specs/YYYY-MM-DD-r<N>-<slug>.md`) before it starts.

```mermaid
flowchart LR
    R0[R0 Safety net] --> R1[R1 Three parts]
    R1 --> R2[R2 Onion skeleton]
    R2 --> R3[R3 Metric registry]
    R2 --> R5[R5 Actor and access]
    R3 --> R4[R4 Named reports]
    R5 --> R4
    R4 --> R6[R6 Frontend on the API]
    R4 --> R7[R7 Company identity]
    R6 --> R8[R8 Remove legacy]
    R7 --> R8
```

| Step | What it achieves | Behavior change | Status |
|---|---|---|---|
| **R0. Safety net** | Golden snapshots of every API response and export the UI produces, on a frozen seed | none | **done** (2026-12-02) |
| **R1. Three parts** | `backend/`, `frontend/`, `database/` as separate parts with their own build and container | none | **done** (2026-12-02) |
| **R2. Onion skeleton** | `Domain`, `Application`, `Infrastructure`, `Presentation` layers with an automated layer check; legacy fenced off | none | **done** (2026-12-02) |
| **R3. Metric registry** | Every metric defined once and compiled for every statistics table | only where a PDR says so | **done** (2026-12-02) |
| **R4. Named reports** | Reports requested by name over a versioned API with an allow-list and an OpenAPI contract | new endpoints only | **done** (2026-12-02) |
| **R5. Actor and access** | Every request runs for an actor; buyer and seller get only their own data | buyer and seller views appear | **done** (2026-12-02) |
| **R6. Frontend on the API** | Report pages are configuration over shared components and use only the new API; persona switcher in the shell | UI only | **done** (2026-12-02) |
| **R7. Company identity by id** | One company with a supply and/or demand account, linked by id; the *by company* report | yes, by its own spec | **done** (2026-12-02) |
| **R8. Remove legacy** | No legacy layer, legacy routes or free-form columns left | none | **done** (2026-12-02); the name-keyed `sa_ssp_company` / `sa_dsp_company` dictionaries stay (settings reference accounts by name) |

R3 and R5 may run in parallel worktrees after R2; R6 and R7 may overlap after R4. Steps before R2 are
sequential.

## Acceptance criteria (EARS)

**Every step**

- **AC-1.** WHEN a migration step is merged, the repo SHALL pass `scripts/verify.sh --full`.
  _(observable: VERIFY OK in the step's PR)_
- **AC-2.** WHEN a migration step is merged, every golden snapshot SHALL be byte-identical to the one
  before the step, except snapshots that the step's spec lists in its *Numbers* section.
  _(observable: `make golden`; snapshot diff in the PR equals the list)_
- **AC-3.** IF a step replaces a legacy path, THEN the same step SHALL delete that legacy path.
  _(observable: no duplicate implementation of the path in the diff)_

**R0. Safety net** (done)

- **AC-4.** The test suite SHALL contain golden snapshots for every request the three report tabs and
  the export buttons send, for each report type and grouping the UI offers, and for each statistics table
  the legacy query engine can choose. _(observable: `tests/Golden/GoldenCases.php`, 38 cases)_
- **AC-5.** WHEN the golden suite runs on different days, it SHALL produce the same snapshots.
  _(observable: the seed clock is frozen at `GoldenSnapshotTest::SEED_DATE`; two runs identical)_
- **AC-6.** IF a snapshot file is missing, THEN the golden suite SHALL fail rather than create it.
  _(observable: only `make golden-update` writes snapshots)_

**R1. Three parts**

- **AC-7.** WHEN R1 is done, the backend, the frontend and the database definitions SHALL live in
  `backend/`, `frontend/` and `database/`, each with its own dependency manifest and container.
  _(observable: `composer.json` in `backend/`, `package.json` in `frontend/`; compose services per part)_
- **AC-8.** WHEN a person runs `make up` on a clean clone after R1, all three parts SHALL start and the UI
  SHALL be reachable on the same port as before. _(observable: manual check + NFR-03)_
- **AC-9.** The frontend SHALL reach the backend only over HTTP, with no build-time dependency on backend
  files. _(observable: `frontend/` builds without `backend/` present; the generated routes file is replaced
  by a contract file or an API prefix)_

**R2. Onion skeleton**

- **AC-10.** WHEN code in a new layer depends on an outer layer or on the legacy code directly, the layer
  check SHALL fail. _(observable: Deptrac in `verify.sh`, with an empty baseline for the new layers)_
- **AC-11.** The legacy code SHALL be reachable from the new layers only through Infrastructure adapters.
  _(observable: Deptrac rule)_

**R3. Metric registry**

- **AC-12.** Each metric SHALL be defined in exactly one place, with its expression over base measures,
  unit, aggregation, total weighting and visibility class. _(observable: no metric expression in the five
  legacy models)_
- **AC-13.** WHEN a metric is requested from any statistics table that has its base measures, the result
  SHALL equal the result from every other such table on the same data. _(observable: a unit test per
  metric per table; the `table-*` golden cases)_
- **AC-14.** IF a metric cannot be answered by the chosen table, THEN the system SHALL route the request
  to a table that can or reject it with HTTP 422, never emit invalid SQL. _(observable: today `requests`
  on Profit History returns 500; a test asserts 422 or a correct result)_

**R4. Named reports**

- **AC-15.** WHEN the client requests a report, it SHALL name the report and its parameters; IF a
  dimension, metric or filter is not in that report's definition, THEN the system SHALL respond HTTP 422.
  _(observable: contract tests)_
- **AC-16.** The API SHALL be described in `backend/api/openapi.yaml`, and every response SHALL match it.
  _(observable: contract tests in `verify.sh`)_
- **AC-17.** WHEN a named report and the legacy endpoint are called with equivalent parameters, they SHALL
  return the same numbers. _(observable: golden cases replayed against the new endpoints)_
- **AC-18.** An export SHALL contain exactly the rows and columns of the report on screen. _(observable: EXP-01 test)_

**R5. Actor and access**

- **AC-19.** WHEN any report or export runs, the system SHALL resolve an actor with a persona before
  building a query. _(observable: feature test without an actor → 401/403)_
- **AC-20.** WHILE the actor is a buyer or a seller, the system SHALL scope every query to the actor's
  company, regardless of request filters. _(observable: feature test with a foreign company filter)_
- **AC-21.** IF the actor is a buyer or a seller, THEN no response and no export SHALL contain an
  exchange-only metric. _(observable: a test per persona per report, DEMO-AC-2)_
- **AC-22.** WHERE the demo environment is enabled, the persona switcher SHALL select the actor; outside
  it the switcher SHALL be off. _(observable: config test)_
- **AC-23.** WHILE the actor is the exchange, every report SHALL return the same numbers as before R5.
  _(observable: golden suite)_

**R6. Frontend on the API**

- **AC-24.** The frontend SHALL call the backend only through its API client module. _(observable: lint
  rule on imports in `verify.sh --scope frontend`)_
- **AC-25.** WHEN a report page is added, it SHALL be a configuration over the shared report components.
  _(observable: no report-specific table or filter component)_
- **AC-26.** All report parameters SHALL be in the URL, and opening the URL SHALL reproduce the report.
  _(observable: RPT-06 test)_

**R7. Company identity by id**

- **AC-27.** Every relation between statistics and companies SHALL be by id; renaming a company SHALL change
  only its label. _(observable: rename test, CMP-01)_
- **AC-28.** The company report SHALL reconcile: Σ sold equals Σ seller payout and Σ bought equals Σ buyer
  spend over the same filters. _(observable: DEMO-AC-4 test)_

**R8. Remove legacy**

- **AC-29.** WHEN R8 is done, no `Modules\` namespace, legacy route, free-form column path or copy of a metric
  formula SHALL remain, and the layer-check baseline SHALL be empty. _(observable: `grep`, Deptrac baseline)_

## Numbers

| Step | Snapshots allowed to change |
|---|---|
| R0–R2, R4, R6, R8 | none |
| R3 | only those a PDR lists (today `netProfit` differs in Profit History; the `table-profit-history` and Profit By snapshots are candidates) |
| R5 | none for the exchange; buyer and seller snapshots are new |
| R7 | those its own spec lists (the *by company* report is new; company-name columns may change to id + label) |

The `profit > 0` filter the UI sends stays as it is until a PDR decides RPT-04.

## Edge cases

- The seed is anchored to "now" → R0 freezes the clock (AC-5).
- A column has an empty expression in one table and returns 500 (Profit History `requests`, `clicks`) →
  AC-14.
- UI requests almost always land in the endpoint hourly table, so monthly, yearly and raw tables are
  untested by UI-like requests → the `table-*` golden cases (AC-4) and AC-13.
- Hard-coded ids (`dspId in [7504, 8562, 8563, 1891]`, `sspId in [2598, 8299, 8300]`) → kept as they are,
  carried into the metric registry unchanged until the business answers.
- A company on both sides before R7 has two unrelated rows → accepted until R7.

## Access

Until R5 there are no personas: every response is the exchange view, as today. From R5 on, buyer and seller
see only their own company and never exchange-only metrics, in responses and exports.

## Contracts

- R4 introduces `backend/api/openapi.yaml`; it is the only frontend–backend contract from then on.
- R2 introduces the layer rules file (Deptrac); it is a contract between layers.
- R1 replaces `resources/js/routes.json` (generated from Laravel routes) with something the frontend can use
  without the backend sources.

## Open questions

- [NEEDS CLARIFICATION: do Laravel migrations stay PHP files under `database/` that the backend runs, or does
  `database/` own plain SQL? Default: PHP migrations that the backend loads from `database/mysql/`. Owner: Ivan. Blocks R1.]
- Resolved 2026-12-02: the redesign is built in Storybook on contract mocks from R1 on
  ([2026-12-02-report-ui-storybook.md](2026-12-02-report-ui-storybook.md)) and connected to the API after R4–R6
  ([2026-12-02-financial-report-redesign.md](2026-12-02-financial-report-redesign.md)).
- [NEEDS CLARIFICATION: is a report definition PHP code or configuration? Default: PHP classes in
  `Domain/Reporting`. Owner: Ivan. Blocks R4.]
- [NEEDS CLARIFICATION: which `netProfit` formula is correct (it differs in Profit History)? Owner: the
  business (SmartyAds). Blocks the number part of R3.]
