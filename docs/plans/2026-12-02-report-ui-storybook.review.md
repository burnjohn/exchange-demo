# Review: Report UI kit and screens in Storybook

## Round 1

Scope: `git diff 094d7be..HEAD`, focused on `frontend/src/**`, `frontend/.storybook/**`, `frontend/tests/**`,
`docker/ui-tests/**`, `scripts/verify.sh`, `.gitlab-ci.yml` and `docker-compose.yml`. Read-only review. Findings
#1–#4 come from reading the code paths; they were not reproduced by running them, because the frontend's Vue 2
plugin is only installed inside the containers.

| AC | Status | Evidence |
|---|---|---|
| AC-1 | done | `.storybook/test-runner.js` + `tests/ui/offline.js`: every story renders, no request leaves the Storybook origin (106/106); command in `frontend/README.md:16-24` (`make storybook`) |
| AC-2 | done | `scripts/verify.sh` frontend scope: `build-storybook`, `ui_stories`, `ui_screens`; fails on a non-zero exit or on zero stories |
| AC-3 | done | `.gitlab-ci.yml` job `storybook`, artifact `frontend/storybook-static/`; the README says to open it through a static server (see #7) |
| AC-4 | done | `tests/ui/a11y.js`: `checkA11y` with `includedImpacts: ['serious','critical']`, run in `postVisit` for every story |
| AC-5 | partial | `tests/ui/screens.spec.js` checks scroll and the baseline for the 34 stories tagged `screen` at 3 widths; 7 screen interaction stories are untagged and get no page-scroll check (#5) |
| AC-6 | done | `tests/ui/reducedMotion.js`: remounts under `reducedMotion: 'reduce'` and asserts `document.getAnimations()` has nothing running |
| AC-7 | done | `tests/traceability.test.js`, strict by default in verify (32/32); ids matched on a word boundary, with a unit test for that |
| AC-8 | done | `tests/boundaries.test.js`: the rule is tested on each forbidden import, then scans `src/components` and `src/reports`; the `@` alias points to `legacy/`, so no alias bypass |
| AC-9 | done | `tests/contract/fixtures.contract.test.js`: Ajv against `ReportName`, `ReportRequest`, `ReportPage`, with negative cases; `CONTRACT_REQUIRED=1` in verify |
| AC-10 | done | `tests/fixtures/invariants.test.js`; cabinet months add up in `tests/fixtures/access.test.js` ("cabinet invariants") |
| AC-11 | done | `tests/fixtures/access.test.js`: recursive key scan, pivoted and comparison keys, request names, and a planted-leak test |
| AC-12 | done | `tests/fixtures/cases.test.js`: seed names, BrightBid on both sides, Lumen Apps loss, StreamNest new, Glide lost, one endpoint, more than 13 periods |
| AC-13 | done | Screen stories for Totals, By period, Buyer, Seller and Both; the design sign-off against the canvas is a PR step (canvas deviations are listed in DECISIONS) |
| AC-14 | partial | Each of the five screens has loading, empty, no-data and error stories; forbidden exists only for Totals (`ExchangeStates.stories.js`, no `mode` arg), not for By period (#4) |
| AC-15 | done | `.storybook/decorators/withDataLayer.js`, `src/access/actor.js`; screens take no persona prop; story "Persona from the toolbar (no persona props) · AC-32" |
| AC-16 | done | Play functions: "Month readout on hover and focus", "Select a row", "Expand and collapse", "Switch metric and layout… Totals ↔ By period", "Show as table and month readout" |

| # | Severity | Finding | Where | Failing input → wrong result |
|---|---|---|---|---|
| 1 | Should | The one-sided cabinet store never passes `{ as: side }`, but `apiActor` refuses a `both` actor without it. The Both header still links to My sales and My purchases. | `src/stores/cabinets.js:54` (`fetchSide(client, side, today, range)` with no `as`); `src/stores/useSideCabinet.js:9`; `src/api/reportClient.js` `apiActor`; nav built at `cabinets.js:18` | Actor `both-brightbid` opens My purchases (`BuyerCabinet`). `apiActor` throws 403, `stateFromError` gives `forbidden`, and BrightBid sees "This report is not available for Company · BrightBid" on its own purchases. The `both-brightbid-bought` fixtures already answer these exact requests when run with `{as:'buyer'}`. `cabinetHeader` also marks My numbers (`pages[0]`) as current on that page. No story covers this, because the cabinet stories pin their persona. |
| 2 | Should | The "Show loss-making" default is `true`. The redesign spec *Numbers* says the toggle "keeps today's default (loss-making hidden) until a PDR decides RPT-04; the canvas shows it on only to demonstrate the Loss state". No DECISIONS entry covers the change. | `src/stores/exchange.js:22` (`showLossMaking: true`), used by `useExchangeTotals` and `useExchangeByPeriod` | Exchange Totals opens with Lumen Apps and every loss-making row in the table and the Total, and the request has no `netProfit > 0` filter. Once connected to the API, the default ranking and Total differ from the spec. Fix: default `false`, and have the canvas stories pass `showLossMaking: true` as their first state. |
| 3 | Should | The company panel and the endpoint expand don't follow the Totals filters. `useCompanyPanel(selectedId)` builds its own `exchangeFilters(today)` and reloads only when the selection changes. `expand()` writes its result into whatever model is current when it resolves. | `src/reports/exchange/ExchangeTotals.vue:113`; `src/stores/useCompanyPanel.js` (filters from `initial`, `watch(selected)` only); `src/stores/useExchangeTotals.js:20`; `ExchangeTotals.vue:140` | (a) Period set to an earlier quarter, then a row is clicked: the table shows that quarter, but the panel loads and labels the default period. (b) BrightBid expanded, then the period changes before `expand` resolves: the old period's endpoints land on the new period's BrightBid row, and the next expand short-circuits on `row.endpoints` (`:140`) and keeps them. Both are latent in Storybook only because other periods have no fixtures; they appear once the API is connected. |
| 4 | Should | AC-14 asks for forbidden states for the exchange screens opened as buyer or seller; only the Totals mode has them. | `src/reports/exchange/ExchangeStates.stories.js`: both Forbidden stories have no `args: { mode: 'by-period' }` | No story shows By period as Buyer · Apex or Seller · StreamNest. Its forbidden path is untested, and so is the 422 path for its exchange-only metrics (`PERIOD_METRICS` includes `netProfit`). |
| 5 | Should | AC-5 says every screen story gets no page-level horizontal scroll. Taking the 7 interaction stories out of the `screen` tag (accepted in DECISIONS to avoid screenshots) also drops their scroll check at 390 px. Those are the panel-open and endpoints-expanded layouts, the most likely to overflow (redesign AC-12). | `tests/ui/screens.spec.js` filters by `tags.includes('screen')`. Untagged: `screens-exchange-report--select-row`, `--expand-row`, `--month-readout`, `--switch-metric`, `--too-many-switch-to-month`, `screens-both-cabinet--month-readout`, `screens-buyer-cabinet--show-as-table` | Selecting a row at 390 px with the panel stacked, or opening the 13-plus-column grid, could overflow the page and every check would still pass. Fix: run the `scrollWidth <= innerWidth` assertion on all `src/reports` stories and keep `toHaveScreenshot` on the `screen` tag only. |
| 6 | Consider | The By period segmented control offers Week, which has no v1 request, so it lands on the error state. The plan flagged this (line 43) and there is a story for it, but in a client demo it looks like a bug. | Story "By period: Week has no v1 request, error state" | Click Week → "error, Try again". Hide or disable Week until R4. |
| 7 | Consider | The CI comment says to open `storybook-static/index.html` "from the job's artifacts in a browser". The build loads `<script type="module">`, which Chromium blocks from `file://`, and GitLab renders HTML artifacts only with Pages. The README correctly says to use a static server. | `.gitlab-ci.yml`, comment above the `storybook` job | Downloading the artifact and double-clicking `index.html` gives a blank Storybook. Align the comment with the README. |
| 8 | Consider | The manager filter name is a bare string, `'accountManagerId'`, not a `contract.js` constant. The OpenAPI example names it `dspAccountManagerId`, and with no fixture the mock answers 404, shown as the error state. | `src/stores/requests.js` `exchangeCompaniesRequest` | Picking a manager in Storybook gives the error state. After R4 renames the filter, no test catches the drift (AC-9 covers fixtures, not live requests). |
| 9 | Consider | Switching Totals ↔ By period unmounts the mode (`v-if`), so its store and filters are thrown away. | `src/reports/exchange/ExchangeReport.vue:4-5` | Period set to the previous quarter in Totals, then switch to By period: it opens on the last 6 months. AC-13 (URL state, later) will need one shared filter state anyway. |

Insight candidates:
- `both` is a UI-only persona: every store that runs a cabinet report for it must pass `{ as }`, so the one-sided
  stores should derive `as` from the actor. A store-level test with `actor.persona === 'both'` for each cabinet
  would have caught #1.
- Screenshot scope and layout scope are different things: dropping a story from screenshots should not drop it
  from the no-horizontal-scroll check.
- The mock transport turns "no fixture" into a 404, which screens show as the error state. In Storybook, any
  filter or period without a fixture therefore looks like a server error; reviewers should not mistake it for a
  screen bug.

Verdict: FIX NEEDED (AC-5 and AC-14 partial; findings #1–#5 are round-1 Shoulds; no Must)

## Round 2

Scope: `git diff c2a5529..HEAD` (F1–F5, insights, the orchestrator's run commit). Read-only. Evidence comes from
the diff, the static build's `frontend/storybook-static/index.json`, and the verify summary (VERIFY OK scope=all
full=1). One check was run by hand: the request builder against the committed fixture (#10).

| R1 # | Status | Evidence |
|---|---|---|
| 1 | fixed | `stores/cabinets.js:58` passes `as: side` to `fetchSide` (`:41-46`, forwarded to every `client.run`) when `actor.persona === 'both'`. `cabinetHeader(actor, page)` now marks the page shown (`current: p === page`). Skeletons get `side` too (`useSideCabinet.js:10`). Store tests: buyer 228,400 and seller 61,200 for BrightBid, the current page, and a state skeleton. Story `screens-buyer-cabinet--both-opens-my-purchases` (tag `layout`). My sales has a store test but no story; that is enough. |
| 2 | fixed | `stores/exchange.js:22` `showLossMaking: false`; both `clearFilters` reset to false; the Loss story opens with `args.query: {showLossMaking: true}`; the Totals story asserts the checkbox is off, there is no Lumen Apps row, and it shows "Total, 21 companies". The empty state now offers "Show loss-making" (`lossMakingShown: false`; baselines grew accordingly). The Total-row Σ question is correctly left open for the person in DECISIONS. New side effects: #10 and #11. |
| 3 | fixed | (a) `useCompanyPanel(selectedId, filters)` shares the Totals reactive filters and watches `[selected, filters.period]`; there are tests that the panel asks for Jun–Nov and never Sep–Nov. (b) `useExchangeTotals` keeps a reload generation, `expand` returns `false` and drops the answer when the rows were reloaded meanwhile, and `toggleEndpoints` collapses in that case. The held-transport test proves it, including that the next expand loads again. `setFilters` also clears the selection and the expansion, so the UI never shows a stuck "Loading endpoints…". |
| 4 | fixed | `ExchangeStates.stories.js`: `ByPeriodForbiddenBuyer` and `ByPeriodForbiddenSeller` with `args: { mode: 'by-period' }`, under meta `tags: ['screen']`; 6 new baselines (12 forbidden PNGs in total). The play asserts the copy and the cabinet link. |
| 5 | fixed | `tests/ui/screens.spec.js`: the `layout` stories (8 in the build: the 7 from R1 plus `both-opens-my-purchases`) get the scroll check at 1440/1280/390 after `storyRendered`. Play errors are collected separately, because SB 7.6 sends `storyRendered` after a throw (in INSIGHTS). A guard test fails on any `src/reports` story without `screen` or `layout`; in the current build it lists none. AGENTS.md documents the rule. |

| # | Severity | Finding | Where | Failing input → wrong result |
|---|---|---|---|---|
| 10 | Consider | F2 changed the default of `exchangeCompaniesRequest` to `showLossMaking = false`, but the fixture generator still calls it without options. Regenerating (which `src/mocks/README.md:14` asks for after changing a request builder) would bake `filters: [netProfit > 0]` into `exchange-companies.json`. The mock strips metric filters before matching (`mockTransport.js:72-76`), so neither the default nor the Loss request would match. Checked: generator default filters `[{"name":"netProfit","operator":">","value":0}]`, committed fixture `undefined`, 24 rows with 3 loss rows. | `src/mocks/generate.mjs:220`; `src/stores/requests.js:54` | Run `vite-node src/mocks/generate.mjs`: every Totals story gets a 404 and shows the error state, and the catalog's "loss-making shown" fixture claims a filter its rows contradict. Fix: `R.exchangeCompaniesRequest(range, { showLossMaking: true })` in the generator. A test that the generator's output equals the committed fixtures would catch this kind of drift. |
| 11 | Consider | By period now opens with "Show loss-making" off, but its requests send no filter (`byPeriodCompaniesRequest`/`byPeriodTotalsRequest`), and its fixtures include Lumen Apps. The checkbox state contradicts the rows shown. In the empty state, the new "Show loss-making" button only reloads the same result. This is in the backlog follow-ups, but F2 made it visible: before F2, "on" matched the unfiltered data. | `src/reports/exchange/ExchangeByPeriod.vue:3,12`; `src/stores/requests.js:75-90`; `src/mocks/fixtures/exchange-by-period-month.*.json` | By period, default state: the checkbox is unchecked and the loss-making company is still in the grid. Fix now or hide the toggle on By period until the follow-up lands. |
| 12 | Consider | `ui_screens` counts every `✓ … @ <width>` line as a compared screenshot, and the new `layout: … @ <width>` tests match too. The summary "screenshots compared: 132" is really 108 screenshots (36 `screen` × 3) plus 24 layout checks (8 × 3); 134 = 132 + 2 meta tests. | `scripts/verify.sh:123` | The report overstates visual coverage by 24 (the run summary said "132 screenshots"). Fix: count only lines that do not start with `layout:`, and print the layout count separately. |

Carried over from round 1, unchanged: #6–#9 (Consider).

Verdict: OK (all round-1 Shoulds #1–#5 fixed with tests or stories; AC-5 and AC-14 now done; new findings #10–#12 are Consider; no Must)
