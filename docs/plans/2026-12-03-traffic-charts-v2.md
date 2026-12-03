---
spec: ../specs/2026-12-03-traffic-charts-v2.md
status: approved           # draft → approved; the plan is deleted after merge
date: 2026-12-03
mode: big
base: <set by run-plan>  # run-plan writes the commit execution starts from; owned paths are checked against it
---

# Plan: Traffic charts for the exchange, buyers and sellers (v2)

## Overview

A new report, `traffic`, has its own response shape (like `company-changes`) and serves four charts:

- a funnel;
- an hour × weekday heatmap;
- countries and devices;
- margin and concentration, for the exchange only.

The exchange gets a new screen, "Traffic". Buyer, seller and both-sided cabinets get a section "Your traffic" for
their own side. The scope comes from the actor. Existing numbers and golden snapshots stay unchanged.
`wins` becomes a registry metric, and the demo seed (not the golden seed) gets data that makes the charts
readable.

**Mode: Big.** About 25 tasks across database, backend and frontend, plus a new API contract.

**Pipeline: Workflow 2** ([workflow.md](../process/workflow.md)). One `implementer` per lane writes the code
together with its tests. The main session runs `verify.sh --full` and the UI check, then one `reviewer` reviews
the branch (at most 3 rounds), then `scripts/ship.sh` ships it.

**Order: strictly L0 → L1 → L2 → L3**, one checkout. The compose project name is fixed, so a worktree cannot run
`verify.sh` on its own code. L1 and L2 are logically independent and meet only through L0. L2 is expected to
hand off once (9 tasks).

## Lanes

### L0 — contract
- **Runs:** first, alone, committed before other lanes
- **Owned paths:** `backend/api/openapi.yaml`, `docs/architecture/api-contract.md`, `ui/src/api/contract.js`, `ui/src/api/README.md`, `ui/src/mocks/**`, `ui/tests/contract/**`, `ui/tests/fixtures/**`, `backend/tests/Contract/**`
- **Skills:** `security`, `frontend-architecture`
- **Gotchas:**
  - The contract is the only bridge between the SPA and the API. Later lanes never change it: a needed change
    goes to the main session as a block.
  - `/reports/traffic` must be declared so that it is not swallowed by `/reports/{name}`: the route is registered
    before it, as `company-changes` is.
  - Buyer and seller requests carry no `companyId`, `side` or `managerId`. The only exception is `side` for a
    both-sided actor.
  - The response for buyer and seller has no `concentration` key at all. A null value is not enough.
  - Fixture numbers come from the design artboards (`docs/design/canvas/Traffic*.dc.html`) and the seed names.
    Regenerate them with `src/mocks/generate.mjs`, never by hand.
  - Fixtures are `{ report, actor, request, response }`. `catalog.js` is L0's and is edited only here.
- **Tasks:**
  - T1 OpenAPI:
    - `POST /reports/traffic` with the request schema (`period`, `measure`, optional `companyId` + `side`,
      `managerId`) and the response schemas (`side`, `period`, `previousPeriod`, `partial`, `funnel[]`, `heatmap`
      with `daysPerWeekday`, `countries[]` + `other`, `devices[]`, `total`, `previousTotal`, optional
      `concentration` with `months[]` and `top5Buyers[]`), plus 401 and 422;
    - `device-types` added to the `/reference/{name}` enum;
    - a section in `docs/architecture/api-contract.md`.

    ACs: AC-18, AC-26, AC-27 (shape). Test: `backend/tests/Contract/ReportRequestValidationTest::test_traffic_request_schema` and an OpenAPI lint in that test. Check: `docker compose exec -T backend php artisan test --compact --filter=ReportRequestValidation`.
  - T2 `ui/src/api/contract.js`: the report name `traffic`, the request fields allowed per persona, the
    `device-types` reference list. `ui/src/api/README.md` row. ACs: AC-23, AC-26. Test:
    `ui/tests/contract/names.contract.test.js` (names match openapi). Check:
    `docker compose exec -T ui npx vitest run tests/contract/names.contract.test.js`.
  - T3 Fixtures and catalog. Cases:
    - `traffic-exchange`, `traffic-exchange-company` (Apex Demand as a buyer), `traffic-exchange-manager`;
    - `traffic-buyer-apex`, `traffic-seller-streamnest` (new seller: previous period empty);
    - `traffic-both-brightbid-seller`, `traffic-both-brightbid-buyer`;
    - `traffic-empty`, `traffic-partial` (Dec 1–3), `traffic-loss-hour` (one net-profit cell below 0), `traffic-many-countries` (Other row);
    - `reference-device-types`.

    Invariants: bars add up to `total`, no `concentration` outside the exchange, no seller step `wins`. ACs:
    AC-8, AC-16, AC-17, AC-24, AC-27. Test: `ui/tests/fixtures/traffic.test.js`, plus every fixture against
    openapi. Check: `docker compose exec -T ui npx vitest run tests/fixtures/traffic.test.js && docker compose run --rm ui-tests contract`.

