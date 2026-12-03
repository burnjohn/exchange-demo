---
spec: ../specs/2026-12-02-report-ui-storybook.md
status: approved         # the person asked to plan and start implementing in one go (2026-12-02)
date: 2026-12-02
mode: big
base: d967f05   # main after R1–R8, merged in 307fd9c; was 094d7be
---

# Plan: Report UI kit and screens in Storybook, on contract mocks

## Overview
Storybook 7 in `frontend/` with the design tokens, the shared report components and the five canvas screens
(Exchange Totals, Exchange By period, Buyer, Seller, Both sides), all fed through one data layer from mock
responses in the OpenAPI v1 `ReportPage` shape. The one check builds Storybook and runs smoke, axe,
interaction, reduced-motion, screenshot (1440 / 1280 / 390) and traceability checks on it.

Mode: **big**: about 30 tasks, a new toolchain, a data layer and a component kit. All lanes are
frontend, and they run **in order, not in parallel** (see Risks: one Docker stack per checkout).

Target layout (from `docs/architecture/target-architecture.md#frontend`, new code only, legacy untouched):

```
frontend/
  .storybook/            main.js, preview.js, decorators (actor + transport + clock), test-runner.js
  src/design/            tokens.css, tokens.js, base.css, fonts (Archivo, bundled)
  src/components/        kit: one folder per component, Component.vue + Component.stories.js (+ .test.js)
  src/reports/           one folder per screen: Screen.vue + Screen.stories.js; no data imports
  src/api/               report client, transport interface, report names (contract), http transport stub
  src/stores/            composables per screen: request → ReportPage → view model; state machine
  src/access/            actor (persona + company) injection
  src/mocks/             fixtures/*.json, mock transport; imported only by .storybook/ and tests
  tests/                 contract, invariant, boundary, traceability tests; ui/ (Playwright)
```

## Lanes

### L0 — contract
- **Runs:** first, alone, by the main session; committed before other lanes
- **Owned paths:** `frontend/src/api/contract.js`, `frontend/src/api/README.md`, `frontend/src/stores/viewModels.js`, `frontend/src/mocks/catalog.js`
- **Skills:** `frontend-architecture`, `security`
- **Gotchas:**
  - `ReportRequest.dateGroup` in `openapi.yaml` allows `day, month, year, history`: **no `week`**. The
    By-period screen shows Week in its segmented control, but no fixture asks for `week` (AC-9 would fail).
  - Dimension and metric names follow the redesign spec's *Contracts* table; R4 fixes them later. They live
    in one file so the rename is one edit.
- **Tasks:**
  - T1 `contract.js`: JSDoc typedefs for `ReportRequest`, `ReportPage`, `Actor` (`{persona, company}`),
    `Transport` (`run(name, request, actor) → Promise<ReportPage>`, rejects with `{status, body}`), plus the
    frozen lists of report names, dimension names and metric names, and the per-persona allowed metric sets
    (buyer: `dspSpend, impressions, ecpmDsp`; seller: `sspSpend, impressions, ecpmSsp`) — AC-8, AC-9, AC-11
    — test: imported by L2 tests — check: `docker compose exec -T frontend npx vitest run src/api`
  - T2 `viewModels.js`: JSDoc typedefs of the view model each screen gets (ExchangeTotals,
    ExchangeByPeriod, BuyerCabinet, SellerCabinet, BothCabinet, CompanyPanel, plus `ScreenState` =
    `loading | ready | empty | no-data | error | forbidden`), and `catalog.js`: the list of fixture ids,
    each `{report, actor, request}`, that L2 fills — AC-8, AC-12, AC-14, AC-15 — test: L2 tests import
    them — check: same as T1

