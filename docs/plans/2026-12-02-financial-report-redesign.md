---
spec: ../specs/2026-12-02-financial-report-redesign.md
also: ../specs/2026-12-03-share-chart.md, ../specs/2026-12-03-what-changed.md (added 2026-12-03, task T-22)
status: approved         # approved 2026-12-03 by the person; the plan is deleted after merge
date: 2026-12-03
mode: big
base: 152c5f6          # moved onto main 2026-12-03 (task T-22); was 5af9e26
---

# Plan: Financial report redesign, phase B (real data) + S6 (other reports on the kit)

## Overview
The five redesigned screens (phase A, Storybook on mocks) replace the old report pages and read real data from
`/api/v1`: the backend `by-company` report grows to what the spec's *Contracts* table needs (months, weeks,
comparison, sides, endpoints, counterparts, cabinet personas, filters), the SPA gets one data layer and routes per
persona, and e2e on the seed proves the ACs. Then (S6) Financial overview, Profit by and ARPC move onto the kit
with unchanged requests and exports, and the old report components are deleted.

**Mode: Big.** About 35 tasks over contract, backend, frontend and e2e.
**Order: strictly sequential, one checkout, no worktrees** (L0 → L1 → L2 → L3 → L4). Compose has a fixed
project name, so a second stack in a worktree takes over the shared one (DECISIONS.md, 2026-12-03).
**One PR** for everything (person, 2026-12-03): L0–L4 on one branch, one reviewer gate, one `scripts/ship.sh`.
The branch is done only when the whole app works on real data: every report and every persona on the seed,
`verify.sh --full` ending `VERIFY OK`.
**`verify.sh --full` runs once, at the very end** (person, 2026-12-03): inside `scripts/ship.sh`, after the
reviewer gate and its fixes. Before that only narrow checks run: the task's own command and the lane's
`verify.sh --scope …` at its end, so a red lane is still caught before the next one starts.

## Lanes

### L0 — contract
- **Runs:** first, alone, committed before other lanes
- **Owned paths:** `backend/api/openapi.yaml`, `docs/architecture/api-contract.md`, `ui/src/api/contract.js`, `ui/src/api/README.md`, `ui/src/mocks/**`, `ui/tests/contract/**`, `ui/tests/fixtures/**`, `backend/tests/Contract/**`
- **Skills:** `security`, `phpunit-testing`
- **Gotchas:**
  - `openapi.yaml` changes only with the code that implements it: L0 writes the shape, L1 implements it in the
    same PR; the contract test of L1 fails until then, which is expected inside the branch, never on `main`.
  - Fixture generator: `src/mocks/generate.mjs:220` must call `exchangeCompaniesRequest(range, { showLossMaking: true })`,
    or regenerating fixtures breaks every Totals story (404).
  - The `by-company` names of the spec's *Contracts* table are final (spec, 2026-12-03): the backend renames
    `sold` → `sspSpend`, `bought` → `dspSpend`, `sides` → `companySides`. Fixtures already use the spec names.
  - Fixtures must stay valid against the YAML (`ui-tests contract`) after every edit.
