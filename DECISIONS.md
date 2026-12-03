# Decisions

Decisions made during a run that no spec or plan covered: an escalated question, a default chosen, a
contract changed mid-run. One entry per decision; `scripts/ship.sh` copies this file into the PR body.
Lasting architecture choices become ADRs, product behavior becomes PDRs (see
[docs/README.md](docs/README.md)); this file is the run's journal, not their replacement.

Entry: `- YYYY-MM-DD <spec or task id>: <decision> — why: <reason> — by: <orchestrator | person>`

## Current run (what-changed-year-ago, branch cmp/year-ago-wf2)
- 2026-12-03 SPEC-2026-12-03-what-changed-year-ago AC-7: "compare the covered days only" cuts both windows (Sep–Nov 2026 vs Sep–Nov 2025 with data from 1 Oct 2025 → Oct 1–Nov 30 2026 vs Oct 1–Nov 30 2025); heading, period select and "Open in the report" keep the whole period — why: 3 months against 2 would make most companies "Grew" — by: person
- 2026-12-03 SPEC-2026-12-03-what-changed-year-ago Contracts: the `compare` echo is always sent; the `company-changes` golden snapshot gains exactly `"compare": "previous"`, no number moves — why: the contract says "echoes the value used" — by: person
- 2026-12-03 plan what-changed-year-ago: big mode, L0 then L1 and L2 in order in one checkout (not parallel worktrees) — why: fixed compose project name; run-plan says lanes run in this checkout — by: orchestrator
- 2026-12-03 plan what-changed-year-ago: plan approved, run started; budget at most 6 lane-agents — by: person
- 2026-12-03 plan what-changed-year-ago: the base already fails `verify.sh --scope ui` (4 story tests, 114/176 stale screenshot baselines); fixed on this branch in a separate commit (lane L3, T14–T15) — why: ship needs VERIFY OK — by: person
- 2026-12-03 T14: the SelectField plays assert the shown text (`toHaveTextContent`), not `toHaveDisplayValue`; MultiSelect's button gets `aria-labelledby` = label + summary (axe `label-content-name-mismatch`) — by: L3 implementer
- 2026-12-03 T15: only the 45 cabinet baselines were rewritten; they were stale since 410915d added Export to the cabinet filter row (not env drift); exchange baselines were L2's — by: L3 implementer
- 2026-12-03 T14: the story runner runs with `--maxWorkers=1` (`docker/ui-tests/entrypoint.sh`): at 2 workers Chromium crashed at random on a loaded host (3–16 failures per run); 1 worker passed 139/139 and faster — by: orchestrator
- 2026-12-03 L3: `verify.sh --full` e2e was red on the base too: Vite 5.4.21 answers 403 to Host `web`, so `server.allowedHosts: ['web']`; the smoke test looked for combobox "Persona", the switcher is labelled "View as" since the redesign — by: orchestrator
- 2026-12-03 T2: `changes-year` fixture: request Sep 1–Nov 30 2026, `previousPeriod` 2025-10-01..2025-11-30 (cut start), `coveredFrom` 2025-10-01; current figures represent Oct–Nov only; deal dates inside the covered days — why: AC-7 cuts both windows — by: L0 implementer
- 2026-12-03 T2: `changes-year-no-data` is Dec 2025–Feb 2026 vs 2024-12-01..2025-02-28, no `coveredFrom`, items as `changes-no-previous` — by: L0 implementer
- 2026-12-03 T2: the year fixtures were hand-built; T13 (L2) makes `generate.mjs` produce them so a rerun does not wipe them — by: orchestrator
- 2026-12-03 T5: `coveredFrom` = the first day with any deal on the whole exchange inside the year-ago period (manager filter ignored); later than the period start → both windows are cut, else no `coveredFrom` — why: the covered days must not change with the manager — by: L1 implementer
- 2026-12-03 T3: after a cut the period starts at `coveredFrom` + 1 year (Feb 29 → Feb 28), never after the period end; a period ending on the last day of February maps to the last day of February a year back, any other Feb 29 to Feb 28 — by: L1 implementer
- 2026-12-03 T5: the first deal day comes from the by-company report by day over the baseline (no new SQL, no metric expression) — by: L1 implementer
- 2026-12-03 T4: an unknown `compare` given to the use case directly behaves as `previous`; HTTP answers 422 — by: L1 implementer
- 2026-12-03 T7: with `coveredFrom` the heading, card bars and option name the whole year-ago period (Sep–Nov 2025, the period shifted 12 months on the client); the notice names the uncovered part ("Data from 1 Oct 2025: Sep 2025 is not compared", days when not the 1st); without `coveredFrom` the label comes from the response's `previousPeriod` — why: AC-5 names the whole baseline; `previousPeriod` is the cut window — by: L2 implementer
- 2026-12-03 T9: "Compare with" sits after "Period"; the URL carries `compare=year` only; `previous`, unknown and array values mean previous; the request coerces anything but `year` to `previous` — by: L2 implementer
- 2026-12-03 T7: new copy `LEAD_YEAR`/`FOOT_YEAR` ("against their own same period last year") and the Compare with tooltip, in `exchangeCopy.js` (added to L2's owned paths) — by: L2 implementer
- 2026-12-03 T11: the Partly covered and Compare-with switch stories are `layout` (play) stories, not screenshots; header nav story on the exchange only, other personas pinned by `exchangeHeader` unit tests — by: L2 implementer

## Previous run (financial-report-redesign, phase B + S6)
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
