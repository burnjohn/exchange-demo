# Decisions

Decisions made during a run that no spec or plan covered: an escalated question, a default chosen, a
contract changed mid-run. One entry per decision; `scripts/ship.sh` copies this file into the PR body.
Lasting architecture choices become ADRs, product behavior becomes PDRs (see
[docs/README.md](docs/README.md)); this file is the run's journal, not their replacement.

Entry: `- YYYY-MM-DD <spec or task id>: <decision> — why: <reason> — by: <orchestrator | person>`

## Current run (financial-report-redesign, phase B + S6)
- 2026-12-03 SPEC-2026-12-02-financial-report-redesign: spec approved as is, with A1–A8 — by: person
- 2026-12-03 SPEC-2026-12-02-financial-report-redesign: Financial overview, Profit by and ARPC move onto the new kit and the old components are deleted (new slice S6, AC-40–AC-44) — why: "legacy components are not needed" — by: person
- 2026-12-03 SPEC-2026-12-02-financial-report-redesign: the Total row stays Σ over all deals whatever the loss-making toggle (RPT-04, AC-11) — by: person
- 2026-12-03 SPEC-2026-12-02-financial-report-redesign: `week` is added to the OpenAPI `dateGroup` — by: person
- 2026-12-03 SPEC-2026-12-02-financial-report-redesign: one name set = the spec's (`sspSpend`, `dspSpend`, `companySides`); the backend renames `sold`/`bought`/`sides`, the two by-company golden snapshots change key names only — why: the screens, fixtures and contract tests already use them; the old by-company page is removed — by: orchestrator
- 2026-12-03 plan financial-report-redesign: big mode, lanes strictly in order L0→L4 in one checkout — why: fixed compose project name — by: orchestrator
- 2026-12-03 plan financial-report-redesign: everything in one PR; a final whole-app gate (T31: every route × persona on the seed, verify --full) — why: all of it must reach main and work — by: person
- 2026-12-03 plan financial-report-redesign: `verify.sh --full` runs once, at the end, inside `ship.sh` after the reviewer gate; until then only task checks and `--scope` checks — why: the full run takes ~15 min — by: person
- 2026-12-03 plan financial-report-redesign: the both-sided persona comes from `/me` `company.sides`, not a new API persona — why: the API keeps three personas; a both-sided company acts as buyer or seller per request — by: orchestrator