- **Tasks:**
  - T1 OpenAPI: add `week` to `ReportRequest.dateGroup`; document the `by-company` report (dimensions `dateMonth`,
    `dateWeek`, `date`, `companyId`, `companyName`, `companySides`, `side`, `endpointId`, `endpointSide`,
    `endpointRegion`, `endpointProtocol`, `counterpartCompanyId`, `counterpartCompanyName`; metrics of the
    *Contracts* table; filters `netProfit`, `accountManagerId`, `companyId`, `side`; `comparison` →
    `<metric>Comparison`; buyer/seller allow-lists; 422 otherwise) in the YAML and in `api-contract.md` —
    AC-31, AC-16 — test: `backend/tests/Contract/ReportRequestValidationTest::test_by_company_*` (week accepted,
    unknown dimension 422) — check: `docker compose exec -T backend php artisan test --compact --filter=ReportRequestValidationTest`
  - T2 OpenAPI `Me.company` gains `sides: ['buyer'|'seller']` (the UI derives the `both` persona from it, never
    from a URL) — AC-26, AC-37 — test: `backend/tests/Contract/OpenApiResponseTest::test_me_*` — check: `--filter=OpenApiResponseTest`
  - T3 `contract.js`: final names, `dateGroup` incl. `week`, filter names, `PERSONA_ALLOWED` with
    `netBoughtSold` for a both-sided actor (A2), the response keys of `side`, endpoint and counterpart rows; close
    the view-model contract gaps: `MonthPoint.net`, `EndpointRow.sparkline` (dimension `endpointId` + `dateMonth`),
    `dataStartsLabel` = first month with activity in the 12-month series — AC-8, AC-14, AC-22, AC-25 — test:
    `ui/tests/contract/*` — check: `docker compose run --rm ui-tests contract`
  - T4 Fixtures and generator follow T1–T3 (fix `generate.mjs:220`; add week and filtered By period fixtures;
    regenerate) with Storybook unchanged — AC-38 — test: `ui-tests contract` + `ui-tests stories` — check:
    `scripts/verify.sh --scope ui`

### L1 — backend
- **Runs:** after L0, alone
- **Owned paths:** `backend/src/Domain/Reporting/**`, `backend/src/Domain/Access/**`, `backend/src/Application/**`, `backend/src/Infrastructure/ClickHouse/**`, `backend/src/Infrastructure/Export/**`, `backend/src/Infrastructure/Auth/**`, `backend/src/Presentation/**`, `backend/tests/Unit/**`, `backend/tests/Feature/**`, `backend/tests/Golden/**`
- **Skills:** `onion-architecture`, `clickhouse-best-practices` (load `security` and `phpunit-testing` as preloaded)
- **Gotchas:**
  - One formula per metric: `netProfitDeduction` (= `profit` − `netProfit`) and `netBoughtSold` (= `dspSpend` −
    `sspSpend`) are registry compositions; `MetricParityTest` and `NoLegacyTest` fail on an expression anywhere else.
  - `ByCompanyStatistics` builds rows from per-account sums of `platform-statistics`; every new grouping must stay
    on that path (sums by account id, then company by id from MySQL), never a new SQL formula. Names are labels.
  - Margin and every ratio in a Total come from sums (A3; "Totals are weighted"). Do not touch the
    `marginAverage`/`shareAverage` transformer bug: it has its own spec.
  - The actor decides scope: a cabinet request never carries `companyId`; the company comes from the actor
    (ACC-02). Buyer/seller asking for anything outside their allow-list → 422, not a silent strip (AC-31).
  - Self-trade is excluded from counterparts only; totals unchanged.
  - Pass-through ids (`Domain/Shared/PassThroughIds`) get no cabinet (A6) and stay in the exchange view; do not edit the list.
  - Golden: `make golden` runs alone (shares ClickHouse). Only the two by-company snapshots may change, and only in
    key names; new fields get new snapshots on the frozen seed.
  - ClickHouse dictionaries refresh about once a minute; tests reload them explicitly. `DatabaseTruncation`, not transactions.
  - After pulling a backend change: `composer install` inside the container (entrypoint skips it when
    `vendor/autoload.php` exists).
  - `phpstan-baseline.neon` only shrinks.