### L1 — database
- **Runs:** after L0, alone
- **Owned paths:** `database/seed/**`, `database/tests/**`, `database/docs/**`
- **Skills:** `mysql-table-design`, `clickhouse-best-practices`
- **Gotchas:**
  - **Never add a random draw to the slices = 1 path** (`makeRow()`, `getTradingPairs()`). The golden seed is
    slices = 1. One extra `mt_rand` shifts all golden snapshots (`database/INSIGHTS.md`, 2026-12-03). New
    randomness goes into `sliceRow()` only, from its own seeded `Randomizer`.
  - Today the seed has `wins = impressions` and one country per pair, the seller company's (`database/INSIGHTS.md`).
  - The weekend × 0.8 in `makeRow()` and the evening curve in `sliceRow()` already exist. Keep both and do not
    re-add them.
  - Country codes must exist in `backend/config/countries.php` (ISO-3; IRL, NLD, CAN, POL and the rest are
    there).
  - The seed is part of the product: keep a company on both sides, a renamed company, a loss-making company and a
    SWYM deal (`SeedCasesTest`).
- **Tasks:**
  - T4 `sliceRow()`: wins = impressions ÷ U(0.90, 0.98), rounded, clamped to `bids` (impressions ≤ wins ≤ bids).
    AC: AC-29. Test: `database/tests/SeedCasesTest::test_demo_slices_have_wins_between_impressions_and_bids`
    (seed with slices = 6 on `workshop_test`). Check: `docker compose exec -T backend php artisan test --compact --filter=SeedCasesTest`.
  - T5 Countries in the demo slices:
    - each seller gets 2–5 countries, chosen once per seller from a seeded `Randomizer` keyed by the seller id,
      its home country first and largest;
    - the pool has more than 8 codes;
    - each slice takes a country by weight;
    - a pair's `country` for slices = 1 stays as it is.

    AC: AC-29. Test: `SeedCasesTest::test_demo_sellers_trade_in_two_to_five_countries` and
    `::test_demo_exchange_has_more_than_eight_countries`. Check: as T4.
  - T6 Device mix and coverage:
    - the device mix is weighted, with Connected TV, Phone, Desktop and Mobile / tablet all present, instead of
      `mt_rand(1, 4)` in `sliceRow()` only;
    - a check that every one of the 7 × 24 cells has data for the whole exchange over the last three full months;
    - the slices of a pair's day add up to that day's row (money and counts);
    - a goldens check that nothing moved.

    ACs: AC-29, AC-30. Tests: `SeedCasesTest::test_demo_heatmap_has_every_cell` and
    `::test_slices_add_up_to_the_day`. Checks: `--filter=SeedCasesTest`, then `make golden` (must pass without
    `golden-update`) and `scripts/verify.sh --scope db`.