- 2026-12-03 plan financial-report-redesign: plan approved; run started on branch feat/financial-report-redesign-phase-b — by: person
- 2026-12-03 task T-22: the plan runs on main 152c5f6 (base moved from 5af9e26) by Jarvis on `jarvis/T-22`, one draft PR via the Jarvis engine instead of `scripts/ship.sh` — by: person
- 2026-12-03 task T-22: share chart and What changed join this run (all 7 canvas screens); both specs approved: 6 named slices, the donut follows the table filters, Profit by keeps ≤ 20; What changed 3 % and $1,000, previous period only, own exchange route — by: person
- 2026-12-03 task T-22: dark theme stays out (redesign non-goal; needs its own spec) — by: person
- 2026-12-03 task T-22: kit donut in `src/components/ShareDonut/`, helper `src/reports/shareSlices.js` — why: the old `components/ShareChart.vue` and `reports/shareChart.js` live until T28 — by: orchestrator
- 2026-12-03 task T-22: checks run in an isolated compose project (`COMPOSE_PROJECT_NAME=exchange-t22`, other ports), ui scope with that project's DBs stopped — why: the shared stack belongs to another worktree; the 3.7 GB host OOMs in build-storybook — by: orchestrator
- 2026-12-03 S6: the person asked for the redesign only, done in one go without the T25 design-note review; Financial overview, Profit by and ARPC keep their configs (requests, columns, URL) and render through one kit screen `reports/ReportScreen.vue` — by: person / orchestrator
- 2026-12-03 S6: the SPA loads `tokens.css`, `base.css` and the bundled Archivo in `main.js` (before, only Storybook did, so the routed redesign screens had no tokens) and no longer loads Bootstrap or the old Sass — by: orchestrator
- 2026-12-03 S6: the old dark workshop header is replaced by a token-styled "Demo · View as" strip; every screen draws the kit `AppHeader`, whose exchange nav gains "Financial overview" — by: orchestrator
- 2026-12-03 S6: new tokens `--color-gain` (positive %, ARPC at or above the general one), `--color-highlight-row` (new-company rows) and `--color-series-1…10` (line and pie slices; lines 11–19 dashed, the 20th and "Other" muted) — by: orchestrator
- 2026-12-03 S6: exports of the three reports offer Excel and CSV as two buttons (was one split button); the request is the screen's, unchanged — by: orchestrator
- 2026-12-03 S6: e2e (L3 T20–T23a, T29 e2e part, T31) not run in this pass, by the person's instruction — by: person
- 2026-12-03 (person): no end-to-end suite at all. `ui/tests/e2e/`, the `ui-tests e2e` mode, `make e2e` and the e2e step of `verify.sh --full` are removed; the plan's L3 lane is replaced by one UI check step (skill `ui-check`: the main session walks the running app through the Playwright MCP from `.mcp.json` and writes `docs/plans/<plan>.ui-check.md`). Specs' `observable: e2e` now read `observable: UI check` — why: the e2e lane cost a whole lane of tasks and never ran green, while a walk through the app is what the person actually needed — by: person
- 2026-12-03 S6 (person, checking the app): By buyer / By seller / By region change the exchange screens in place (not a jump to Financial overview): `side` filter of by-company for buyer/seller, the Financial overview region report for regions; the top block follows the side — by: person / orchestrator
- 2026-12-03 S6: a filter change keeps the last data on screen (dimmed, `status.refreshing` in `useScreen`) and keeps the table heading in place — why: the loading skeleton collapsed the page and threw the reader to the top — by: orchestrator
- 2026-12-03 S6: the persona switch sends the new persona to its home screen and renders no screen until then (`access.switching`) — why: the previous screen ran requests as the new persona (422) or crashed — by: orchestrator
- 2026-12-03 S6 (person): Financial overview, Profit by, ARPC default to the last three full months and run on open; request snapshots for URLs without dates updated, all others unchanged — by: person
- 2026-12-03 S6 (person): kit `SelectField` replaces every native select; info tooltips on every control; filter row sticky; By period legend above the table; General ARPC as months × priorities; report tables print two decimals — by: person / orchestrator
- 2026-12-03 S6: numbers checked in the app against `/api/v1` (237 checks: Totals in all four report types, By period, Financial overview, General ARPC, cabinets; bought − sold = gross, gross − deduction = net, rows add up to Total) — by: orchestrator

## Previous run (report-ui-storybook, shipped)
- 2026-12-03 plan report-ui-storybook: big mode, lanes L0→L4 strictly in order, no worktrees — why: compose has a fixed project name, so a worktree's docker compose would take over the shared stack — by: orchestrator
- 2026-12-03 plan report-ui-storybook: plan approved together with the request to start — why: the person asked to "write the plan and start implementing" — by: person
- 2026-12-03 plan report-ui-storybook: browser checks and the OpenAPI contract test run in a test-only `ui-tests` compose service (Playwright image) — why: alpine cannot run Chromium, and LayoutTest forbids extra mounts on the frontend service — by: orchestrator
- 2026-12-03 plan report-ui-storybook: import boundary (spec AC-8) checked by a Vitest test scanning imports, not ESLint — why: the frontend has no ESLint setup; one test covers .js and .vue — by: orchestrator