- **Tasks:**
  - T5 Registry entries `netProfitDeduction` and `netBoughtSold` (compositions; visibility: exchange, and
    `netBoughtSold` also for a both-sided actor's own company) — AC-5, AC-25 — test:
    `tests/Unit/Domain/Reporting/MetricRegistryTest::test_composed_metrics_*` — check: `--filter=MetricRegistryTest`
  - T6 `ByCompany` definition: final names (rename `sold`/`bought`/`sides`), dimensions, metrics, filters,
    date groups `null|day|week|month`, `comparison`, personas exchange/buyer/seller with per-persona allow-lists;
    `ReportHttpRequest` accepts `week`; rewrite the two by-company golden snapshots' keys only — AC-8, AC-16,
    AC-31 — test: `tests/Feature/Company/ByCompanyDefinitionTest` + `make golden` — check: `--filter=ByCompany`
  - T7 Totals and time: no-dimension totals, `dateMonth`/`dateWeek`/`date` grouping (pivot `<period>__<metric>`,
    at most what the request asks), `companyId` × `dateMonth` sparklines, `comparison` with the previous window
    of equal length → `<metric>Comparison` — AC-4, AC-6, AC-8, AC-16 — test:
    `tests/Feature/Company/ByCompanyTimeTest` + new golden cases `by-company-totals-comparison`,
    `by-company-months`, `by-company-weeks` — check: `--filter=ByCompanyTime`
  - T8 Filters: `netProfit > 0` (loss-making), `accountManagerId`, `companyId`, `side`; the Total (no-dimension
    request) ignores the loss-making filter (AC-11 decision); reconciliation Σ sold = seller payout, Σ bought =
    buyer spend; bought − sold = gross and gross − deduction = netProfit to the cent — AC-5, AC-11, AC-39 —
    test: `tests/Feature/Company/ByCompanyReconciliationTest` (extend) — check: `--filter=ByCompanyReconciliation`
  - T9 Company drill-down: `side` split, endpoints (`endpointId`, side, region, protocol, from the endpoint
    table via `TableSelector`), endpoint × month for sparklines, counterparts per side (self-trade excluded,
    ordered by volume) — AC-14, AC-27, AC-28, AC-30 — test: `tests/Feature/Company/ByCompanyDrillDownTest`
    (Σ endpoints = company row; Σ counterparts = side total) + golden `by-company-endpoints`,
    `by-company-counterparts` — check: `--filter=ByCompanyDrillDown`
  - T10 Cabinets: buyer/seller run `by-company` scoped to the actor's company, own-side metrics only, 422 for
    anything else; a both-sided actor may read its own `netBoughtSold`; pass-through accounts have no cabinet;
    `/me` returns `company.sides` — AC-20, AC-21, AC-25, AC-31 — test:
    `tests/Feature/Access/ByCompanyCabinetAccessTest` (per persona, every withheld key of
    `WITHHELD_FROM` absent from response and export) — check: `--filter=ByCompanyCabinetAccess`
  - T11 Exports of `by-company` for every persona = rows and columns on screen — AC-33 — test:
    `tests/Feature/Reporting/ExportMatchesScreenTest` (by-company cases) — check: `--filter=ExportMatchesScreen`
  - T12 Contract tests of the new responses against the YAML; `scripts/verify.sh --scope backend` and `make golden` green —
    AC-31 — test: `tests/Contract/OpenApiResponseTest::test_by_company_*` — check: `scripts/verify.sh --scope backend`

### L2 — frontend wiring
- **Runs:** after L1, alone
- **Owned paths:** `ui/src/**` except `ui/src/mocks/**` and `ui/src/api/contract.js`, `ui/tests/**` except `ui/tests/contract/**`, `ui/.storybook/**`, `ui/package.json`, `ui/package-lock.json`
- **Skills:** `vue2-best-practices`, `frontend-architecture`
- **Gotchas:**
  - Two data layers exist: the SPA's `api/client.js`, `api/http.js`, `api/actor.js`, `access/store.js`, and the
    screens' `api/reportClient.js`, `api/httpTransport.js`, `access/actor.js` + `stores/use*.js`. Keep one: the
    screens' (transport + provided actor); move `/me`, persona switcher and reference lists onto it. Screens get
    data only through their store (`tests/boundaries.test.js`).
  - `tests/importBoundary.test.js`: axios, `fetch` or an `/api` string only in `src/api/`.
  - The screenshot baselines of phase A are the regression net: the screens' look must not change; rewrite a
    baseline only where a closed contract gap adds a value (panel Net column, endpoint sparklines,
    "Data starts in …"), and list each in DECISIONS.md. Baselines are made only in `ui-tests`.
  - The Both cabinet subtracts sold − bought in `src/stores/cabinets.js`; read `netBoughtSold` instead (A2).
  - `profit > 0` is the one frontend-side default (loss-making hidden) and lives in the request builders, never in components.
  - Do not add mounts to the `ui` compose service (`LayoutTest`).
  - Financial overview, Profit by and ARPC keep the old components in this lane; L4 moves them.
- **Tasks:**
  - T13 One data layer: `httpTransport` over `api/http.js`, actor from `/me` (with `company.sides` → `both`),
    provided by the app shell; old `api/client.js` report calls replaced, `access/store.js` reads through it;
    unit tests for the transport mapping of 401/403/404/422/500 to report states — AC-38, AC-3 — test:
    `tests/apiClient.test.js`, `src/api/reportClient.test.js`, `tests/access.test.js` — check:
    `docker compose exec -T ui npx vitest run tests src/api src/access`
  - T14 App shell: `AppHeader` with persona and company (UI-04) and the persona switcher; routes: exchange
    `Report by company` (Totals / By period), buyer `My purchases`, seller `My sales`, both `My numbers`; an
    exchange URL opened by a cabinet persona shows the forbidden state with a link to its cabinet; remove the
    old `byCompany` config and route — AC-26, AC-32, AC-37 — test: `tests/router.test.js` (persona → routes,
    forbidden) — check: `docker compose exec -T ui npx vitest run tests/router.test.js`
  - T15 URL state for the screens: report type, period, group by, metric, manager, loss-making in the query;
    open from URL reproduces the report; cabinet URLs carry period and grouping only — AC-13 — test:
    `tests/urlState.test.js` (screen params round trip) — check: `npx vitest run tests/urlState.test.js`
  - T16 By period sends loss-making and manager filters; Week works end to end (`dateGroup: 'week'`); Both
    cabinet reads `netBoughtSold`; view models fill `MonthPoint.net`, `EndpointRow.sparkline`,
    `dataStartsLabel` — AC-16, AC-22, AC-25, AC-39 — test: `src/stores/*.test.js` — check: `npx vitest run src/stores`
  - T17 Exports from every screen call `/reports/by-company/export` with the screen's request — AC-33 — test:
    `src/stores/exports.test.js` (request = screen request) — check: `npx vitest run src/stores`
  - T18 Storybook keeps running on the mock transport through the same provider; stories, axe, offline,
    reduced motion, screenshots green; baselines rewritten only for T16's values — AC-34, AC-35, AC-36, AC-38 —
    test: `ui-tests stories`, `ui-tests screens` — check: `scripts/verify.sh --scope ui`

### L3 — e2e on the seed

> **Dropped on 2026-12-03 by the person** (see `DECISIONS.md`): the project has no end-to-end suite. The
> screen ACs below are checked by the `ui-check` step (the main session walks the running app through the
> Playwright MCP) instead; the tasks are kept only as a record.
- **Runs:** after L2, alone
- **Owned paths:** `ui/tests/e2e/**`, `docker/ui-tests/**`, `docker-compose.yml` (the `ui-tests` service only), `scripts/verify.sh`, `Makefile`
- **Skills:** `security`, `vue2-best-practices`
- **Gotchas:**
  - `ui-tests` mounts `ui/` read-only (only test output is writable) and has its own `node_modules`
    volume; it reaches the app over the compose network (`http://nginx` or the service name the stack uses),
    never `localhost`.
  - The seed is frozen: assertions use seed facts named in the spec (BrightBid both sides; Lumen Apps loss;
    StreamNest TV new; Apex Demand buyer). If a fact is missing in the seed, stop and hand off: the seed is not
    this plan's to change.
  - Freeze "today" for the current-month rules (A8) through the clock the app shell provides, not the system clock.
  - `verify.sh --full` already takes ~15 min; e2e runs only in `--full`.
- **Tasks:**
  - T19 `ui-tests e2e` mode (Playwright against the running stack, persona via the switcher), wired into
    `verify.sh --full` and `make e2e`; fails when 0 tests ran — AC-37 — test: `tests/e2e/smoke.spec.js` —
    check: `docker compose run --rm ui-tests e2e`
  - T20 Exchange Totals: hero with Δ and previous value, calculation, chart, BrightBid one row with both sides,
    Total ignores the toggle, copy-link round trip, row select → panel, expand → endpoints — AC-4, AC-6, AC-8,
    AC-11, AC-13, AC-14, AC-27 — test: `tests/e2e/exchange-totals.spec.js` — check: `ui-tests e2e --grep totals`
  - T21 Exchange By period: metric switch, week, filters apply, >13 columns guard — AC-16, AC-18, AC-39 —
    test: `tests/e2e/exchange-by-period.spec.js`
  - T22 Cabinets: Apex Demand buyer, StreamNest TV seller ("New"), BrightBid both; header shows persona and
    company; exchange URL → forbidden; no withheld key in any network response or export of a cabinet — AC-20,
    AC-21, AC-22, AC-25, AC-26, AC-31, AC-32, AC-33 — test: `tests/e2e/cabinets.spec.js`
  - T23 Keyboard and a11y on the real app: rows, chart months, segmented controls reachable with a visible
    focus ring; axe on every route — AC-34, AC-35 — test: `tests/e2e/a11y.spec.js` — check: `docker compose run --rm ui-tests e2e`

### L4 — S6: the other reports on the kit, old components deleted
- **Runs:** after L3, alone, on the same branch; its last task is the gate of the whole PR
- **Owned paths:** `ui/src/**` except `ui/src/api/contract.js`, `ui/tests/**`, `ui/.storybook/**`, `ui/package.json`, `ui/package-lock.json`, `ui/vite.config.*`, `docs/design/**`
- **Skills:** `frontend-architecture`, `product-designer` (then `ui-ux-pro-max` for the look)
- **Gotchas:**
  - Numbers are the contract: request bodies, columns, totals and exports must not change (AC-41, AC-43).
    Write the request snapshots **before** touching a config.
  - The financial overview pivot can be ~90 columns: the kit table must handle it with a sticky first column
    and horizontal scroll inside its own box; do not "fix" the width by dropping columns.
  - The pie "Other" slice rule (≤ 20 rows → no "Other") lives in `reports/shareChart.js`; keep the helper and its tests.
  - Charts: no network chart library is allowed in stories (offline check); `vue-google-charts` loads from
    Google, so replace it with kit SVG/HTML charts, then remove the dependency.
  - `lineChartData` sorts `tableItems` in place (INSIGHTS.md); fix it with a copy while moving.
  - Bootstrap 3 + bootstrap-vue styles are global; remove them only when nothing imports them, and check the
    persona switcher and the date picker after.
  - Kit tests (no raw colour, compile + `<script setup>`) widen from the kit folders to all of `src` at the end.
- **Tasks:**
  - T24 Request snapshot test per config (financial overview, profit by, ARPC) for a set of URLs, taken on the
    current code — AC-41, AC-42 — test: `tests/reportRequests.snapshot.test.js` — check: `npx vitest run tests/reportRequests.snapshot.test.js`
  - T25 Design note for the three reports on the kit (same content, kit look: header, filter bar, table,
    trend and share chart placement, states) in `docs/design/other-reports-on-kit.md`, from the canvas tokens —
    AC-40 — test: reviewed by the person before T27 starts (the orchestrator stops and asks) — check: none
  - T26 Kit `DataTable` (pivoted columns, Total/Average rows, sticky first column, sort, column settings) and
    kit `TrendChart`/`ShareChart` (SVG/HTML, keyboard, table alternative), each with stories and tests —
    AC-40, AC-34, AC-35, AC-36 — test: `src/components/DataTable/DataTable.test.js` etc. — check: `npx vitest run src/components`
  - T27 Generic kit `ReportScreen` for config-driven reports (filters from the config, URL state, states,
    export); move financial overview, profit by and ARPC onto it; routes keep their paths — AC-40, AC-41,
    AC-42, AC-3 — test: T24 snapshots + `tests/reportConfigs.test.js` — check: `npx vitest run tests`
  - T28 Delete the old components and every widget, stylesheet and dependency only they used
    (`ReportPage`, `FilterPanel`, `ReportTable`, `TrendChart`, `ShareChart`, `ReportStates`, `ExportButton`,
    then `ChartPanel`, `GeneralArpc`, `Multiselect`, `TableFieldsSettings`, `RouteTabs`, `MonthRangeInput`,
    `CustomDropdownMenu`, `Tooltip`, `loader`, `icon`, `DatePicker/*`, `design/*.scss`, vendor picker,
    `vue-google-charts`, bootstrap-vue if unused); widen kit tests to all of `src` — AC-44, AC-40 — test:
    `tests/noLegacyComponents.test.js` — check: `scripts/verify.sh --scope ui`
  - T29 Screen stories and baselines for the three reports (default + states, 1440/1280/390), e2e smoke per
    report on the seed; export goldens unchanged — AC-40, AC-43, AC-12 — test: `ui-tests screens`,
    `tests/e2e/other-reports.spec.js`, `make golden` — check: `docker compose run --rm ui-tests screens`, `docker compose run --rm ui-tests e2e`, `make golden`
  - T30 Docs: `ui/AGENTS.md` (one data layer, no old components, kit for all reports), `docs/README.md`
    pointers, `api-contract.md` already done in L0 — check: none
  - T31 Whole-app gate: `make fresh`, then every route as every persona on the seed (exchange: Report by
    company Totals / By period, Financial overview, Profit by, ARPC; buyer, seller, both cabinets), exports
    downloaded, no console errors; e2e suite covers each of them — AC-37, AC-40 — test:
    `tests/e2e/all-routes.spec.js` — check: `docker compose run --rm ui-tests e2e` (no `--full` here: the one
    full run is in `ship.sh`, after the reviewer)

### Cleanup — done by Jarvis, in the same PR
- **Runs:** after T31 and the reviewer fixes, right before `scripts/ship.sh`; the whole plan (L0–L4 and this
  step) is executed by the Jarvis agent, so the branch reaches `main` with nothing left for a person to tidy
- **Owned paths:** `backlog.md`, `docs/handoff/**`, `docs/README.md` (handoff links only)
- **Tasks:**
  - T32 Clear the run's working files: delete `docs/handoff/2026-12-03-redesign-phase-b.md` (and any other
    handoff note this run wrote under `docs/handoff/`), remove links to it from `docs/README.md`; in
    `backlog.md` delete this plan's whole section and the Follow-ups it closes (phase B, plan T13 one data
    layer, plan T4 `generate.mjs:220`), keep the file's header and unrelated follow-ups — check:
    `grep -c financial-report-redesign backlog.md` prints 0 and `ls docs/handoff` lists no phase-B note