### L2 — backend
- **Runs:** after L1, alone (expected hand-off after T11; a fresh implementer takes T12–T15)
- **Owned paths:** `backend/src/Domain/Reporting/**`, `backend/src/Domain/Access/**`, `backend/src/Application/Reporting/**`, `backend/src/Application/Reference/**`, `backend/src/Infrastructure/ClickHouse/**`, `backend/src/Infrastructure/Persistence/ReferenceDataRepository.php`, `backend/src/Infrastructure/InfrastructureServiceProvider.php`, `backend/src/Presentation/**`, `backend/routes/api-v1.php`, `backend/tests/Unit/**`, `backend/tests/Feature/**`, `backend/tests/Golden/**`, `backend/docs/**`
- **Skills:** `onion-architecture`, `clickhouse-best-practices` (plus the preloaded `security` and `phpunit-testing`)
- **Gotchas:**
  - **One formula per metric.**
    - `wins` goes into `MetricRegistry` only, and `MetricCompiler` spells it per table.
    - The `PlatformStatistics*` models carry no expressions (`MetricParityTest`, `NoLegacyTest`).
    - Rates are not new registry formulas: the API returns sums and the UI divides them for display (spec
      *Contracts*).
  - **Table choice must not change the result.**
    - Only the raw `platform_statistics` table has `YMDH` together with `wins`, `requests`, `bids`, `country` and
      `deviceType`.
    - `endpoints_hourly_statistics` has none of these, so `TableSelector` must not pick it for a traffic query.
    - Monthly and yearly tables have `wins`, `country` and `deviceType` but no hour.
    - Monthly impressions differ from raw because of unpaid inventory (`MetricParityTest` characterises this).
      Pin the table per query in a test.
  - **No client strings in SQL.** The new grouping (weekday, hour, country, deviceType) is an allow-listed
    dimension with a fixed expression. Request input never reaches an expression.
  - **Margin.**
    - The card uses the registry `margin` and must equal by-company for the same month (AC-21).
    - `netProfit` and `margin` have profit-history variants. Make sure traffic picks the same table as
      by-company, or reconcile against it.
  - **The scope comes from the actor.** `RunCompanyChanges` is the pattern for an exchange-only part.
  - A buyer or seller sending `companyId`, `side` or `managerId` gets 422 (`InvalidReportRequest`-style), not 403.
  - **Ids, not names.** Top-5 ties are broken by the lower company id. Companies come from `CompanyRepository`,
    so linked accounts are one company. A both-sided company counts on each side separately.
  - **Golden.**
    - `make golden-update` rewrites every snapshot. After it, `git status backend/tests/Golden/snapshots` may
      show only the 4 new `traffic-*.json` files; anything else means stop.
    - The `Golden` suite runs on its own and shares ClickHouse.
  - **Tests.** MySQL is cleaned by `DatabaseTruncation`, not transactions. Dictionaries refresh about once a
    minute, and tests reload them (`InteractsWithClickHouse`).
  - **Baselines only shrink.** Never add to `phpstan-baseline.neon`. Deptrac has no baseline.
  - **Some dictionaries do not exist in this sandbox** (`sa_deviceType`, `tz_new`, `formats`,
    `sa_swym_integration`): never select through them. Device names come from the new reference list.
