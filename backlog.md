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

## docs/plans/2026-12-02-financial-report-redesign.md
### L0 contract
- [ ] T1 OpenAPI: `week` in dateGroup; `by-company` report documented — AC-31, AC-16 — check: docker compose exec -T backend php artisan test --compact --filter=ReportRequestValidationTest
- [ ] T1a OpenAPI `company-changes` (WC) — WC AC-1, AC-14 — check: --filter=ReportRequestValidationTest
- [ ] T2 OpenAPI `Me.company.sides` — AC-26, AC-37 — check: --filter=OpenApiResponseTest
- [ ] T3 contract.js: final names, week, filters, both-sided netBoughtSold, view-model gaps — AC-8, AC-14, AC-22, AC-25 — check: docker compose run --rm ui-tests contract
- [ ] T4 fixtures + generator (generate.mjs:220) follow T1–T3 — AC-38 — check: scripts/verify.sh --scope ui
### L1 backend
- [ ] T5 registry: netProfitDeduction, netBoughtSold — AC-5, AC-25 — check: --filter=MetricRegistryTest
- [ ] T6 ByCompany definition + rename + golden keys — AC-8, AC-16, AC-31 — check: --filter=ByCompany
- [ ] T7 totals, month/week/day, sparklines, comparison — AC-4, AC-6, AC-8, AC-16 — check: --filter=ByCompanyTime
- [ ] T8 filters (loss-making, manager, company, side); Total ignores loss-making — AC-5, AC-11, AC-39 — check: --filter=ByCompanyReconciliation
- [ ] T9 side split, endpoints, counterparts — AC-14, AC-27, AC-28, AC-30 — check: --filter=ByCompanyDrillDown
- [ ] T10 cabinets: actor scope, allow-lists, 422, both-sided netBoughtSold, /me sides — AC-20, AC-21, AC-25, AC-31 — check: --filter=ByCompanyCabinetAccess
- [ ] T11 by-company exports per persona — AC-33 — check: --filter=ExportMatchesScreen
- [ ] T12 contract tests of new responses; backend scope green — AC-31 — check: scripts/verify.sh --scope backend
- [ ] T12a company-changes use case + golden (WC) — WC AC-1–AC-7, AC-10, AC-11, AC-13 — check: --filter=CompanyChanges
- [ ] T12b company-changes access 403 + contract test (WC) — WC AC-14 — check: scripts/verify.sh --scope backend
### L2 frontend wiring
- [ ] T13 one data layer (httpTransport + actor from /me) — AC-38, AC-3 — check: docker compose exec -T ui npx vitest run tests src/api src/access
- [ ] T14 app shell, routes per persona, forbidden, old by-company page removed — AC-26, AC-32, AC-37 — check: npx vitest run tests/router.test.js
- [ ] T15 URL state for the screens — AC-13 — check: npx vitest run tests/urlState.test.js
- [ ] T16 By period filters, week, Both reads netBoughtSold, view-model gaps — AC-16, AC-22, AC-25, AC-39 — check: npx vitest run src/stores
- [ ] T17 exports from the screens — AC-33 — check: npx vitest run src/stores
- [ ] T18 Storybook on the same provider; stories + screenshots green — AC-34–AC-36, AC-38 — check: scripts/verify.sh --scope ui
- [ ] T18a share card on Totals (SC) — SC AC-1–AC-11 — check: npx vitest run src/reports/shareSlices.test.js src/components/ShareDonut
- [ ] T18b What changed screen + route (WC) — WC AC-8, AC-9, AC-11, AC-12 — check: npx vitest run src/stores src/reports/exchange
### L3 e2e on the seed
- [ ] T19 ui-tests e2e mode in verify.sh --full — AC-37 — check: docker compose run --rm ui-tests e2e
- [ ] T20 e2e exchange Totals — AC-4, AC-6, AC-8, AC-11, AC-13, AC-14, AC-27
- [ ] T21 e2e exchange By period — AC-16, AC-18, AC-39
- [ ] T22 e2e cabinets + access + exports — AC-20–AC-22, AC-25, AC-26, AC-31–AC-33
- [ ] T23 e2e keyboard + axe — AC-34, AC-35 — check: docker compose run --rm ui-tests e2e
- [ ] T23a e2e share card + What changed — SC AC-4, WC AC-8, AC-9, AC-14 — check: docker compose run --rm ui-tests e2e
### L4 S6 other reports on the kit
- [x] T24 request snapshots of the 3 configs, taken first — AC-41, AC-42 — tests/reportRequests.snapshot.test.js (2026-12-03)
- [x] T25 skipped by the person (2026-12-03): the reports keep their content, drawn with the kit; no design note
- [x] T26 kit DataTable, MultiSelect, RangeField, TrendChart, ShareChart + stories — AC-40 (2026-12-03)
- [x] T27 ReportScreen + useConfigReport; 3 reports moved — AC-40–AC-42, AC-3 (2026-12-03)
- [x] T28 old components, widgets, Sass, vendor picker and 13 packages deleted; kit tests over all components and screens — AC-44 (2026-12-03)
- [ ] T29 stories, baselines, e2e smoke, export goldens unchanged — AC-40, AC-43, AC-12
- [x] T30 docs: ui/AGENTS.md (2026-12-03)
- [ ] T31 whole-app check: every route × persona on the seed, exports, e2e all-routes — AC-37, AC-40 — check: docker compose run --rm ui-tests e2e
### Cleanup (Jarvis)
- [ ] T32 delete docs/handoff/2026-12-03-redesign-phase-b.md; remove this plan's section and its closed follow-ups from backlog.md — check: grep -c financial-report-redesign backlog.md = 0
- [ ] Final: reviewer gate, then scripts/ship.sh --plan docs/plans/2026-12-02-financial-report-redesign.md (the one verify --full)

## docs/plans/2026-12-02-pie-chart-other-slice.md
### L1 frontend
- [x] T1 Vitest + npm test — AC-6 — check: docker compose exec -T node npm test — VERIFY OK scope=frontend full=0
- [x] T2 shareChart helper + tests — AC-1..AC-4 — check: docker compose exec -T node npx vitest run resources/js/lib/finance — VERIFY OK scope=frontend full=0
- [x] T3 both views use the helper — AC-5 — check: scripts/verify.sh --scope ui — VERIFY OK scope=frontend full=0
- [x] T4 verify.sh runs frontend tests; AGENTS.md commands — AC-6 — check: scripts/verify.sh --scope ui — VERIFY OK scope=frontend full=0

## Follow-ups
- [ ] Redesign phase B (screens replace the old pages on real data): planned in docs/plans/2026-12-02-financial-report-redesign.md
- [ ] (plan T13) Phase B: one data layer — the redesign screens use api/reportClient.js + access/actor.js, the SPA uses api/client.js + access/store.js (R6); merge them when connecting the screens
- [ ] (plan T4) Review #10: `src/mocks/generate.mjs:220` must call `exchangeCompaniesRequest(range, { showLossMaking: true })`, or regenerating fixtures breaks every Totals story (404)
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