## Added 2026-12-03 (task T-22): share chart and What changed, on main 152c5f6

The person approved running this plan on main 152c5f6 (since 5af9e26 main renamed `frontend/` → `ui/`, so
`verify.sh --scope frontend` is now `--scope ui`) together with two more specs:
[share chart](../specs/2026-12-03-share-chart.md) and [What changed](../specs/2026-12-03-what-changed.md). They go
into the same lanes, same order; owned paths as above (L1 also owns `backend/routes/**`; L0 also owns this plan,
`backlog.md`, `DECISIONS.md` and the two specs). Delivery: commits on `jarvis/T-22`, one draft PR opened by Jarvis
(`open_pr`) instead of `scripts/ship.sh`; the person merges.

- **L0 T1a** OpenAPI `company-changes` (request `period`, `compare=previous`, `manager`, `kind`; response
  `previousPeriod`, `counts`, `items`; 403 for buyer/seller) in the YAML and `api-contract.md`; `contract.js`
  names and fixtures for it in T3/T4 — WC AC-1, AC-14 — test: `ReportRequestValidationTest::test_company_changes_*`
- **L1 T12a** `company-changes` use case: both windows from the by-company per-account sums (no new formula),
  kinds loss / stopped / dropped / new / grew, 3 % **and** $1,000, order, manager, no previous period, previous
  window cut to the same days, first/last deal date; golden `company-changes` — WC AC-1–AC-7, AC-10, AC-11, AC-13
  — test: `tests/Feature/Reporting/CompanyChangesTest`