- 2026-12-03 L1 (implementer): ui-tests mounts ./docs/specs read-only too; traceability runs there (`ui-tests trace`) and skips in plain `npm test` — why: the frontend container cannot see the spec — by: orchestrator (accepted)
- 2026-12-03 L1 (implementer): frontend/ read-only in ui-tests except tests/ui/; vitest there uses a config copy in the node_modules volume — why: Vite writes a temp file next to the config — by: orchestrator (accepted)
- 2026-12-03 L1 (implementer): playwright-core pinned to 1.49.1 through npm overrides, image playwright:v1.49.1-jammy — why: jest-playwright-preset pulled 1.65, browsers must match the image — by: orchestrator (accepted)
- 2026-12-03 L1 (implementer): smoke story tagged `screen` so the screenshot step has a real baseline until L4 — why: an empty screenshot run must not count as passed — by: orchestrator (accepted; L4 drops it)
- 2026-12-03 run: pre-R1 untracked leftovers at the repo root (.vite, bootstrap, public, storage, vendor) added to .git/info/exclude, not deleted — why: they made check-owned-paths fail; deleting 170 MB of someone's local files is not this run's call — by: orchestrator

- 2026-12-03 L2 (implementer): Both cabinet computes sold − bought in the store, since no API persona may return a company's own `netBoughtSold` — why: A2 needs the number; R4 must add it to the both-sided actor's allowed metrics, then the store reads it — by: orchestrator (accepted as a mock-phase exception; follow-up in backlog)
- 2026-12-03 L2 (implementer): company panel folds counterparts after the 5th into "Other (n)" and computes share from the response; margin Δ in points — why: the response has the volumes; presentation only — by: orchestrator (accepted)
- 2026-12-03 L2 (implementer): where the canvas contradicts its own monthly series (margin ▼0.3 pp; Apex impressions/CPM Δ), fixtures follow the months (▲0.2 pp, ▲6.3 %, ▼0.2 %) — why: invariants must hold; screenshots will differ from the canvas on these three figures — by: orchestrator (accepted; flag in the PR for design review)
- 2026-12-03 L2 (implementer): company ids — buyers `dsp_companies.id`, seller-only 100 + `ssp_companies.id`; actors Apex 1, StreamNest 4, BrightBid 2 — why: no company table until R7 — by: orchestrator (accepted; R7 replaces them)
- 2026-12-03 L2 (implementer): Both actor runs each call `{as: buyer|seller}`; a forbidden story sets `parameters.persona` (no story-level globals in SB 7.6) — by: orchestrator (accepted)
- 2026-12-03 run: verify.sh `echo "$out" | grep -q` replaced by here-strings — why: grep -q exits early, echo gets SIGPIPE, pipefail turned a pass into "no passed tests" — by: orchestrator

