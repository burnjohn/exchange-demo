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

## docs/plans/2026-12-03-traffic-charts-v2.md
### L0 contract
- [x] T1 OpenAPI: POST /reports/traffic, /reference/device-types, api-contract.md — AC-18, AC-26, AC-27 — check: docker compose exec -T backend php artisan test --compact --filter=ReportRequestValidation — VERIFY OK scope=backend full=0
- [x] T2 contract.js: report name, per-persona request fields, device-types — AC-23, AC-26 — check: docker compose exec -T ui npx vitest run tests/contract/names.contract.test.js — vitest 830 passed, ui-tests contract 106 passed
- [x] T3 traffic fixtures + catalog + invariants — AC-8, AC-16, AC-17, AC-24, AC-27 — check: docker compose exec -T ui npx vitest run tests/fixtures/traffic.test.js && docker compose run --rm ui-tests contract — 85 fixtures vs openapi OK; stories 133 passed with --maxWorkers=1, screens 176 passed, trace OK (verify.sh --scope ui itself fails only on story timeouts under machine load ~40; see report)
- Hand-off 2026-12-03: L0 lane done (T1–T3). Contract notes for L1–L3: `response.side` is the funnel's side (`exchange` only for the whole exchange or a manager; the company's side when the exchange sends companyId+side); heatmap `values` are SUMS and `daysPerWeekday` is Monday-first; `other` is a top-level nullable `{count,value,previous}`; `concentration` has `months`, `top5BuyersMonth`, `top5Buyers`; a one-sided buyer/seller sends no `side`; traffic requests are written in `ui/src/mocks/traffic.mjs` (stores must build the same); `traffic-partial.1` is Dec 1–3, `.2` Dec 1–2 (stories' clock is 2026-12-02); `reference-device-types` is `{report:'reference/device-types'}`.
### L1 database
- [x] T4 demo slices: impressions ≤ wins ≤ bids — AC-29 — check: docker compose exec -T backend php artisan test --compact --filter=SeedCasesTest — VERIFY OK scope=db
- [x] T5 demo slices: 2–5 countries per seller, more than 8 overall — AC-29 — check: --filter=SeedCasesTest — VERIFY OK scope=db
- [x] T6 demo device mix, every heatmap cell, slices add up; goldens untouched — AC-29, AC-30 — check: --filter=SeedCasesTest; make golden; scripts/verify.sh --scope db — VERIFY OK scope=db
### L2 backend
- [x] T7 wins metric in the registry, compiled per table — AC-28 — check: --filter='MetricParity|MetricRegistry' — VERIFY OK scope=backend
- [x] T8 Domain Traffic: steps per side, weekday counts, top 8 + Other, top-5, device names — AC-8, AC-13, AC-16, AC-18, AC-22 — check: --filter=TrafficTest — VERIFY OK scope=backend
- [x] T9 traffic statistics: allow-listed weekday/hour/country/deviceType, table pinned — AC-13, AC-17 — check: --filter=TrafficStatisticsTest — VERIFY OK scope=backend
- [x] T10 RunTraffic: actor scope, previous period, partial, concentration — AC-4, AC-10, AC-20, AC-21, AC-24 — check: --filter='Traffic(Test|Reconciliation)' — VERIFY OK scope=backend
- [x] T11 TrafficHttpRequest + controller + route; 422; forbidden-key scan — AC-26, AC-27 — check: --filter=TrafficAccessTest — VERIFY OK scope=backend
- [x] T12 reference list device-types — AC-18 — check: --filter=ReferenceScopeTest — VERIFY OK scope=backend
- [x] T13 OpenAPI response cases for traffic — AC-26, AC-27 — check: --filter=OpenApiResponseTest — VERIFY OK scope=backend
- [x] T14 four new golden snapshots, none existing changed — AC-30 — check: make golden-update; git status shows only traffic-*.json; make golden — VERIFY OK scope=backend
- [x] T15 backend docs; verify backend — check: scripts/verify.sh --scope backend — VERIFY OK scope=backend
- Hand-off 2026-12-03: done T7, T8, T9, T10, T11 (VERIFY OK scope=backend, 308 tests); next T12 (reference list `device-types`: `Traffic::deviceNames()` in Domain/Reporting is the list, add the `ReferenceData` port method, repository, `GetReference`), then T13-T15; state: nothing half-done; blocked: no; watch out: (1) `POST /reports/traffic` is `TrafficController` -> `RunTraffic` (Application/Reporting) -> `StatisticsStore` with `Reports\TrafficStatistics` (internal definition, pinned to the raw table via `ReportDefinition::$table` -> `TableRequest::$pinned`; not in `ReportCatalog`). (2) Test fixture for T13/T14: `tests/Feature/Reporting/Concerns/SeedsTraffic.php` (hand-worked numbers in its docblock; BrightBid is the both-sided company). (3) `RunTraffic` takes a `?Closure $today` (tests pass a fixed day; HTTP uses the real UTC day), so contract/golden cases must use past periods (Sep-Nov 2026) to avoid `partial`. (4) Pint turns `test_AC_8_x` into `test_a_c_8_x`: name tests `test_ac_8_...`. (5) `make golden` was NOT run by this agent: T7-T9 touched the engine (`wins` in `PlatformStatisticRepository::getMetrics`, `weekday` mapped column, `accountManagerId` filter, pinned table); run `make golden` first and expect no diff before `golden-update` in T14.
- [x] R1-2 (review round 1, Should #2) test: both-sided company with a different manager on each side (e.g. Bright Supply → A, Bright Demand → B); under A only the rows where its seller account is A's (or the counterparty's account is A's) count — AC-4 — check: --filter='Traffic(Test|Reconciliation)' — VERIFY OK scope=backend
### L3 frontend
- [x] T16 reports/traffic.js helpers — AC-9, AC-10, AC-11, AC-14, AC-17, AC-19 — check: docker compose exec -T ui npx vitest run src/reports/traffic.test.js
- [x] T17 kit FunnelChart + stories — AC-8, AC-9, AC-10, AC-25 — check: vitest src/components/FunnelChart; make storybook-build
- [x] T18 kit HourHeatmap + stories — AC-12, AC-13, AC-14, AC-15, AC-25 — check: vitest src/components/HourHeatmap; make storybook-build
- [x] T19 kit RankedBars + concentration card — AC-16, AC-17, AC-20, AC-22, AC-25 — check: vitest src/components/RankedBars; make storybook-build
- [x] T20 useTraffic store + URL state — AC-23, AC-24 — check: vitest src/stores/useTraffic.test.js tests/urlState.test.js tests/reportRequests.snapshot.test.js
- [x] T21 exchange screen Traffic, route, nav, filters, states — AC-1, AC-2, AC-3, AC-24 — check: vitest tests/router.test.js
- [x] T21a reference labels through the existing `useReferenceStore` / `getReference` (`GET /reference/{name}`), not `client.run('reference/…')`; stories/mocks give device and country labels for every actor (owned paths extended for this task: `ui/src/mocks/**`) — AC-18, AC-19 — check: vitest src/stores/useTraffic.test.js; ui-tests stories; in the real app device names, not "Other device (n)" — VERIFY OK scope=ui full=0
- [x] T22 CompanyPanel link to Traffic — AC-5 — check: vitest src/components/CompanyPanel — VERIFY OK scope=ui full=0
- [x] T23 "Your traffic" in SideCabinet — AC-6 — check: vitest tests/access.test.js — VERIFY OK scope=ui full=0
- [x] T24 BothCabinet side switch — AC-7, AC-23 — check: vitest tests/access.test.js; story runner — VERIFY OK scope=ui full=0
- [x] T25 UI docs, traceability, screenshot baselines — check: scripts/verify.sh --scope ui — VERIFY OK scope=ui full=0
- [x] R1-1 (review round 1, Should #1) "Company and side" leaves out by-company rows whose `companyId` is not an integer (the API cannot scope to them) — AC-3 — check: vitest src/stores/useTraffic.test.js — VERIFY OK scope=ui full=0
- [x] R1-3 (review round 1, Should #3) top-5 sentence: when `top5BuyerShare` < 100 always say "the 5 largest buyers", name the ones in `top5Buyers`, and when fewer than 5 are named add "and N account(s) without a company"; no contract change — AC-22 — check: vitest src/reports/traffic.test.js — VERIFY OK scope=ui full=0
- Hand-off 2026-12-03: done T16-T21 (narrow checks green: npm test 967 passed, storybook build, ui-tests stories 171/171; NOT a full VERIFY OK: `ui-tests screens` fails until T25 re-makes baselines); next T22; state: new ui/src/reports/traffic.js, stores/traffic.js + useTraffic.js (exchange screen only; cabinet composable not written: reuse `loadTraffic(client,{actor,today,filters:{period,measure,company:'',managerId:null},side})`, a both-sided actor needs `side`), reports/cabinet/urlState.js, reports/exchange/Traffic.vue, kit ChartCard/ChartTable/FunnelChart/HourHeatmap/RankedBars/ConcentrationCard, TrendChart got optional props; `trafficLink({companyId,side,period})` in exchange/urlState.js is ready for T22; blocked: no; watch out: (1) the nav item "Traffic" changes the header of every exchange screen, so ~22 existing exchange screen baselines differ by ~83 px and T25 must re-make them (the brief said only Traffic and cabinets); the new Traffic baselines were already written by a screens run; (2) added period option "December so far" (key this-month) for Traffic only; (3) reference lists go through client.run('reference/<name>') as the mock does, but httpTransport (src/api, not ours) POSTs to /reports/...: labels fall back to "Other device (n)" / the code in the real app until it routes reference/* to GET; the mock has no countries fixture and the device fixture is exchange-actor only (cabinet stories will show "Other device"); (4) the company list comes from by-company rows (the Company ids the API expects), not ssp-/dsp-companies

## docs/plans/2026-12-02-pie-chart-other-slice.md
### L1 frontend
- [x] T1 Vitest + npm test — AC-6 — check: docker compose exec -T node npm test — VERIFY OK scope=frontend full=0
- [x] T2 shareChart helper + tests — AC-1..AC-4 — check: docker compose exec -T node npx vitest run resources/js/lib/finance — VERIFY OK scope=frontend full=0
- [x] T3 both views use the helper — AC-5 — check: scripts/verify.sh --scope ui — VERIFY OK scope=frontend full=0
- [x] T4 verify.sh runs frontend tests; AGENTS.md commands — AC-6 — check: scripts/verify.sh --scope ui — VERIFY OK scope=frontend full=0

## Follow-ups
- [ ] Redesign: a UI check of the redesigned app (skill `ui-check`, replaces the dropped e2e lane L3)
- [ ] By region: Export still downloads the company table (exportOf in src/stores/exports.js has no region request); rows have no Δ or 12-month line (the region report has no comparison)
- [ ] Review #12: `verify.sh:123` counts layout checks as screenshots ("132" = 108 screenshots + 24 layout checks)
- [x] Product (RPT-04), decided 2026-12-03: Total stays Σ over all deals (spec AC-11): should the Total row follow the loss-making filter? Today: "Total, 21 companies" with Σ from all deals. If yes: a filtered totals fixture (catalog, L0)
- [ ] (plan T16) By period ignores showLossMaking and managerId (`byPeriodCompaniesRequest`, `byPeriodTotalsRequest` send no filters); the checkbox reloads but changes nothing
- [ ] Kit: cabinet month table says "New" for the first month where the canvas says "First month"; forbidden state header and page widths do not line up (x 124 vs 48 at 1440); MirroredBarChart has no "Show as table" (canvas Both has none either)
- [ ] (plan T3, T16) View models: `MonthPoint.net` (panel month table Net column) and `EndpointRow.sparkline` are missing; add with R4 report definitions
- [ ] (plan T10, T16) R4: allow `netBoughtSold` for a both-sided actor (A2), then drop the sold − bought subtraction in `src/stores` (Both cabinet)
- [ ] Redesign spec / canvas: margin Δ and Apex impressions/CPM Δ on the canvas contradict its own monthly numbers; fixtures follow the months
- [ ] (plan T3) L0 gaps: `dataStartsLabel` has no source report; panel `accounts` text waits for R7 company links
- [ ] `.claude/skills/vue2-best-practices/SKILL.md:206` still describes the pie "other" bug fixed in 98a94cb; update the row at the next skill cleanup (a person edits skills)
- [x] (plan L4) `lineChartData` sorted `tableItems` in place: `trendRows` copies, and the kit DataTable sorts a copy