- **L1 T12b** `company-changes` access (403 for buyer and seller) and its contract test — WC AC-14 — test:
  `tests/Feature/Access/CompanyChangesAccessTest`, `OpenApiResponseTest::test_company_changes_*`
- **L2 T18a** Share card on Totals: `src/reports/shareSlices.js` + kit `src/components/ShareDonut/` (the old
  `ShareChart.vue` and `reports/shareChart.js` stay until T28; the Profit by pie keeps ≤ 20), read from the Totals
  companies response, no new request — SC AC-1–AC-11 — test: `src/reports/shareSlices.test.js`, stories
- **L2 T18b** What changed screen and exchange route, kind filter in the URL, "Open in the report" → Totals with
  the company selected — WC AC-8, AC-9, AC-11, AC-12 — test: `src/stores/useCompanyChanges.test.js`, stories
- **L3 T23a** e2e: share card and What changed on the seed — SC AC-4, WC AC-8, AC-9, AC-14 — test:
  `tests/e2e/share-and-changes.spec.js`

## Contracts
| Contract | File | Lane |
|---|---|---|
| `by-company` request and response (dimensions, metrics, filters, `week`, comparison, persona allow-lists, 422) | `backend/api/openapi.yaml`, `docs/architecture/api-contract.md` | L0 |
| `/me` with `company.sides` | `backend/api/openapi.yaml` | L0 |
| UI names, persona allow-lists, withheld keys, view-model fields | `ui/src/api/contract.js` | L0 |
| Mock fixtures in the contract's shape | `ui/src/mocks/**` | L0 |