- 2026-12-03 L3a (implementer): vitest.config.mjs loads the Vue 2 plugin; component tests opt into jsdom per file — why: mount .vue in tests (file is L1's; accepted as a seam) — by: orchestrator (accepted)
- 2026-12-03 L3a (implementer): Smoke baselines regenerated (only the ground colour from base.css changed) — by: orchestrator (accepted)
- 2026-12-03 L3a (implementer): `AppButton` instead of `Button`; extra size token `hero-both` from the Both canvas; kit.test.js compiles every kit SFC — by: orchestrator (accepted)
- 2026-12-03 L3a (implementer): focus ring colour, hero Δ in ink both directions, "Lost" pill style, no-data copy without "Data starts in …" while `dataStartsLabel` is empty — why: canvas silent or data missing — by: orchestrator (accepted; design review in the PR)

- 2026-12-03 L3a (implementer): compact money always in K with grouping ($1,312.9K), as the canvas; first-period sentence from the Seller canvas, not the shorter §6 copy; forbidden link target is a prop of the screen — by: orchestrator (accepted; design review in the PR)

- 2026-12-03 L0 contract: `CompanyRow.net` is present for one-sided companies (missing side = 0), as the canvas and the fixtures already do; only the comment said null — by: orchestrator
- 2026-12-03 L3b (implementer): chart months are HTML flex buttons, not SVG rects — why: real controls for AC-35; "SVG" in the plan meant "no network chart library" — by: orchestrator (accepted)
- 2026-12-03 L3b (implementer): canvas deviations for AA — missing side in secondary ink (canvas #8A90A2 fails AA), visible grey-zero legend swatch, shading via color-mix() on tokens — by: orchestrator (accepted; design review in the PR)

- 2026-12-03 L4 (implementer): KPI tiles stack on a phone (Both at 390 px overflowed); a new seller's tiles show no "New" pill, as canvas Seller — by: orchestrator (accepted)
- 2026-12-03 L4 (implementer): interaction stories (select, expand, readout, metric switch) are not screenshotted; screen baselines are the default and state stories (34 × 3 widths) — why: interaction end states are asserted in play functions — by: orchestrator (accepted)
- 2026-12-03 run: the first L4 agent stopped on the account usage limit mid-T27; a fresh agent reviewed and finished its uncommitted work — by: orchestrator

- 2026-12-03 review R1 fixes (implementer): "Clear filters" resets loss-making to hidden; Loss stories open with `args.query: {showLossMaking: true}`; panel reloads on period change only; stale endpoint answers dropped by a reload generation; `layout` stories checked after their play — by: orchestrator (accepted)
- 2026-12-03 run: with loss-making hidden, the Total row keeps Σ from all deals (unfiltered totals) while the table lists 21 companies — why: footnote says Total is computed once from all deals; whether Total follows the filter is a product question (RPT-04) — by: orchestrator (open for the person)

- 2026-12-03 run: main gained the R1–R8 migration (d967f05) during the run; merged into the branch (307fd9c), conflicts only in AGENTS.md ×2, frontend/INSIGHTS.md, vitest.config.mjs; plan base moved to d967f05 so owned paths measure only this branch — by: orchestrator
- 2026-12-03 run: after the merge the SPA's components live in src/components, so the kit tests (no raw colour, compile + script setup) now cover only the kit folders and the redesigned screens; the SPA's own components keep their colours — why: this PR builds the kit in Storybook, it does not restyle the app — by: orchestrator
- 2026-12-03 run: two data layers now sit side by side in frontend/src (the SPA's api/client.js + access/store.js from R6, and the redesign's api/reportClient.js + access/actor.js); unify them in phase B when the screens are connected — by: orchestrator (follow-up)

## Previous run (pie-chart-other-slice, shipped)
- 2026-12-02 SPEC-2026-12-02-pie-chart-other-slice: "Other" is hidden when there are 20 rows or fewer — why: slices still add up to the total, a 0 slice is noise — by: person
- 2026-12-02 SPEC-2026-12-02-pie-chart-other-slice: add Vitest as the first frontend test runner — why: the implementer writes tests with the code; there was no runner — by: person
- 2026-12-02 plan pie-chart-other-slice: small mode, but the lane goes to an implementer — why: trial run of the lane workflow — by: orchestrator
- 2026-12-02 plan pie-chart-other-slice: spec and plan approved together, one gate instead of two — why: trial run, fewer interruptions — by: orchestrator
- 2026-12-02 L1 (implementer): vitest pinned to 2.1.9 exact, test environment node, dot reporter, no passWithNoTests — why: matches exact pins, Vite 5 support, an empty run must fail — by: orchestrator (accepted)
- 2026-12-02 L1 (implementer): ties at the top-20 limit broken by name (localeCompare) — why: identical chart for any input order — by: orchestrator (accepted)
- 2026-12-02 L1 (implementer): missing or non-numeric measure counts as 0 — why: a bad value must not make the sum NaN — by: orchestrator (accepted)
- 2026-12-02 run: check-owned-paths now measures from the plan's base: commit, base moved to 10fbccf — why: comparing with main flagged the whole branch — by: orchestrator

## Current run (traffic-charts-v2)
- 2026-12-03 plan traffic-charts-v2: plan approved; run in its own worktree `worktrees/traffic-charts-v2` on `feat/traffic-charts-v2` with its own compose project `exchange-traffic-v2` (app :23080) — why: keep the main stack on :8080 free — by: person
- 2026-12-03 L0 T1: `Traffic.side` is the funnel's side: `exchange` only for the whole exchange or a manager; with `companyId`+`side` it is that company's side (a seller company gets 4 steps, no `wins`) — by: orchestrator (L0)
- 2026-12-03 L0 T1: `other` is a required, nullable top-level `{count, value, previous}`, null at ≤ 8 countries; devices have no Other; `partial` = `{from, to, days}` or null; `previousPeriod` = `{from, to, hasData}` — by: orchestrator (L0)
- 2026-12-03 L0 T1: added `concentration.top5BuyersMonth` (the label of "the last full month"); margin and top-5 shares are percent numbers — by: orchestrator (L0)
- 2026-12-03 L0 T1: counts and money are JSON numbers; the heatmap holds sums, the client divides by `daysPerWeekday` (Monday first) — by: orchestrator (L0)
- 2026-12-03 L0 T1: only a both-sided company sends `side`; the exchange sends `companyId` and `side` together (stated in OpenAPI text, enforced by the mock with 422) — why: YAML cannot express the pairing — by: orchestrator (L0)
- 2026-12-03 L0 T1: `/reports/traffic` answers 200/401/422 only, no 403; `traffic` is not in the `ReportName` enum — by: orchestrator (L0)
- 2026-12-03 L0 T3: fixture requests are written in `ui/src/mocks/traffic.mjs`; L3 stores must build the same requests or the mock returns 404 — by: orchestrator (L0)
- 2026-12-03 L0 T3: previous period = previous whole months (Jun 1–Aug 31 for Sep–Nov); only partial months are cut to the same days — why: same as existing fixtures — by: orchestrator (L0)
- 2026-12-03 L0 T3: `traffic-partial.2` (Dec 1–2) added next to `.1` (Dec 1–3) — why: the stories' clock is 2026-12-02 — by: orchestrator (L0)
- 2026-12-03 L0 T3: where the canvas contradicts the repo's series, fixtures follow the series: Apex net profit $52.9K (not $62.8K), 8 buyer countries + Other (3), monthly margin from `exchange-months` (28.58 % Nov) — why: AC-21 reconciliation; listed in `ui/src/mocks/README.md` — by: orchestrator (L0)
- 2026-12-03 L0 T3: `traffic-loss-hour` = NorthPeak News as seller, Sep–Nov, Sun 05:00 −$1,560; `traffic-empty` = Kiwi Local (114) as seller; `traffic-many-countries` = Jun–Nov, Other of 23 — by: orchestrator (L0)
- 2026-12-03 L0 T3: `reference-device-types` fixture is `{report: 'reference/device-types', request: {}, response: [{code, name}]}`; mock `empty`/`no-data` scenarios zero every count and keep the concentration card — by: orchestrator (L0)
- 2026-12-03 L1 T4–T6: new randomness only in `sliceRow()` and a per-seller country map from a `Randomizer` keyed by the seller id (no `mt_rand`), so the golden seed does not move (`make golden` green without update) — by: orchestrator (L1)
- 2026-12-03 L1 T6: slice money, requests, bids, impressions and clicks now add up exactly to the day row (hour shares, last slice takes the remainder, money to 4 decimals); `wins` is per slice (impressions ÷ U(0.90, 0.98), impressions ≤ wins ≤ bids) and is the one count that does not sum to the day row's `wins = impressions` — by: orchestrator (L1)
- 2026-12-03 L1: demo data (slices > 1) changes shape; the `requests` multiplier is no longer redrawn per slice — why: slices must add up; affects `workshop:setup` data only, not goldens — by: orchestrator (L1)
- 2026-12-03 L1 T5: 2–5 countries per seller account (home + a pick from a 15-code `COUNTRY_POOL`), fixed weights 0.55/0.20/0.15/0.07/0.03 with home first — by: orchestrator (L1)
- 2026-12-03 L1 T6: device weights by traffic type — display: Phone .45, Desktop .30, Mobile/tablet .20, CTV .05; video: CTV .55, Phone .20, Desktop .15, Mobile/tablet .10; codes 1–4 only — by: orchestrator (L1)
- 2026-12-03 L2 T9: traffic always reads raw `platform_statistics` (table pinned via `ReportDefinition::$table` → `TableRequest::$pinned`; `TableSelector` returns the pin or 422, never reroutes) — why: only raw has hour with wins/country/deviceType; consequence: traffic impressions exclude unpaid inventory that monthly tables count; net profit reconciles exactly — by: orchestrator (L2)
- 2026-12-03 L2 T9: `TrafficStatistics` is internal (not in `ReportCatalog`), still goes through `AccessPolicy::authorize`/`strip`; `/reports/traffic-statistics` is 404 — by: orchestrator (L2)
- 2026-12-03 L2 T10: manager filter = row-level OR (seller account's manager is M or buyer account's manager is M), new `accountManagerId` repository case; funnel `side` stays `exchange` for a manager — by: orchestrator (L2)
- 2026-12-03 L2 T10: company filter uses `=` on `sspCompanyId`/`dspCompanyId`, not `IN` — why: `optimizeDto` turns `IN` into an endpoint list and drops an empty one, unscoping the query — by: orchestrator (L2)
- 2026-12-03 L2 T10: a both-sided actor's other side is a twin `Actor::buyer`/`Actor::seller` from `CompanyRepository`; money metric follows the viewed side; default side seller — by: orchestrator (L2)
- 2026-12-03 L2 T11: one-sided buyer/seller sending `side` (even its own) is 422; `companyId`/`managerId` from buyer/seller always 422; exchange unknown company or missing side 422; errors keyed by field — by: orchestrator (L2)
- 2026-12-03 L2 T10: `partial` when `from ≤ today ≤ to` (UTC), `to` cut to today for every query, `period` echoes the request; `RunTraffic` takes `?Closure $today` — why: Application cannot use Carbon — by: orchestrator (L2)
- 2026-12-03 L2 T8: country/device lists drop codes with value exactly 0 in the current period; negatives rank last; ties by code; devices not folded — by: orchestrator (L2)
- 2026-12-03 L2 T10: `total` is its own query; money rounded per group to cents, so Σ groups may differ from total by cents; counts ints — by: orchestrator (L2)
- 2026-12-03 L2 T10: concentration from the by-company engine path (equals by-company per month); empty month → margin 0.0, shares 0.0; unlinked accounts count in totals and shares but not in `top5Buyers` names; shares to 2 decimals; "last full month" = month of `to`, or the one before while it is still running — by: orchestrator (L2)
- 2026-12-03 L2 T11: `TrafficHttpRequest` allows only `period`, `measure`, `companyId`, `side`, `managerId`; `Y-m-d`, `to ≥ from`, no maximum span — by: orchestrator (L2)
- 2026-12-03 L2 T12: `device-types` = list of `{code: int, name}` for every persona, built from `Traffic::deviceNames()`; port method `deviceTypes()` — by: orchestrator (L2)
- 2026-12-03 L2 T14: golden traffic cases: Sep–Nov 2026, clock 2026-12-01 (not partial); buyer = Falcon Programmatic with `side: buyer` (both-sided on the seed), seller = BlueOrbit Media, exchange-company = BrightBid (id 2) seller side — by: orchestrator (L2)
- 2026-12-03 L2 → L3: a both-sided company's request without `side` gets the seller side, whatever persona header it came with; the UI must send `side` explicitly in every both-sided view — by: orchestrator
- 2026-12-03 L3 T21: nav item "Traffic" on every exchange screen (AC-2), so ~22 existing exchange screenshot baselines shift ~83 px; T25 re-makes them and the reviewer checks the PNGs — by: orchestrator (L3)
- 2026-12-03 L3 T21: Traffic-only period option "December so far" (`this-month`, 1st → today) — why: no existing option yields the partial-month case of AC-24 — by: orchestrator (L3)
- 2026-12-03 L3 T21: "Company and side" list comes from by-company rows (company ids the API expects), not `ssp-companies`/`dsp-companies` (account ids); both-sided company listed twice, buyer side first; a URL company not in the list shows as "Company N · as a <side>" — by: orchestrator (L3)
- 2026-12-03 L3 T21: the exchange Traffic screen shows forbidden for buyer/seller/both without calling the API — why: `/reports/traffic` is open to every persona and would return the actor's own data — by: orchestrator (L3)
- 2026-12-03 L3 T21: margin and concentration stay visible with a company/manager filter and in the empty state, lead says "Whole exchange, whatever company or account manager is picked above" — by: orchestrator (L3)
- 2026-12-03 L3: only a funnel drop > 1 pp is red (with ▼); share changes stay neutral; heatmap shades 8–95 % of the side colour, loss cells in the loss colour by depth; first funnel step shows no change or "New" — by: orchestrator (L3)
- 2026-12-03 L3: copy/rounding — funnel sentence per side (exchange: biggest move; buyer: win + render rate; seller: fill rate); counts 7.12B / 547M / 246K; a change under 0.1 pp shows two decimals — by: orchestrator (L3)
- 2026-12-03 L3: heatmap is `role="grid"` with roving tabindex (arrows, Home, End) — why: `role="img"` around focusable cells fails axe nested-interactive — by: orchestrator (L3)
- 2026-12-03 L3: `TrendChart` extended with optional props only (`tip`, `aria`, `shaded`, `percent`, `bounds`, `fit`, `tones`) — by: orchestrator (L3)
- 2026-12-03 L3 → T21a: traffic reference labels must use the existing `useReferenceStore`/`getReference` (`GET /reference/{name}`); L3 part 1 used `client.run('reference/…')`, which the HTTP transport POSTs to `/reports/…`, so the real app would show only codes; T21a added for the next L3 agent with `ui/src/mocks/**` added to its owned paths — by: orchestrator
- 2026-12-03 L3 T21a: reference lists load via `useReferenceStore.load(names, source)`; `useReferenceSource()` = `getReference` in the app or `transport.reference(name)` when the transport has it (mock only); HTTP transport and `src/api` untouched — by: orchestrator (L3)
- 2026-12-03 L3 T21a: mock countries live in `ui/src/mocks/countries.js` (10 ISO-3 codes), not a fixture — why: `fixtures.contract.test.js` requires integer codes for `reference/*` fixtures — by: orchestrator (L3)
- 2026-12-03 L3 T21a: an empty or failed reference list is not cached (`forgetEmpty`), so the next load retries; `reference.load` now awaits before merging (fixes a pre-existing race that dropped all but the last of parallel lists) — by: orchestrator (L3)
- 2026-12-03 L3 T22: `CompanyPanel` shows one "Traffic as a buyer/seller" link per side the company has, with the Totals period (omitted when default); plain click emits `navigate` — by: orchestrator (L3)
- 2026-12-03 L3 T23: "Your traffic" is a `traffic` slot of `CabinetPage` after the month table, uses the cabinet's period, with its own loading/error/empty states; cabinets take an optional `trafficQuery` prop filled by the router — by: orchestrator (L3)
- 2026-12-03 L3 T24: for a both-sided company the measure label follows the side ("Your spend" buyer, "Your revenue" seller); a buyer or seller writes only `measure` to the URL — by: orchestrator (L3)
- 2026-12-03 L3 T25: 96 baselines re-made (32 stories × 3 widths): 3 cabinets longer, 22 exchange screens shifted by the "Traffic" nav, 7 Traffic screens now with country names — by: orchestrator (L3)
- 2026-12-03 review R1 Should #3: fixed in the UI wording only (always "5 largest" when the share is below 100, name the companies with an id, add "and N account(s) without a company"), no contract change — why: `top5Buyers.companyId` is a required integer in the contract; company-less accounts have no id — by: orchestrator
- 2026-12-03 review R1: Consider #4–#8 are not fixed this run; they go into the PR as a list — by: orchestrator (run-plan rule)
- 2026-12-03 review R1-3: with no named buyer and a share below 100 the sentence reads "(5 accounts without a company)"; the "below 100" check uses the named month's share; the `FewBuyers` story is renamed to "Fewer than 5 named: the rest are accounts without a company · AC-22" — by: orchestrator (L3)
- 2026-12-03 review R1-2: the both-sided/two-managers test sets its own managers inside the test; `SeedsTraffic` unchanged so other tests' numbers stay — by: orchestrator (L2)