### L1 — tooling
- **Runs:** after L0, alone
- **Owned paths:** `frontend/package.json`, `frontend/package-lock.json`, `frontend/.storybook/main.js`, `frontend/.storybook/preview-head.html`, `frontend/.storybook/test-runner.js`, `frontend/vite.config.mjs`, `frontend/vitest.config.mjs`, `frontend/playwright.config.mjs`, `frontend/tests/ui/**`, `frontend/tests/traceability.test.js`, `frontend/tests/boundaries.test.js`, `frontend/src/design/fonts/**`, `frontend/src/components/_Smoke/**`, `frontend/.gitignore`, `docker-compose.yml`, `docker/ui-tests/**`, `scripts/verify.sh`, `.gitlab-ci.yml`, `frontend/README.md`, `frontend/AGENTS.md`, `AGENTS.md`, `Makefile`
- **Skills:** `vue2-best-practices`, `frontend-architecture`
- **Gotchas:**
  - **Storybook 7.6, not 8**: 8 dropped Vue 2. Framework `@storybook/vue-vite` 7.6.x (Vue 2.7 + Vite 5);
    every `@storybook/*` package on the same 7.6.x; `@storybook/test-runner` on a release that still
    supports 7.6 (0.16.x). Pin exact versions.
  - npm runs in the **`frontend`** container (`docker compose exec -T frontend …`), `node_modules` is a
    named volume. The old docs say `node` / `resources/js`: those are pre-R1 and wrong.
  - `node:20-alpine` cannot run Playwright's Chromium (musl). Browser checks run in a **new test-only
    compose service** (`ui-tests`, `profiles: [tools]`, image `mcr.microsoft.com/playwright:v<same as the
    installed playwright>-jammy`) that mounts `./frontend` and `./backend/api/openapi.yaml` read-only.
    Do **not** add mounts to the `frontend` service: `backend/tests/Architecture/LayoutTest.php` fails on
    anything besides `./frontend` there. After touching `docker-compose.yml` run
    `scripts/verify.sh --scope backend` (the Architecture suite reads it).
  - The `ui-tests` service needs its own `node_modules` volume (linux-glibc), never the alpine one.
  - No network in Storybook (AC-1): the canvas loads Archivo from Google Fonts; bundle it instead
    (`@fontsource-variable/archivo` with the `wdth` axis, or the woff2 in `src/design/fonts/`).
  - Screenshot baselines are created and compared **inside `ui-tests` only** (same fonts, same renderer);
    a baseline made on macOS will never match. Disable animations and caret in screenshots.
  - Traceability (AC-7): the required ids come from the *Traceability* section of the Storybook spec
    (AC-1–AC-12, AC-14–AC-27, AC-29, AC-30, AC-32, AC-34–AC-36 of the redesign spec); match story names
    with a word boundary (`AC-1` must not match `AC-10`). Stories carry the id as ` · AC-8` at the end of
    the name. Until L3/L4 exist the check would fail, so it runs in report mode (prints missing ids, exit 0)
    behind `TRACE_STRICT=0`; L4 T6 makes it strict.
  - `verify.sh` must keep its rule: a zero exit is not enough, the step has to show that tests ran.
  - `verify.sh` only checks that the backend container exists, not that it finished `composer install`
    (on a cold start pint fails with exit 127). Add a readiness wait for `vendor/bin/pint` (max ~5 min).
  - `frontend/dist`, `frontend/storybook-static` and Playwright output are generated: gitignore them;
    screenshot baselines are committed.
