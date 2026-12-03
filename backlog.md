# Backlog

The task queue of the current run and its memory across compaction and agent hand-offs. The main session
owns it; an implementer edits only its own lane section (ticks tasks, writes its hand-off). Any follow-up
found during the run goes here at once. Rules: [docs/process/workflow.md](docs/process/workflow.md).

Format:

```
## <plan path>
- Hand-off 2026-12-03: done T1, T2 (narrow checks green; verify.sh --scope ui FAILED at ui-tests stories: 'By period: Week ... guard' play-test and 'Kit/Primitives/MultiSelect Countries with a group' axe violation, unrelated to changes-*); lane done; watch out: `ui/src/mocks/generate.mjs` (not L0-owned) deletes all fixture JSONs and throws on catalog cases it does not write, so it must learn `changes-year` / `changes-year-no-data` before anyone reruns it (they are hand-written, via a one-off script)
### L1 backend
- [ ] T2 <title> — AC-2 — check: <narrow command>
- [x] T1 <title> — VERIFY OK scope=backend (2026-12-02)
- Hand-off 2026-12-02: done T1; next T2; state: …; blocked: no; watch out: …
```

## Open

## docs/plans/2026-12-02-pie-chart-other-slice.md
### L1 frontend
- [x] T1 Vitest + npm test — AC-6 — check: docker compose exec -T node npm test — VERIFY OK scope=frontend full=0
- [x] T2 shareChart helper + tests — AC-1..AC-4 — check: docker compose exec -T node npx vitest run resources/js/lib/finance — VERIFY OK scope=frontend full=0
- [x] T3 both views use the helper — AC-5 — check: scripts/verify.sh --scope ui — VERIFY OK scope=frontend full=0
- [x] T4 verify.sh runs frontend tests; AGENTS.md commands — AC-6 — check: scripts/verify.sh --scope ui — VERIFY OK scope=frontend full=0

### L3 ui-tests repair
- [x] T14 Story plays and axe green (pre-existing failures on base) — check: make storybook-build && docker compose run --rm ui-tests stories
- [x] T15 Screenshot baselines rewritten and reviewed; cabinet 10 px drift explained — check: scripts/verify.sh --scope ui
- Hand-off 2026-12-03: T14 code done (the 4 named failures fixed), T15 baselines rewritten (45 cabinet PNGs; exchange ones were already current); verify NOT green: the story runner is flaky at --maxWorkers=2 (Target crashed, 15s timeouts; different stories each run, 1-16 failures) and green at --maxWorkers=1 (139/139, 40 s). Fix needs docker/ui-tests/entrypoint.sh line `test-storybook ... --maxWorkers=2` -> 1 (outside L3 paths); blocked: yes, on that one-line change; watch out: host load average ~17 on 16 cores (other stacks)

## Follow-ups
- [ ] What changed year ago, review Consider 4: a manager with no year-ago deals while the exchange is partly covered shows both "No data for …" and "Data from …" notices; hide the partial notice when `!hasPrevious` (`WhatChanged.vue:28,32`)
- [ ] What changed year ago, review Consider 5: the whole-baseline label is client date logic when `coveredFrom` is set; a `baselinePeriod` response field would remove it (needs a contract change)
- [ ] What changed year ago, review Consider 6: no story shows the year-ago no-data New/loss cards (`changes-year-no-data` is used only in `mockTransport.test.js`)
- [ ] What changed year ago, review Consider 7: `docs/architecture/api-contract.md:41` still says "What changed vs the previous period"
- [ ] `scripts/check-owned-paths.sh` reads only the first line of an "Owned paths:" bullet; a wrapped list silently drops paths (write-plan template or the script)
- [x] (done in what-changed-year-ago L3: baselines rewritten, e2e smoke green) Redesign, left out by the person on 2026-12-03: e2e on the seed (plan L3 T20–T23a, T29 e2e, T31) and the Storybook screenshot baselines (the exchange header gained "Financial overview"; rewrite them in `ui-tests screens --update`)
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
