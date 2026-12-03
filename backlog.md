# Backlog

The task queue of the current run and its memory across compaction and agent hand-offs. The main session
owns it; an implementer edits only its own lane section (ticks tasks, writes its hand-off). Any follow-up
found during the run goes here at once. Rules: [docs/process/workflow.md](docs/process/workflow.md).

Format:

```
## <plan path>
### L1 backend
- [ ] T2 <title> — AC-2 — check: <narrow command>
- [x] T1 <title> — VERIFY OK scope=backend (2026-12-02)
- Hand-off 2026-12-02: done T1; next T2; state: …; blocked: no; watch out: …
```

## Open

## docs/plans/2026-12-02-report-ui-storybook.md
### L0 contract
- [x] T1 contract.js: types, report/dimension/metric names, persona metric sets — AC-8, AC-9, AC-11 — check: docker compose exec -T frontend npx vitest run src/api
- [x] T2 viewModels.js + mocks/catalog.js — AC-8, AC-12, AC-14, AC-15 — VERIFY OK scope=frontend full=0 (2026-12-03)
### L1 tooling
- [x] T3 Storybook 7.6 + bundled Archivo + smoke story + deps for later lanes — AC-1 — check: docker compose exec -T frontend npm run build-storybook -- --quiet
- [x] T4 ui-tests service, test runner with smoke + axe — AC-1, AC-2, AC-4 — check: docker compose run --rm ui-tests stories
- [x] T5 reduced-motion pass — AC-6 — check: docker compose run --rm ui-tests stories
- [x] T6 screenshot test at 1440/1280/390 + no horizontal scroll — AC-5 — check: docker compose run --rm ui-tests screens
- [x] T7 traceability + import-boundary tests — AC-7, AC-8 — check: docker compose exec -T frontend npx vitest run tests
- [x] T8 verify.sh frontend scope, GitLab storybook artifact, docs — AC-1, AC-2, AC-3 — check: scripts/verify.sh --scope frontend
- Hand-off 2026-12-03: done T3–T8 (commits "L1 T3"…"L1 T8"); next: L2; state: `scripts/verify.sh --scope frontend` → VERIFY OK (1 story, 3 screenshots, traceability 0/32 in report mode), `--scope backend` → VERIFY OK; blocked: no; watch out:
  - Versions: storybook / @storybook/* 7.6.24, @storybook/test-runner 0.16.0, @playwright/test + playwright 1.49.1 with `overrides.playwright-core = 1.49.1` (jest-playwright-preset pulled 1.65), image `mcr.microsoft.com/playwright:v1.49.1-jammy`; upgrade all three together.
  - `ui-tests` mounts `frontend/` read-only (only `tests/ui/` writable), plus `backend/api/openapi.yaml` and `docs/specs` (ro; the traceability test needs the spec, the frontend container cannot see it). Vitest in ui-tests runs through `vitest_run` in `docker/ui-tests/entrypoint.sh` (copies the config into the node_modules volume: Vite 5 writes a temp file next to the config). L2's `contract` command already exists; L2 adds the verify step.
  - Traceability runs in `ui-tests trace`, not in the frontend container (there it skips with a message). L4 T30: set `TRACE_STRICT` default to 1 in `verify.sh` (`TRACE_STRICT="${TRACE_STRICT:-0}"`).
  - The smoke story `Tooling/Smoke` is tagged `screen` so the screenshot pipeline has a baseline now; L4 may drop the tag and its 3 PNGs once real screens exist.
  - Vue 2 templates drop `<style>`; story CSS must come from a component or an imported `.css`.
  - Root `AGENTS.md` is still pre-R1 elsewhere (`resources/js`, `app/`, `Modules/`, `make routes`): I changed only the commands table and the frontend module links. Untracked `.vite/ bootstrap/ public/ storage/ vendor/` at the repo root are not L1's and were left alone.
  - The frontend container had lost its network (EAI_AGAIN) at the start; `docker compose up -d --force-recreate frontend` fixed it.

### L2 data
- [x] T9 report client, http transport, actor + clock injection — AC-8, AC-15 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T10 exchange fixtures + invariants + cases — AC-10, AC-12 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T11 cabinet fixtures + access test — AC-11, AC-12 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T12 mock transport (fixture pick, 422/403, scenarios) — AC-9, AC-14, AC-15 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T13 contract test of fixtures against openapi.yaml — AC-9 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T14 store composables → view models + states — AC-8, AC-14, AC-15 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T15 preview.js, persona toolbar, withDataLayer decorator — AC-1, AC-15 — VERIFY OK scope=frontend full=0 (2026-12-03)
- Hand-off 2026-12-03: done T9–T15 (commits "L2 T9"…"L2 T15"); next: L3; state: `scripts/verify.sh --scope frontend` → VERIFY OK (104 vitest passed, 5 stories, 40 fixtures valid against openapi.yaml); blocked: no; watch out:
  - **For L3/L4 (how to use the data layer).** A screen calls one composable in `setup()`: `useExchangeTotals()` → `{ model, filters, reload, expand(companyId) }`; `useExchangeByPeriod()` → `{ model, filters, metric, reload }` (period defaults to `last-6-months` = Jun–Nov 2026, as on the Period canvas); `useCompanyPanel(idRef)`; `useBuyerCabinet()`, `useSellerCabinet()`, `useBothCabinet()`. `model.value` is the L0 view model; `model.value.status.state` drives the state stories. Stories set `parameters.scenario` (`loading | empty | no-data | error`) and, for forbidden, `parameters.persona` (`buyer-apex | seller-streamnest | both-brightbid`): an exchange screen opened as buyer/seller gets 422 from the mock, as both a 403 from the client → state `forbidden` with `{ persona, company, cabinetLabel }`. Story-level `globals` do not exist in Storybook 7.6, hence the parameter. Fixed today = 2026-12-02.
  - **View model additions / gaps (L0 typedefs unchanged).** `null` skeleton fields (`hero`, `calculation`, `total`, `supporting`…) in non-ready states. `BothCabinet.hero` also has `previous` / `previousLabel` (canvas "Jun–Aug 2026: −$152,900"). `StateInfo.dataStartsLabel` is never set: no endpoint says when data starts ("Data starts in Oct 2025" copy needs `/me` or a reference list). `CompanyPanel.accounts` is a sentence from the sides only: who linked the accounts and when comes with the companies API (R7). `CompanyRow.net` is the returned `netBoughtSold` for one-sided rows too (canvas shows +$231.4K for Apex), not `null` as the typedef comment says.
  - **Arithmetic in stores beyond Δ (review).** (1) Both cabinet: hero, previous and table "Sold − bought" subtract the seller and buyer answers — no API persona may return a company's own `netBoughtSold`. (2) Panel counterparts: rows after the 5th are summed into "Other (n)" and share = amount ÷ the side total from the same response. (3) Margin Δ in points. If the backend should return these, it is a contract change (R4).
  - **Fixture decisions** are in `frontend/src/mocks/README.md` (company ids: buyers = `dsp_companies.id`, seller-only = 100 + `ssp_companies.id`; actor ids 1 / 4 / 2; canvas margin Δ ▼0.3 pp and Apex impressions/CPM Δ disagree with the canvas months, fixtures follow the months → ▲0.2 pp, ▲6.3 %, ▼0.2 %; BrightBid seller-side counterpart shares 25.5/18/16/10/6 %; "Other (7)" not (9)). Regenerate with `docker compose exec -T frontend npx vite-node src/mocks/generate.mjs`; requests come from `src/stores/requests.js`, so change a request there, regenerate, and the contract test checks it.
  - **Mock `empty` scenario** empties every call but the history ones (only `dateMonth` as dimension): the 12 months and By-period totals stay, period totals and lists go empty. Week in By period → state `error` without a request (no `week` in v1).
  - `verify.sh`: L2 added one line (contract step, `CONTRACT_REQUIRED=1` so a missing YAML fails). Seen once (T11): "frontend tests reported no passed tests" with 63 passed; a rerun was green. Likely `echo "$out" | grep -Eq` under `set -o pipefail` (SIGPIPE race when grep -q exits early); fix by `grep -E … >/dev/null` in L1's/L4's next touch of that block.
  - `.storybook/preview.js` globs `src/design/*.css` (eager), so L3's `tokens.css` / `base.css` load without editing it; if base must load after tokens, import them explicitly then.
### L3 kit
- [x] T16 tokens + base + Design/Tokens story — RD AC-1, AC-34 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T17 format helpers + primitives — RD AC-2, AC-10, AC-34, AC-35 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T18 AppHeader + FilterBar — RD AC-26, AC-35 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T19 ReportState (all states, §4 copy) — RD AC-3, AC-32 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T20 HeroFigure, CalculationLine, KpiTile — RD AC-4, AC-5, AC-20–AC-22, AC-25 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T21 MirroredBarChart, SideBarChart, Sparkline — RD AC-6, AC-7, AC-22–AC-24, AC-36 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T22 CompanyTable — RD AC-8–AC-12, AC-27, AC-29, AC-35 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T23 PeriodGrid — RD AC-16–AC-19 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T24 CompanyPanel — RD AC-14, AC-15, AC-30 — VERIFY OK scope=frontend full=0 (2026-12-03)
- Hand-off 2026-12-03 (agent 1 of 2): done T16–T20 (commits "L3 T16"…"L3 T20"); next: T21–T24 (fresh agent); state: `scripts/verify.sh --scope frontend` → VERIFY OK (40 stories, traceability 14/32); blocked: no; watch out:
  - **How the kit is built.** One folder per component in `src/components/<Name>/` (`Name.vue`, `Name.stories.js`, `Name.test.js`). Styles only through `var(--<group>-<name>)` from `src/design/tokens.css`; `tokens.js` is the same set for JS (SVG geometry, tests) and `tokens.test.js` fails if the two differ or a `.vue` outside `src/design` holds a raw colour (`#hex`, `rgb(`, `hsl(`). Add a token in both files. Global utilities in `base.css`: `.num` (tabular), `.wide` (wdth 125), `.sr-only`, `.sw .sw--bought/.sw--sold` (legend swatch); a global reduced-motion override; components still add their own.
  - **Number formatting**: `src/components/format/index.js` (`moneyCompact` $1,312.9K as on the canvas, `moneyFull`, `moneyCents`, `moneyTick` for axes, `countCompact`, `percent`, `monthRange`, `deltaParts/deltaText`). Missing → "—". No formulas.
  - **Reuse for T21–T24**: `DeltaBadge` (`delta`, `loss` → "▼ Loss" + SR "Loss-making in this period", New/Lost pills, `toneDown=false` keeps a fall in ink), `SidePill`, `SegmentedControl` (buttons with aria-pressed, or links with `href` + aria-current; `routed` emits instead of following), `InfoTip` (column tooltips of §6), `AppButton` (renamed from `Button`: a `<Button>` tag can clash with the native element in Vue 2 templates; icons `link`, `download`, `retry`).
  - **Gotchas hit**: (1) `<script setup>` hoists `defineProps`, so a validator that names a local constant breaks only the Storybook build: put such constants in a plain `<script>` block (`kit.test.js` now compiles every `.vue` in Vitest, so this fails early). (2) Vue 2 condenses template whitespace: `.text()` of sibling blocks has no spaces, and a closing tag on its own line adds a trailing space inside inline elements; test per element. (3) `<output>` has the implicit role `status`: a story event log made `getByRole('status')` ambiguous. (4) axe `label-content-name-mismatch` is serious: an `aria-label` must contain the visible text (AppHeader brand now uses its visible text). (5) Opacity on text fails axe contrast: the stale ("Out of date") block is greyed with `filter: grayscale(1)` + a dashed frame.
  - **Outside owned paths**: `frontend/vitest.config.mjs` got the Vue 2 plugin (component tests opt into the DOM with `// @vitest-environment jsdom`); the 3 `Tooling/Smoke` baselines were regenerated (base.css paints the ground colour). Both needed for L3.
  - **Decisions (also for the reviewer)**: focus ring = bought colour 2px/offset 2px (Main canvas; the cabinet canvases use ink); hero Δ is ink whatever the direction (arrow + word carry it), row Δ down is loss-red as on the canvas; "Lost" pill on the neutral track colour (no canvas example); `ToggleSwitch` is a native checkbox (the canvas draws a checkbox); new-period hero sentence follows the Seller canvas ("You started selling in Oct 2026, so there is nothing to compare with yet.") over §6's shorter "New: you started selling in {month}"; `HeroFigure` has a `both` size (`--size-hero-both`, clamp(46px, 4.6vw, 72px) from the Both canvas); `ReportState` no-data copy drops "Data starts in …" while `dataStartsLabel` is unset (L2 gap) but still offers "Use the earliest available period"; the forbidden link takes `cabinetHref` from the screen (the view model has only the label); `AppHeader.personaLabel` is optional (pills show the side; kept so `v-bind="header"` works).
- Hand-off 2026-12-03 (agent 2 of 2): done T21–T24 (commits "L3 T21"…"L3 T24"); next: L4 screens (T25–T27); state: `scripts/verify.sh --scope frontend` → VERIFY OK (65 stories, traceability 32/32); blocked: no; watch out:
  - **New kit pieces (props = view-model pieces; screens mostly `v-bind`)**: `MirroredBarChart` (`months`, `partialMonth`, `fields` = readout keys in order, `format` compact/full, `plotHeight` 262 Main / 190 Both, `variant="mini"` for the panel; emits `select(month)`), `SideBarChart` (`months`, `valueKey` bought/sold, `title`, `tableHref` '#table' → give the month table `id="table"`, `partialMonth`), `Sparkline`, `CompanyTable` (`rows`, `total`, `selectedId`, `expandedId`, `previousLabel` 'Jun – Aug', `sparkMonths`; emits `select(id)`: the screen sets `selectedId = id` and toggles `expandedId`, see the story wrapper; slot `action` for "Show all 24 companies"), `PeriodGrid` (`v-bind` the ExchangeByPeriod piece + `groupBy`, `previousLabel`, `totalLabel`; emits `switch-to-month`, `narrow-period`; title and metric SegmentedControl stay in the screen, see the `One metric at a time` story), `CompanyPanel` (`v-bind="panel"` + `periodLabel`; `status.state === 'loading'` shows its own skeleton, other states are the screen's).
  - Sample view models for stories live next to the components (`charts/storyMonths.js`, `CompanyTable/storyRows.js`, `PeriodGrid/storyPeriods.js`, `CompanyPanel/storyPanels.js`), copied from the canvases; they are not API mocks and screens must not import them.
  - **L0 contract gaps (not changed)**: MonthPoint has no `net` (bought − sold), so the panel's month table drops the canvas's Net column (Month, Sold, Bought, Profit) instead of computing it; EndpointRow has no `sparkline`, so endpoint rows show it only when the store adds one; CompanyRow/EndpointRow `net` is null for a one-sided company per viewModels.js, so Net prints "—" where the Main canvas prints "+$231.4K".
  - **Gotchas hit**: (1) Chromium gives `<button>` `align-items: flex-start`: a month column built as a flex button collapses its bar spans to 0 width (the canvas markup has the same latent bug); the charts set `align-items: stretch` and their stories assert bar width > 0, since jsdom has no layout. (2) A `visibility: hidden` tooltip bubble still adds scroll width: the 12-months header tip pushed the company table to 924 px at 1280; InfoTip bubbles are now `display: none` when closed (aria-describedby still reads them) and take `align="end"` near a right edge. (3) A value printed inside a month button that is not in its aria-label fails axe `label-content-name-mismatch`; the side chart prints top values in a separate aria-hidden layer. (4) `trigger('focus')` in @vue/test-utils 1 did not reach the dynamic `<component :is="'button'">` listener; mount with `attachTo: document.body` and call `element.focus()`.
  - **Decisions (also for the reviewer)**: chart months are HTML flex buttons as on the canvas, not SVG `<rect>` (the plan says hand-written SVG; the point was no network chart library, and real buttons are AC-35); one dollar scale for both halves (`plotHeight` split by max bought : max sold, ticks on 1/2/5 steps up to the max); one-sided chart tops at the round tick above the max; readout text "Nov 2026: bought $447.2K, sold …" (single spaces, not the canvas's double); side chart labels the last month and the first active month; a missing side prints "—" in secondary ink, not the canvas's #8A90A2 (fails AA); the table row button carries both `aria-pressed` (selected) and `aria-expanded` (endpoints), one control as on the canvas; Total row Net cell "—" has the "Not shown: …" text for screen readers too; By period shades with CSS `color-mix()` on tokens (no raw rgba), the legend's grey zero is `--color-surface-seg` (the canvas's ground swatch is invisible on the ground); guard copy "{n} weeks don't fit. Switch to Month, or narrow the period." from views §5; panel "Other (n)" bar uses the side tint instead of opacity; panel month table header "Month" with full labels (selected months can cross a year).
### L4 screens
- [x] T25 Exchange Totals screen + interactions — RD AC-2, AC-4–AC-15, AC-27, AC-29, AC-30 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T26 Exchange By period — RD AC-16–AC-19 — VERIFY OK scope=frontend full=0 (2026-12-03)
- Hand-off 2026-12-03 (orchestrator): the previous L4 agent hit the account usage limit mid-T27. Uncommitted in the tree: src/reports/cabinet/**, a tokens.css change, ExchangeReport.stories.js (interaction stories no longer tagged `screen`, so their 12 baselines are deleted on purpose), regenerated too-many-columns and new cabinet baselines. Its last note: fixed the seller "New" tint in the month table; was re-baselining and running the check before committing T27. Review the diff, finish T27, commit.
- [x] T27 Buyer, Seller, Both cabinets — RD AC-20–AC-26 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T28 state stories for all screens — AC-14, RD AC-3, AC-32 — VERIFY OK scope=frontend full=0 (2026-12-03)
- [x] T29 screenshot baselines — AC-5, RD AC-12 — VERIFY OK scope=frontend full=0 (2026-12-03); 34 screen stories (35 with Tooling/Smoke until T30) × 1440/1280/390, no page-level horizontal scroll
- [x] T30 traceability strict + docs — AC-7, AC-13 — VERIFY OK scope=frontend full=0 (2026-12-03), TRACE_STRICT=1
- Hand-off 2026-12-03 (L4b): done T27–T30 (commits "L4 T27"…"L4 T30"); next: review gate; state: `scripts/verify.sh --scope frontend` → VERIFY OK, traceability strict 32/32; blocked: no; watch out:
  - **T27 review of the previous agent's work.** Kept as it was, plus two fixes seen in the baselines: KPI tiles stack when two do not fit (Both at 390 px pushed "$228,400" past the card), and a new seller's tiles show no "New" pill (canvas Seller has none; the hero already says it).
  - **Kit gaps for L3 (not worked around).** (1) The seller month table's first month reads "New"; canvas Seller says "First month" (DeltaBadge copy). (2) Forbidden state: AppHeader takes the cabinet width for a buyer/seller while the exchange page below keeps the exchange width, so the header and the message card do not line up (x 124 vs 48 at 1440). (3) MirroredBarChart has no "Show as table"; canvas Both has none either, so Both has no table link. Contract gaps as known: MonthPoint has no `net`, EndpointRow has no `sparkline`.
  - **Screens vs interaction stories.** Only stories tagged `screen` get screenshots (34 × 3); interaction stories (click/focus) are untagged so a play's clicks never land in a baseline.
  - **Slow Docker on this machine.** `ui-tests` runs took 5–10 min wall time under load (tests themselves take < 1 min).


### Review round 1 fixes (Should; owner: L2 stores + L4 screens)
- [x] F1 both-sided actor opens My purchases / My sales: one-sided cabinet store passes `{ as: side }` for a `both` actor (src/stores/cabinets.js:54, useSideCabinet.js) + store test + story "Both opens My purchases" — check: docker compose exec -T frontend npx vitest run src/stores
- [x] F2 "Show loss-making" defaults to false (redesign: hidden until RPT-04 PDR; src/stores/exchange.js:22); stories that demonstrate Loss set it on explicitly; screenshots updated — check: scripts/verify.sh --scope frontend
- [x] F3 company panel follows the Totals filters (period), and endpoint loads drop stale responses (request token / latest-wins) (ExchangeTotals.vue:113, useExchangeTotals.js:20) + test — check: docker compose exec -T frontend npx vitest run src/stores
- [x] F4 forbidden-state stories for By period as buyer and as seller (AC-14) — check: docker compose run --rm ui-tests stories
- [x] F5 no-horizontal-scroll check for the 7 untagged screen interaction stories (separate tag, e.g. `layout`, checked at 3 widths without baselines) (AC-5) — check: docker compose run --rm ui-tests screens
## docs/plans/2026-12-02-pie-chart-other-slice.md
### L1 frontend
- [x] T1 Vitest + npm test — AC-6 — check: docker compose exec -T node npm test — VERIFY OK scope=frontend full=0
- [x] T2 shareChart helper + tests — AC-1..AC-4 — check: docker compose exec -T node npx vitest run resources/js/lib/finance — VERIFY OK scope=frontend full=0
- [x] T3 both views use the helper — AC-5 — check: scripts/verify.sh --scope frontend — VERIFY OK scope=frontend full=0
- [x] T4 verify.sh runs frontend tests; AGENTS.md commands — AC-6 — check: scripts/verify.sh --scope frontend — VERIFY OK scope=frontend full=0

## Follow-ups
- [ ] Phase B: one data layer — the redesign screens use api/reportClient.js + access/actor.js, the SPA uses api/client.js + access/store.js (R6); merge them when connecting the screens
- [ ] Review #10: `src/mocks/generate.mjs:220` must call `exchangeCompaniesRequest(range, { showLossMaking: true })`, or regenerating fixtures breaks every Totals story (404)
- [ ] Review #12: `verify.sh:123` counts layout checks as screenshots ("132" = 108 screenshots + 24 layout checks)
- [ ] Product (RPT-04): should the Total row follow the loss-making filter? Today: "Total, 21 companies" with Σ from all deals. If yes: a filtered totals fixture (catalog, L0)
- [ ] By period ignores showLossMaking and managerId (`byPeriodCompaniesRequest`, `byPeriodTotalsRequest` send no filters); the checkbox reloads but changes nothing
- [ ] Kit: cabinet month table says "New" for the first month where the canvas says "First month"; forbidden state header and page widths do not line up (x 124 vs 48 at 1440); MirroredBarChart has no "Show as table" (canvas Both has none either)
- [ ] View models: `MonthPoint.net` (panel month table Net column) and `EndpointRow.sparkline` are missing; add with R4 report definitions
- [ ] R4: allow `netBoughtSold` for a both-sided actor (A2), then drop the sold − bought subtraction in `src/stores` (Both cabinet)
- [ ] Redesign spec / canvas: margin Δ and Apex impressions/CPM Δ on the canvas contradict its own monthly numbers; fixtures follow the months
- [ ] L0 gaps: `dataStartsLabel` has no source report; panel `accounts` text waits for R7 company links
- [ ] `.claude/skills/vue2-best-practices/SKILL.md:206` still describes the pie "other" bug fixed in 98a94cb; update the row at the next skill cleanup (a person edits skills)
- [ ] `lineChartData` sorts `tableItems` in place in both report views (resources/js/INSIGHTS.md); fix with a copy when the views are next touched