- **Tasks:**
  - T3 Install Storybook 7.6 (`@storybook/vue-vite`, addons essentials, a11y, interactions,
    `@storybook/test`), scripts `storybook` (dev on :6006, `--host 0.0.0.0`, port published) and
    `build-storybook`; `.storybook/main.js` with stories `src/**/*.stories.js`; bundled Archivo; also install the deps later
    lanes need (`jsdom`, `@vue/test-utils@1`, `ajv`, `ajv-formats`, `js-yaml`, `@playwright/test`,
    `http-server`); a
    `_Smoke` story that renders — AC-1 (spec Storybook) — test: `npm run build-storybook` succeeds and the
    smoke story is in `storybook-static/index.json` — check:
    `docker compose exec -T frontend npm run build-storybook -- --quiet`
  - T4 `ui-tests` compose service and `docker/ui-tests/` (entry script with commands `stories`, `screens
    [--update]` and `contract`: serve `storybook-static` with `http-server`, wait, run the runner; `contract`
    runs `vitest run tests/contract`); `@storybook/test-runner` with `test-runner.js` that runs
    every story's play function (smoke = AC-1/AC-2) and axe (`axe-playwright`) after render, failing on
    serious or critical violations — AC-1, AC-2, AC-4 — test: a story with an `<img>` without alt fails
    the run (try it, then delete it) — check: `docker compose run --rm ui-tests stories`
  - T5 Reduced motion: the test runner also renders every story with `prefers-reduced-motion: reduce` and
    asserts no running CSS animation or transition (`document.getAnimations()` is empty after render) —
    AC-6 — test: `tests/ui/reduced-motion` part of the runner — check: `docker compose run --rm ui-tests stories`
  - T6 Screenshots: Playwright test over `storybook-static/index.json` for every story tagged `screen`, at
    1440, 1280 and 390 px: asserts `scrollWidth <= innerWidth` on the page and `toHaveScreenshot()` against
    committed baselines in `frontend/tests/ui/__screenshots__/` — AC-5 — test: `tests/ui/screens.spec.js`
    — check: `docker compose run --rm ui-tests screens` (`--update` writes baselines)
  - T7 `tests/traceability.test.js` (Vitest, reads the Storybook spec's Traceability line and
    `storybook-static/index.json`; strict when `TRACE_STRICT=1`) and `tests/boundaries.test.js` (scans
    imports: nothing under `src/components/**` or `src/reports/**` imports `src/mocks/**`, `src/api/**`
    transports or `*.json`; components never import `src/stores/**`) — AC-7, AC-8 — test: both files —
    check: `docker compose exec -T frontend npx vitest run tests`
  - T8 Wire it into the one check: `verify.sh --scope frontend` = vitest → build → build-storybook →
    `ui-tests stories` → `ui-tests screens` → traceability; each step must show that it ran (count of
    stories, of screenshots); add the backend readiness wait. Add a GitLab job `storybook` that builds the
    static Storybook and keeps `frontend/storybook-static` as an artifact. Document `make storybook`,
    the ui-tests commands and the baseline update flow in `frontend/README.md`, root `AGENTS.md`
    (commands table) and a new `frontend/AGENTS.md` (the target-structure rules: tokens only, no mock
    imports, persona from the actor, story naming ` · AC-n`) — AC-1, AC-2, AC-3 — test:
    `scripts/verify.sh --scope frontend` ends `VERIFY OK` and prints the story and screenshot counts —
    check: `scripts/verify.sh --scope frontend`