## Dependency graph
```mermaid
flowchart LR
    L0[L0 contract] --> L1[L1 backend]
    L1 --> L2[L2 frontend wiring]
    L2 --> L3[L3 e2e on the seed]
    L3 --> L4[L4 S6: other reports on the kit]
    L4 --> G[T31 whole-app check] --> RV[reviewer + fixes] --> CL[T32 cleanup: handoff + backlog] --> FV["ship.sh: verify --full, once"] --> PR[one PR]
```

## AC coverage
| AC | Task | Test |
|---|---|---|
| AC-1, AC-2 | phase A; T18 | kit tests, `ui-tests screens` |
| AC-3 | T13, T27 | transport error mapping, ReportState tests |
| AC-4 | T7, T20 | `ByCompanyTimeTest`, `e2e/exchange-totals` |
| AC-5 | T5, T8 | `MetricRegistryTest`, `ByCompanyReconciliationTest` |
| AC-6 | T7, T20 | golden `by-company-months`, e2e |
| AC-7 | phase A | `MirroredBarChart.test.js` |
| AC-8 | T6, T7, T20 | `ByCompanyDefinitionTest`, e2e |
| AC-9, AC-10 | phase A; T20 | component tests, e2e on Lumen Apps / StreamNest TV |
| AC-11 | T8, T20 | `ByCompanyReconciliationTest`, e2e |
| AC-12 | phase A; T29 | screenshot layout checks |
| AC-13 | T15, T20 | `urlState.test.js`, e2e copy-link |
| AC-14, AC-15 | T9, T20 | `ByCompanyDrillDownTest`, e2e, `CompanyPanel.test.js` |
| AC-16 | T1, T7, T16, T21 | `ReportRequestValidationTest`, golden `by-company-weeks`, e2e |
| AC-17, AC-18, AC-19 | phase A; T21 | `PeriodGrid.test.js`, e2e |
| AC-20, AC-21 | T10, T22 | `ByCompanyCabinetAccessTest`, e2e |
| AC-22, AC-23, AC-24 | T3, T16, T22 | store tests, cabinet component tests, e2e |
| AC-25 | T5, T10, T16, T22 | access test (both-sided `netBoughtSold`), `cabinets.test.js`, e2e |
| AC-26 | T2, T14, T22 | `router.test.js`, e2e |
| AC-27, AC-28, AC-29, AC-30 | T9, T20 | `ByCompanyDrillDownTest`, golden, e2e |
| AC-31 | T1, T6, T10, T22 | `ByCompanyCabinetAccessTest`, e2e network check |
| AC-32 | T14, T22 | `router.test.js`, e2e |
| AC-33 | T11, T17, T22 | `ExportMatchesScreenTest`, `exports.test.js`, e2e |
| AC-34, AC-35, AC-36 | T18, T23, T26 | `ui-tests stories` (axe, reduced motion), `e2e/a11y` |
| AC-37 | T14, T19, T31 | `router.test.js`, e2e smoke, `e2e/all-routes` |
| AC-38 | T4, T13, T18 | `boundaries.test.js`, `ui-tests screens` |
| AC-39 | T8, T16, T21 | reconciliation test, store tests, e2e |
| AC-40 | T25, T26, T27, T28 | kit tests over all of `src` |
| AC-41, AC-42 | T24, T27 | request snapshots, urlState tests |
| AC-43 | T29 | export golden snapshots |
| AC-44 | T28 | `noLegacyComponents.test.js` |

