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

## docs/plans/2026-12-03-what-changed-year-ago.md
### L0 contract
- [ ] T1 OpenAPI `compare: previous|year`, `compare` echo, `coveredFrom`; api-contract.md; contract.js — AC-2, AC-6, AC-7, AC-8 — check: docker compose exec -T ui npx vitest run tests/contract
- [ ] T2 Fixtures `changes-year`, `changes-year-no-data`, `compare` in `changes-*`; catalog — AC-5, AC-6, AC-7 — check: docker compose exec -T ui npx vitest run tests/fixtures tests/contract && docker compose run --rm ui-tests contract
### L1 backend
- [ ] T3 Domain `YearAgoPeriod` + cut to covered days — AC-3, AC-4, AC-7 — check: docker compose exec -T backend php artisan test --compact --filter=YearAgoPeriodTest
- [ ] T4 Request `compare` previous|year, 403 for buyer/seller — AC-8, AC-12 — check: docker compose exec -T backend php artisan test --compact --filter='ReportRequestValidationTest|CompanyChangesAccessTest'
- [ ] T5 `RunCompanyChanges` year baseline, coverage, echo — AC-2, AC-3, AC-6, AC-7 — check: docker compose exec -T backend php artisan test --compact --filter=CompanyChanges
- [ ] T6 OpenApiResponseTest year case; golden `company-changes-year`; `company-changes` +1 line — AC-2, AC-7 — check: docker compose exec -T backend php artisan test --compact --testsuite=Golden && scripts/verify.sh --scope backend
### L2 frontend
- [ ] T7 View model: compare filter, option labels, baseline copy, notices — AC-1, AC-2, AC-5, AC-6, AC-7 — check: docker compose exec -T ui npx vitest run tests/whatChanged.test.js src/stores
- [ ] T8 URL state `compare=year`, fallback; links without compare — AC-8, AC-9, AC-10 — check: docker compose exec -T ui npx vitest run tests/urlState.test.js
- [ ] T9 Screen: "Compare with" SelectField, reload, URL — AC-1, AC-8 — check: docker compose exec -T ui npx vitest run tests/whatChanged.test.js
- [ ] T10 Header nav "What changed" (exchange only) — AC-11 — check: docker compose exec -T ui npx vitest run src/components/AppHeader tests/whatChanged.test.js
- [ ] T11 Mock transport + stories (· AC-1, AC-5, AC-6, AC-7, AC-9, AC-11) — check: make storybook-build && docker compose run --rm ui-tests stories && docker compose run --rm -e TRACE_STRICT=1 ui-tests trace
- [ ] T12 Screenshot baselines inside ui-tests — AC-5, AC-11 — check: scripts/verify.sh --scope ui

## docs/plans/2026-12-02-pie-chart-other-slice.md
### L1 frontend
- [x] T1 Vitest + npm test — AC-6 — check: docker compose exec -T node npm test — VERIFY OK scope=frontend full=0
- [x] T2 shareChart helper + tests — AC-1..AC-4 — check: docker compose exec -T node npx vitest run resources/js/lib/finance — VERIFY OK scope=frontend full=0
- [x] T3 both views use the helper — AC-5 — check: scripts/verify.sh --scope ui — VERIFY OK scope=frontend full=0
- [x] T4 verify.sh runs frontend tests; AGENTS.md commands — AC-6 — check: scripts/verify.sh --scope ui — VERIFY OK scope=frontend full=0

## Follow-ups
- [ ] Redesign, left out by the person on 2026-12-03: e2e on the seed (plan L3 T20–T23a, T29 e2e, T31) and the Storybook screenshot baselines (the exchange header gained "Financial overview"; rewrite them in `ui-tests screens --update`)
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