### L2 — data
- **Runs:** after L1, alone
- **Owned paths:** `frontend/src/api/**`, `frontend/src/stores/**`, `frontend/src/access/**`, `frontend/src/mocks/**`, `frontend/tests/contract/**`, `frontend/tests/fixtures/**`, `frontend/.storybook/preview.js`, `frontend/.storybook/decorators/**`, `scripts/verify.sh`
- **Skills:** `frontend-architecture`, `security`
- **Gotchas:**
  - Do not edit `src/api/contract.js` or `src/stores/viewModels.js` (L0). A mismatch is a hand-off as blocked.
  - Fixture numbers are the **canvas numbers** (`docs/design/canvas/*.dc.html`, `financial-report-views.md`
    §4–§6) and the **seed company names** (`database/` seed; Apex Demand, StreamNest TV, BrightBid,
    Lumen Apps…). Read the numbers off the canvas; where the canvas does not show one (e.g. a month the
    chart hides), derive it so the invariants hold, and list it under *Decisions I made*.
  - Response shape is the Laravel paginator envelope (`current_page, data, per_page, total` required);
    counters may be strings, as in legacy. With several periods, metric keys are `<period>__<metric>`.
  - Buyer and seller fixtures must not contain any key the contract withholds (AC-11); the mock transport
    also **rejects** with 422 a request asking for a metric outside the persona's allowed set, as the real
    API will (redesign spec *Contracts*), and with 403 an exchange-only report for buyer or seller.
  - The contract test needs `backend/api/openapi.yaml`, which only the `ui-tests` service mounts; run it
    there (`docker compose run --rm ui-tests contract`), not in the `frontend` container. Use `ajv` +
    `ajv-formats` + `js-yaml`, already installed by L1 (if not, hand off: `package.json` is L1's).
  - Formulas live on the backend. View-model mappers only pick, sort and format what the response holds:
    they never compute profit, margin or any metric formula. The one arithmetic allowed is a percent change
    between two values the response returned (Δ from `<metric>Comparison`, month to month in a table). `Number(...)` on string counters is fine.
  - The clock is injected (fixed "today" = 2026-12-02 in stories) so "Dec so far" (redesign AC-23) is stable.
- **Tasks:**
  - T9 Report client: `src/api/reportClient.js` (`createReportClient(transport)`, `run(name, request)`
    taking the actor from `src/access/`), `src/api/httpTransport.js` (axios to `/api/v1/reports/{name}`
    with `X-Persona` / `X-Company-Id`; not used by stories, unit-tested with a stub), `src/access/actor.js`
    (provide / inject of the actor and the clock) — AC-8, AC-15 — test: `src/api/reportClient.test.js` —
    check: `docker compose exec -T frontend npx vitest run src/api src/access`
  - T10 Fixtures for the exchange screens: totals with comparison, 12-month series, company table (≥ 24
    companies incl. BrightBid on both sides, one-sided buyers and sellers, Lumen Apps loss-making,
    StreamNest TV new, a lost one), sparklines, by-period grid for month (≤ 13 columns) and one request with
    > 13 periods, company panel (sides, monthly, counterparts top 5 + data for "Other"), endpoints incl. a
    company with one endpoint — AC-10, AC-12 — test: `tests/fixtures/invariants.test.js` (Σ company sold
    and bought = totals; gross − deduction = net profit; endpoints add up to the company; counterparts +
    Other = the company's side; months add up to the period) and `tests/fixtures/cases.test.js` (the AC-12
    case list) — check: `docker compose exec -T frontend npx vitest run tests/fixtures`
  - T11 Fixtures for the cabinets: Buyer · Apex Demand, Seller · StreamNest TV (new: first month Oct 2026,
    earlier months empty), Both · BrightBid; current month partial — AC-11, AC-12 — test:
    `tests/fixtures/access.test.js` (no withheld key in any buyer or seller fixture, recursively) +
    invariants for the cabinets — check: same as T10
  - T12 Mock transport `src/mocks/mockTransport.js`: picks a fixture by report name + actor + request
    (catalog from L0), enforces the persona metric sets (422) and exchange-only reports (403), and
    simulates states by a scenario flag given to the transport (`loading` = never resolves, `empty`,
    `no-data`, `error` = 500), never by screen props — AC-9, AC-14, AC-15 — test:
    `src/mocks/mockTransport.test.js` — check: `docker compose exec -T frontend npx vitest run src/mocks`
  - T13 Contract test `tests/contract/fixtures.contract.test.js`: every fixture's request validates against
    `ReportRequest` and its response against `ReportPage` from `openapi.yaml`, and its report name is in
    the `ReportName` enum — AC-9 — test: that file; a deliberately broken fixture fails it (try, revert) —
    check: `docker compose run --rm ui-tests contract`; add the step to `verify.sh` frontend scope
    (L2 may touch only the one line that runs it; say so in the hand-off)
  - T14 Stores: one composable per screen in `src/stores/` (`useExchangeTotals`, `useExchangeByPeriod`,
    `useCompanyPanel`, `useBuyerCabinet`, `useSellerCabinet`, `useBothCabinet`) that builds the requests,
    calls the client and maps `ReportPage` → the L0 view model with `state`; forbidden / empty / no-data /
    error mapped from the transport result — AC-8, AC-14, AC-15 — test: `src/stores/*.test.js` against the
    mock transport (view model per fixture; state per scenario; persona from the actor) — check:
    `docker compose exec -T frontend npx vitest run src/stores`
  - T15 Storybook decorators: `.storybook/preview.js` imports tokens/base styles, adds a global **persona
    toolbar** (Exchange, Buyer · Apex Demand, Seller · StreamNest TV, Both · BrightBid) and a
    `withDataLayer` decorator that provides the actor, the fixed clock and the mock transport (scenario from
    `parameters.scenario`) — AC-1, AC-15 — test: a story in `src/stores/` docs that renders the provided
    actor; `ui-tests stories` green — check: `docker compose run --rm ui-tests stories`

### L3 — kit
- **Runs:** after L2, alone (two agents expected: T16–T20, then T21–T24)
- **Owned paths:** `frontend/src/design/**`, `frontend/src/components/**`
- **Skills:** `vue2-best-practices`, `product-designer`
- **Gotchas:**
  - The canvas (`docs/design/canvas/*.dc.html`) is the source of truth for layout, spacing, type and copy;
    copy CSS values from it one to one into tokens and component styles. Exact strings are in
    `financial-report-views.md` §4 *States* and §6 *Explanation copy*.
  - Tokens only: no raw hex in components (redesign AC-1); tests read the tokens.
  - `<script setup>` + Composition API, Vue 2.7 (`defineProps` works; no `v-model` arguments, no multiple
    roots, no Teleport, no `<script setup>` generics). Vue 3-friendly: no filters, event bus, `$listeners`.
  - Charts are hand-written SVG (not `vue-google-charts`, which loads from the network). Months in charts
    and rows are real buttons with a visible focus ring; the readout region is `aria-live="polite"`.
  - Components take data **only as props** (view-model pieces); no imports from `src/stores`, `src/api`,
    `src/mocks` (boundary test in L1).
  - Number formatting (compact $231.4K, full $231,400, true minus "−", signed net, "Sep–Nov 2026") is a
    display helper in `src/components/format/`; no business formula there.
  - Each story name that demonstrates a redesign AC ends with ` · AC-<n>` (e.g. `Loss row · AC-10`).
    Story args are view-model pieces written inline in the story (fine for the kit: they are not mocks of
    the API, and the boundary test only forbids `src/mocks/**`).
  - Every animation and transition has a `prefers-reduced-motion: reduce` override (AC-6, redesign AC-36).
  - Vitest for components needs `jsdom` and `@vue/test-utils@1` (Vue 2): installed by L1; if missing,
    hand off.
- **Tasks:**
  - T16 Tokens and base: `src/design/tokens.css` + `tokens.js` (colours of redesign AC-1, ground, surface,
    ink, secondary, bought + tint, sold + tint, loss, lines; type scale; spacing; radius; focus ring),
    `base.css`, Archivo with expanded width for headline numbers, tabular figures; `Design/Tokens` story —
    redesign AC-1, AC-34 — test: `src/design/tokens.test.js` (values equal the redesign spec; no hex
    outside `src/design/` in `src/**/*.vue`) — check: `docker compose exec -T frontend npx vitest run src/design`
  - T17 Primitives: `format/` helpers (+ tests), `SidePill` (Buyer / Seller), `DeltaBadge` (▲/▼ + words,
    New, Lost, Loss with SR text), `SegmentedControl`, `ToggleSwitch`, `SelectField`, `Button`, `InfoTip` —
    redesign AC-2, AC-10, AC-34, AC-35 — test: `format.test.js`, `DeltaBadge.test.js` — check:
    `docker compose exec -T frontend npx vitest run src/components`
  - T18 `AppHeader` (nav per persona, persona + company always shown) and `FilterBar` (report type, period,
    group by, manager, loss-making toggle; controlled props, emits changes) — redesign AC-26, AC-35 —
    test: stories + `AppHeader.test.js` — check: same as T17
  - T19 States: `ReportState` (loading skeleton of the final size with SR text, empty filters, no data for
    the period, error with role=alert + "Try again" + "Out of date" overlay over last data, forbidden with
    the cabinet link) with the §4 copy — redesign AC-3, AC-32 — test: `ReportState.test.js` (copy per
    state) — check: same as T17
  - T20 `HeroFigure` (label, value, Δ with previous value in words), `CalculationLine` (Bought − Sold =
    Gross (margin) − deduction = Net), `KpiTile` — redesign AC-4, AC-5, AC-20, AC-21, AC-22, AC-25 —
    test: stories + `CalculationLine.test.js` (renders the given numbers; no arithmetic in the component)
    — check: same as T17
  - T21 Charts: `MirroredBarChart` (bought above, sold below one $0 axis, selected months emphasised,
    hover/focus readout aria-live, current month excluded + "{Month} so far: $…"), `SideBarChart`
    (one side from $0, empty months as baseline + "No sales before {month}", "Show as table", accessible
    summary), `Sparkline` — redesign AC-6, AC-7, AC-22, AC-23, AC-24, AC-36 — test: stories with play
    functions (focus a month → readout text) + `MirroredBarChart.test.js` (bar heights, axis from 0) —
    check: same as T17
  - T22 `CompanyTable`: rows with side pills, two-sided bars from one centre line on one scale, Net
    (bought − sold), Net profit (loss colour + true minus), Δ (Loss, New, Lost), sparkline; "—" for a
    missing side; Total row with "—" for Net and the overlap footnote; row button select (aria-pressed) and
    expand (aria-expanded) into endpoint rows; one-endpoint note; fits 1280 px, own scroll box on a phone —
    redesign AC-8, AC-9, AC-10, AC-11, AC-12, AC-27, AC-29, AC-35 — test: stories with play functions +
    `CompanyTable.test.js` — check: same as T17
  - T23 `PeriodGrid`: one metric, periods as columns, Total column, Δ, Total row, printed values, shading
    (one hue for bought/sold, diverging around grey zero for profit and net, per-column scale) with legend,
    "—" for a missing side, > 13 columns → "Switch to Month" / "Narrow the period" instead of the grid —
    redesign AC-16, AC-17, AC-18, AC-19 — test: `PeriodGrid.test.js` (shade steps, guard) — check: same as T17
  - T24 `CompanyPanel`: linked accounts and who linked them, Sold / Bought / Net, net profit split bar (or
    the loss sentence), 12-month mirrored chart, selected-months table, counterparts per side (top 5 +
    "Other (n)", volume and share) — redesign AC-14, AC-15, AC-30 — test: `CompanyPanel.test.js` +
    stories — check: same as T17

### L4 — screens
- **Runs:** after L3, alone
- **Owned paths:** `frontend/src/reports/**`, `frontend/tests/ui/__screenshots__/**`, `frontend/tests/traceability.test.js`, `scripts/verify.sh`, `docs/design/README.md`
- **Skills:** `vue2-best-practices`, `frontend-architecture`
- **Gotchas:**
  - Screens are composition only: kit components + one store composable each. No persona props, no
    fixture imports, no raw response access (boundary test). Persona and company come from the injected
    actor (spec AC-15).
  - Screen stories carry `tags: ['screen']` (the screenshot test selects them) and set states through
    `parameters.scenario`, not args.
  - A Week option in By period has no fixture (`dateGroup` has no `week` in v1): selecting it in a story
    shows the store's error/empty path; do not invent a `week` request. Note it in *Decisions I made*.
  - Baselines: create with `docker compose run --rm ui-tests screens --update`, open a few PNGs to check
    them against the canvas, commit them. Compare at 1440 against the canvas side by side.
  - Interaction tests (spec AC-16) are `play` functions with `@storybook/test` (`userEvent`, `expect`,
    `within`); they run in `ui-tests stories`.
- **Tasks:**
  - T25 `reports/exchange/ExchangeReport.vue` Totals: header, filters, hero + calculation, 12-month chart,
    company table + panel (panel moves below the table when narrow), Totals / By period toggle; stories:
    default, row selected, row expanded, loss shown, persona switch — redesign AC-2, AC-4–AC-15, AC-27,
    AC-29, AC-30 — test: play functions (select a row → panel; expand → endpoint rows; hover/focus month →
    readout) — check: `docker compose run --rm ui-tests stories`
  - T26 By period mode of the same screen: metric switch, grid, > 13 columns guard; stories per metric and
    the guard — redesign AC-16–AC-19 — test: play (switch metric → grid values change; Totals ↔ By period)
    — check: same as T25
  - T27 Cabinets: `reports/cabinet/BuyerCabinet.vue` (My purchases), `SellerCabinet.vue` (My sales, new
    seller), `BothCabinet.vue` (My numbers, links to the other two); "Show as table" — redesign AC-20–AC-26
    — test: play (Show as table toggles; month focus readout) — check: same as T25
  - T28 State stories for all five screens: loading, empty, no data, error, and forbidden for the exchange
    screen opened as buyer and as seller, copy from §4 — spec AC-14, redesign AC-3, AC-32 — test: each
    story asserts its copy in a play function — check: same as T25
  - T29 Screenshot baselines for every screen story at 1440 / 1280 / 390 and no page-level horizontal
    scroll; fix layout until green — spec AC-5, redesign AC-12 — test: `tests/ui/screens.spec.js` —
    check: `docker compose run --rm ui-tests screens`
  - T30 Traceability strict: set `TRACE_STRICT=1` in `verify.sh`, add the missing ` · AC-n` stories
    (AC-34 contrast/no colour-only, AC-35 keyboard, AC-36 reduced motion included), add a row to
    `docs/design/README.md` pointing to Storybook — spec AC-7, AC-13 — test: `tests/traceability.test.js`
    strict — check: `scripts/verify.sh --scope frontend`

## Contracts
| Contract | File | Lane |
|---|---|---|
| API request/response shape (read-only here) | `backend/api/openapi.yaml` | — (existing) |
| Report, dimension, metric names; persona metric sets; Transport and Actor types | `frontend/src/api/contract.js` | L0 |
| View model per screen and `ScreenState` | `frontend/src/stores/viewModels.js` | L0 |
| Fixture catalogue (which report + actor + request each fixture answers) | `frontend/src/mocks/catalog.js` | L0 |

## Dependency graph
```mermaid
flowchart LR
    L0[L0 contract] --> L1[L1 tooling] --> L2[L2 data] --> L3[L3 kit] --> L4[L4 screens]
```

## AC coverage
| AC | Task | Test |
|---|---|---|
| AC-1 | T3, T4, T8, T15 | `ui-tests stories` (every story renders, no backend); README command |
| AC-2 | T4, T8 | `verify.sh --scope frontend` builds Storybook and runs the stories |
| AC-3 | T8 | GitLab job `storybook` artifact `frontend/storybook-static` |
| AC-4 | T4 | axe in `.storybook/test-runner.js` |
| AC-5 | T6, T29 | `tests/ui/screens.spec.js` |
| AC-6 | T5 | reduced-motion pass in the test runner |
| AC-7 | T7, T30 | `tests/traceability.test.js` (strict) |
| AC-8 | T1, T7, T9, T14 | `tests/boundaries.test.js`, store tests |
| AC-9 | T1, T12, T13 | `tests/contract/fixtures.contract.test.js` |
| AC-10 | T10, T11 | `tests/fixtures/invariants.test.js` |
| AC-11 | T1, T11, T12 | `tests/fixtures/access.test.js`, `mockTransport.test.js` |
| AC-12 | T10, T11 | `tests/fixtures/cases.test.js` |
| AC-13 | T25–T27, T30 | screen stories; design review in the PR |
| AC-14 | T12, T14, T19, T28 | state stories with play assertions; store tests |
| AC-15 | T9, T14, T15, T25 | persona toolbar story; boundary test (no persona props) |
| AC-16 | T21, T22, T25–T27 | play functions in `ui-tests stories` |

## Golden snapshots
None change (spec *Numbers*: no formula, aggregation, default filter or snapshot change). Backend untouched.

## Risks
- **One Docker stack per checkout**: `docker-compose.yml` has a fixed `name: exchange-workshop`, so an
  implementer in a worktree running `docker compose` would recreate the shared containers with the
  worktree's mounts. → Lanes run in order in the main checkout; no `isolation: worktree`.
- Storybook 7 + Vite 5 + Vue 2.7 version mismatch → L1 pins 7.6.x everywhere and proves it with the smoke
  story before anything else is built on it.
- Screenshot flakiness (fonts, antialiasing) → baselines only in the `ui-tests` container, bundled font,
  animations off, small `maxDiffPixelRatio`.
- Canvas numbers do not satisfy every invariant (e.g. hidden months) → derived values listed in *Decisions
  I made*; the invariant test is the judge.
- Verify gets slow (Storybook build + Playwright) → one static build reused by both ui-tests runs; report the
  timing in the hand-off.
- The redesign spec is still `draft`; its AC numbers are what the story names carry. If they change,
  `tests/traceability.test.js` fails, which is the intended signal.