## Golden snapshots
- May change, **key names only**: `by-company-year.json`, `export-by-company-csv.csv` (`sold` → `sspSpend`,
  `bought` → `dspSpend`, `sides` → `companySides`).
- New: `by-company-totals-comparison`, `by-company-months`, `by-company-weeks`, `by-company-endpoints`,
  `by-company-counterparts`, and cabinet cases per persona.
- Every other snapshot stays byte-identical (L4 included: AC-43).

## Risks
- `ByCompanyStatistics` is a per-account aggregator, not the general query engine: endpoints and counterparts
  may not fit it → T9 may need a second path through `platform-statistics` with `dspId`/`sspId`; it still uses
  registry metrics only. If it needs a new ClickHouse view, stop: that is a database lane and a spec change.
- The seed may lack a fact an e2e needs (e.g. weekly data, a manager on a company) → hand off, do not change the seed.
- The phase-A baselines may shift once real numbers replace fixtures → the screens in `ui-tests screens` stay on
  fixtures; real data is checked by e2e assertions, not screenshots.
- L4 has no approved canvas for the three reports → T25 design note is reviewed by the person before T27.
- One big PR is hard to review → the reviewer reads it lane by lane (commits per task, one commit series per
  lane), and the PR body lists the lanes with their ACs.
- `verify.sh --full` runs only once, at the end → a problem only `--full` sees (owned paths, golden in the full
  suite, Storybook build + screenshots together) shows up late; narrow and scope checks per lane, `ui-tests
  e2e` at T31 and `make golden` at T29 cover most of it. If the final run is red, fix and run `ship.sh` again;
  that second run is the only exception.