- **Tasks:**
  - T7 `wins` metric (count, Sum, SumOfRows, `MetricVisibility::Everyone`), with its spelling per table in
    `MetricCompiler`, and `TableSelector` routing away from tables without it. AC: AC-28. Tests:
    `tests/Feature/ClickHouse/MetricParityTest::test_wins_*` and a registry unit test in
    `tests/Unit/Domain/Reporting/`. Check: `docker compose exec -T backend php artisan test --compact --filter='MetricParity|MetricRegistry'`.
  - T8 Domain, pure. In `Domain/Reporting`, a `Traffic` model with:
    - the funnel steps per side (exchange and buyer with `wins`, seller without);
    - the number of each weekday in a period;
    - the top 8 + `other` folding;
    - top-5 per month (tie by id, fewer than 5 → 100%);
    - the money metric per persona (`netProfit` | `dspSpend` | `sspSpend`);
    - the OpenRTB 2.5 device-type names.

    ACs: AC-8, AC-13, AC-16, AC-18, AC-22. Test: `tests/Unit/Domain/Reporting/TrafficTest.php` (a 30-day and a
    5-day period, a tie, 3 companies, 12 countries). Check: `--filter=TrafficTest`.
  - T9 Statistics for traffic:
    - an internal report definition with the allow-listed dimensions `weekday`, `hour`, `country` and
      `deviceType`, plus side and manager filters;
    - it runs through `StatisticsStore`, `TableSelector` and `MetricCompiler` (no new SQL path that bypasses the
      registry);
    - the table is pinned per query.

    ACs: AC-13, AC-17. Test: `tests/Feature/Reporting/TrafficStatisticsTest.php` (`insertStatistics` fixture:
    Σ by hour = Σ by country = Σ by device = total; the raw table is chosen for hour). Check:
    `--filter=TrafficStatisticsTest`.
  - T10 Use case `RunTraffic`:
    - **Scope from the actor:**
      - exchange: all, `companyId` + `side`, or `managerId`;
      - buyer: own dsp accounts;
      - seller: own ssp accounts;
      - both-sided: the requested own side, "seller" by default.
    - **Comparison:** current and previous period via `PreviousPeriod::of`. A partial current month compares the
      same number of days.
    - **Concentration**, exchange only and unaffected by the company and manager filters: 12 months ending with
      the period's last month, registry `margin`, and top-5 shares with the names of the last full month's
      top-5 buyers.

    ACs: AC-4, AC-10, AC-20, AC-21, AC-24. Tests: `tests/Feature/Reporting/TrafficTest.php` (company,
    manager, both-sided side, new seller, partial month) and
    `tests/Feature/Reporting/TrafficReconciliationTest.php` (margin per month = by-company; total = the
    `platform-statistics` total for the same period, no profit filter). Check: `--filter='Traffic(Test|Reconciliation)'`.
  - T11 Presentation:
    - `TrafficHttpRequest`: allow-list, period, `measure` and `side` enums, integer ids;
    - `TrafficController`;
    - the route `POST /reports/traffic`, registered before `/reports/{name}`;
    - 422 for a buyer or seller sending `companyId`, `side` or `managerId`, or a side it does not own.

    ACs: AC-26, AC-27. Tests: `tests/Feature/Access/TrafficAccessTest.php` (each persona: 200 on own data; 422
    cases; buyer and seller responses scanned for `concentration`, `netProfit`, `margin`, other company ids and
    names, and the other side's money). Check: `--filter=TrafficAccessTest`.
  - T12 Reference list `device-types`: a `ReferenceData` port method, the repository, and `GetReference`. Open to
    every persona. AC: AC-18. Test: `tests/Feature/Access/ReferenceScopeTest::test_device_types_for_every_persona`.
    Check: `--filter=ReferenceScopeTest`.
  - T13 Contract responses: cases in `tests/Contract/OpenApiResponseTest` for traffic (exchange, exchange with
    a company, buyer, seller, both-sided seller side) and `device-types`. ACs: AC-26, AC-27. Check:
    `--filter=OpenApiResponseTest`.
  - T14 Golden: four new cases in `GoldenCases` (`traffic-exchange`, `traffic-buyer`, `traffic-seller`,
    `traffic-exchange-company`) and their snapshots. Every existing snapshot stays byte-identical. ACs: AC-30
    (no existing change), spec *Numbers*. Check: `make golden-update`, then
    `git status --short backend/tests/Golden/snapshots` shows only the 4 new files, then `make golden`.
  - T15 Docs and scope check: `backend/docs/architecture/overview.md` (reporting engine: the traffic report,
    the new dimensions, `wins`), then `scripts/verify.sh --scope backend` (Pint, PHPStan 5, Deptrac, tests).
    AC: none (docs). Check: `scripts/verify.sh --scope backend` → `VERIFY OK`.

### L3 — frontend
- **Runs:** after L2, alone (expected hand-off after T21)
- **Owned paths:** `ui/src/components/**`, `ui/src/reports/**`, `ui/src/stores/**`, `ui/src/router.js`, `ui/src/personaRoutes.js`, `ui/src/access/**`, `ui/tests/*.test.js`, `ui/tests/__snapshots__/**`, `ui/tests/ui/__screenshots__/**`, `ui/docs/**`, `ui/README.md`
- **Skills:** `vue2-best-practices`, `frontend-architecture`
- **Gotchas:**
  - **No business rules in the UI.**
    - The UI divides sums the API returned, for display only, and every ratio is Σ ÷ Σ.
    - The UI sends no `profit > 0` filter: the exception lives in the report configs, and Traffic is not one.
  - **Kit rules.**
    - Tokens only, no raw hex.
    - `SelectField`, never a native `<select>`, and every control has a `tip` or `InfoTip`.
    - New components use `<script setup>`.
    - Components never import `src/stores/**`, `src/mocks/**` or a transport.
  - **Persona from the actor.** Screens take no persona props, and story args never set the persona.
  - **Story names.** A story that demonstrates an AC ends with ` · AC-n`, and traceability matches ids on a word
    boundary.
    - Screen stories carry `tags: ['screen']` and `layout: 'fullscreen'`.
    - Interaction stories carry `tags: ['layout']`.
  - **Stories must pass the runner:** render, play, axe (no serious or critical findings), offline, reduced
    motion.
  - **Screenshot baselines** are made only in `ui-tests` (`make screens-update`). The cabinet screens get longer,
    so their baselines change. Say so in the hand-off, and the reviewer checks the PNGs.
  - **Global CSS** lives in `src/main.js`, and Storybook has its own copy.
  - **Colour.**
    - Colour is the side: buyer ultramarine, seller saffron, exchange ink.
    - Red means a loss (with the word "Loss") or a drop of more than 1 pp (AC-10, with ▼).
- **Tasks:**
  - T16 Pure helpers in `ui/src/reports/traffic.js`:
    - step rate and of-first (`null` → "—");
    - pp change and "New";
    - funnel sentence per side;
    - heatmap shade scale (one hue, loss cell) and peak/weakest sentence;
    - share and "Bars add up to";
    - device and country label fallback.

    ACs: AC-9, AC-10, AC-11, AC-14, AC-17, AC-19. Test: `ui/src/reports/traffic.test.js`. Check:
    `docker compose exec -T ui npx vitest run src/reports/traffic.test.js`.
  - T17 Kit `FunnelChart`: table semantics, bar and rate, of-first, change, the sentence slot, and "Show as
    table". Stories: exchange, buyer, seller without Wins, new seller ("New"), zero step ("—"). ACs: AC-8,
    AC-9, AC-10, AC-25. Check: `docker compose exec -T ui npx vitest run src/components/FunnelChart && make storybook-build`.
  - T18 Kit `HourHeatmap`:
    - a 7 × 24 grid of focusable cells, with the aria-live readout on hover and focus;
    - a one-hue scale with the loss cell, a min–max legend, and the "Hours in UTC" lead;
    - an empty-weekday row with a sentence, and "Show as table".

    Stories: money, impressions, loss hour, 5-day period, and keyboard focus (play). ACs: AC-12, AC-13, AC-14,
    AC-15, AC-25. Check: as T17 for `HourHeatmap`.
  - T19 Kit `RankedBars`:
    - 8 + "Other (N)", amount, share and pp change;
    - the lead states the total;
    - "Show as table".

    The concentration card reuses `TrendChart`, with 12 months, the selected months shaded, the margin line, the
    two top-5 lines and the top-5 sentence. Stories: countries, devices, Other, New; the concentration card.
    ACs: AC-16, AC-17, AC-20, AC-22, AC-25. Check: as T17.
  - T20 Store and URL:
    - `useTraffic` (request from the actor or filters, view model, states);
    - URL state for Traffic: period, companyId + side, managerId, measure;
    - URL state for the cabinet: side and measure.

    ACs: AC-23, AC-24. Tests: `ui/src/stores/useTraffic.test.js` and cases in `ui/tests/urlState.test.js`; a
    `ui/tests/reportRequests.snapshot.test.js` case for the traffic request (a new snapshot entry, no existing
    one changes). Check: `docker compose exec -T ui npx vitest run src/stores/useTraffic.test.js tests/urlState.test.js tests/reportRequests.snapshot.test.js`.
  - T21 Exchange screen `reports/exchange/Traffic.vue`:
    - route `/finance/financialreport/traffic` and nav "Traffic" after "ARPC" (`screenHeader.js`);
    - filters with tips: Period, Company and side (from `ssp-companies` / `dsp-companies`, a both-sided company
      listed twice), Account manager, and Measure;
    - the four cards;
    - loading, empty, error and partial states.

    Stories: `Screens/Exchange/Traffic` · AC-1, AC-2, AC-3, and the states. ACs: AC-1, AC-2, AC-3, AC-24.
    Tests: `ui/tests/router.test.js` (route and forbidden for other personas) and a header nav unit test.
    Check: `docker compose exec -T ui npx vitest run tests/router.test.js`.
  - T22 `CompanyPanel` link "Traffic" with the company, side and period of Totals. AC: AC-5. Test: a link
    builder unit test plus a story. Check: `docker compose exec -T ui npx vitest run src/components/CompanyPanel`.
  - T23 The "Your traffic" section in `SideCabinet`, under "Month by month":
    - funnel, heatmap, countries and devices for the own side;
    - the measure switch "Your spend" | "Your revenue" | "Impressions";
    - the note "Only your own traffic…";
    - no concentration card.

    Stories: buyer and seller (a new seller). AC: AC-6. Test: `ui/tests/access.test.js` (no concentration in a
    cabinet view model). Check: `docker compose exec -T ui npx vitest run tests/access.test.js`.
  - T24 `BothCabinet`: the side switch "As a seller" | "As a buyer", seller first, the side's colour, and side
    plus measure in the URL. Story with a play that switches sides. ACs: AC-7, AC-23. Check: as T23, plus the
    story runner.
  - T25 UI docs (`ui/docs/architecture/overview.md` screens list, `ui/README.md` documents), then
    traceability strict and screenshot baselines (`make screens-update`, only the Traffic screens and the three
    cabinets change). AC: all of L3 (traceability). Check: `scripts/verify.sh --scope ui` → `VERIFY OK`.

## Contracts

| Contract | File | Lane |
|---|---|---|
| `POST /api/v1/reports/traffic` request and response | `backend/api/openapi.yaml` | L0 |
| Reference list `device-types` | `backend/api/openapi.yaml` (`/reference/{name}` enum) | L0 |
| Report name, per-persona request fields | `ui/src/api/contract.js` | L0 |
| Traffic fixtures (one per persona and state) | `ui/src/mocks/fixtures/traffic-*.json`, `ui/src/mocks/catalog.js` | L0 |
| Contract explained | `docs/architecture/api-contract.md` | L0 |

## Dependency graph

```mermaid
flowchart LR
    L0[L0 contract<br/>T1-T3] --> L1[L1 database<br/>T4-T6]
    L1 --> L2[L2 backend<br/>T7-T15]
    L2 --> L3[L3 frontend<br/>T16-T25]
    L3 --> V[verify.sh --full]
    V --> UC[UI check<br/>make fresh first]
    UC --> R[reviewer ≤ 3 rounds]
    R --> S[ship.sh]
```

L1 and L2 are independent: L2's tests use their own fixtures, and the golden seed does not change. L2 and L3 meet
only through L0. They still run in order (fixed compose project).

## AC coverage

| AC | Task | Test or check |
|---|---|---|
| AC-1 | T21 | story `Screens/Exchange/Traffic · AC-1`; UI check UC1 |
| AC-2 | T21 | header nav unit test; story · AC-2 |
| AC-3 | T21 | story · AC-3; UI check UC2 |
| AC-4 | T10 | `Feature/Reporting/TrafficTest` (company, manager); UI check UC2 |
| AC-5 | T22 | link builder unit test; UI check UC3 |
| AC-6 | T23 | cabinet stories · AC-6; `tests/access.test.js`; UI check UC5, UC6 |
| AC-7 | T24 | Both story with a play · AC-7; UI check UC7 |
| AC-8 | T3, T8, T17 | `Unit/Domain/Reporting/TrafficTest`; fixtures test; FunnelChart stories |
| AC-9 | T16, T17 | `src/reports/traffic.test.js` (zero step → "—") |
| AC-10 | T10, T16 | `Feature/Reporting/TrafficTest` (previous, new seller); helper test (pp, New, loss colour) |
| AC-11 | T16 | helper test of the sentence per side |
| AC-12 | T18 | HourHeatmap stories · AC-12; UI check UC4 |
| AC-13 | T8, T9 | `TrafficTest` (30-day and 5-day period); `TrafficStatisticsTest` |
| AC-14 | T16, T18 | helper test of the scale; story loss hour · AC-14 |
| AC-15 | T18 | story with a keyboard-focus play · AC-15; UI check UC9 |
| AC-16 | T3, T8, T19 | `TrafficTest` (top 8 + Other); RankedBars stories |
| AC-17 | T3, T9, T16 | fixtures invariant; `TrafficStatisticsTest`; `TrafficReconciliationTest` (total) |
| AC-18 | T1, T8, T12 | `TrafficTest` (names); `ReferenceScopeTest`; contract test |
| AC-19 | T16 | helper test (country fallback) |
| AC-20 | T10, T19 | `Feature/Reporting/TrafficTest` (12 months, filters ignored); concentration story |
| AC-21 | T10 | `TrafficReconciliationTest` (margin = by-company per month) |
| AC-22 | T8, T19 | `TrafficTest` (tie by id, fewer than 5); concentration story sentence |
| AC-23 | T20, T24 | `tests/urlState.test.js`; `useTraffic.test.js`; UI check UC4 (reload) |
| AC-24 | T3, T10, T21 | partial fixture; `TrafficTest` (partial month); state stories |
| AC-25 | T17–T19 | axe in the story runner; Show-as-table plays |
| AC-26 | T1, T11, T13 | `TrafficAccessTest` (422); `OpenApiResponseTest`; UI check UC8 |
| AC-27 | T3, T11, T13 | `TrafficAccessTest` (forbidden keys scan); fixtures invariant |
| AC-28 | T7 | `MetricParityTest::test_wins_*`; registry unit test |
| AC-29 | T4–T6 | `database/tests/SeedCasesTest` (wins, countries, cells, slices add up); UI check UC10 |
| AC-30 | T6, T14 | `make golden` without update; `git status` shows only new snapshots |

## UI check

Run by the main session after `verify.sh --full`, on a fresh demo (`make fresh`, so L1's data is there), at
http://localhost:8080 through the Playwright MCP. The report goes to `docs/plans/2026-12-03-traffic-charts-v2.ui-check.md`.

| Id | AC | Persona | Route | What to see |
|---|---|---|---|---|
| UC1 | AC-1, AC-2 | exchange | `/finance/financialreport/traffic` | "Traffic" current in the nav after ARPC; the four cards with data for the last three full months |
| UC2 | AC-3, AC-4 | exchange | same, pick "Apex Demand · as a buyer", then a manager | The funnel reads "Bid requests sent to it", "Its bids"; the heatmap and bars change; the margin card is unchanged and says it is exchange-wide |
| UC3 | AC-5 | exchange | Totals → company panel → "Traffic" | Traffic opens with that company, side and period selected |
| UC4 | AC-12, AC-23 | exchange | Measure → Impressions, then reload | Titles say Impressions; the reloaded URL shows the same screen |
| UC5 | AC-6 | buyer (Apex Demand) | buyer cabinet | "Your traffic" under "Month by month", the measure "Your spend", no margin card, the own-traffic note |
| UC6 | AC-6, AC-8, AC-10 | seller (StreamNest TV) | seller cabinet | The funnel has no Wins step; "New" where the previous period is empty |
| UC7 | AC-7 | both (BrightBid) | both cabinet | "As a seller" selected first in saffron; switching to "As a buyer" turns it ultramarine with a Wins step |
| UC8 | AC-26 | buyer | the buyer cabinet URL with `companyId` added | No other company's data; the request answers 422 (network tab) |
| UC9 | AC-15 | exchange | Traffic, Tab into the heatmap | The readout names the focused cell |
| UC10 | AC-29 | exchange | Traffic | Several countries per seller (pick a seller), an "Other (N countries)" row, render rate below 100% |

## Golden snapshots

- **May change:** none of the existing ones.
- **New:** `traffic-exchange.json`, `traffic-buyer.json`, `traffic-seller.json`, `traffic-exchange-company.json`
  (T14).

## Risks

- **`TableSelector` picks a table without the hour or without `wins`** (the endpoint hourly view, monthly), or the
  profit-history variant of `netProfit`. Then numbers drift from by-company. → T9 pins the table per query.
  `TrafficReconciliationTest` compares totals and margin with the existing reports.
- **A random draw slips into the slices = 1 path**, and every golden snapshot shifts. → T6 runs `make golden`
  without update. The L1 gotcha names the two functions.
- **`make golden-update` overwrites more than the four new files.** → T14's check is a `git status` that must
  list only them.
- **Heatmap query cost on the raw table** (hour × weekday over three months). The demo has 6 slices a day, so it
  is small. → Accepted for the demo. Note it in `backend/INSIGHTS.md` if it shows up in tests.
- **The cabinet screenshot baselines change** because the cabinets get longer. A reviewer could take that for a
  regression. → T25 lists the changed PNGs in the hand-off. The reviewer checks that the part above "Your
  traffic" is unchanged.
- **`requests` is stored per pair**, so the exchange's "Requests" step is requests sent to buyers. → Accepted in
  the spec. The labels keep the spec's wording.
- **The spec is still `status: draft`.** → A person sets `approved` before `/run-plan`; the run does not start
  otherwise.
