# Handoff: redesign phase B — the new screens replace the old report pages, on real data

Date: 2026-12-03. From the session that built phase A (Storybook). For a fresh session in this repo on `main`.

> Since this handoff, `frontend/` is `ui/` (folder, compose service `ui`, `scripts/verify.sh --scope ui`); read
> the paths below with that in mind. Module docs: [ui/README.md](../../ui/README.md).

## Goal (from the person)

Put the redesigned screens into the app **instead of** the old report pages and remove the old components:
"legacy components are not needed; put our changes in place of the old components". Everything goes to `main`.

## Where things stand (main @ c3793a3)

**Done and in `main`:**
- Migration R1–R8 (`d967f05`): three parts, onion backend in `backend/src`, named reports over OpenAPI v1, actor
  access, companies by id. The SPA (`frontend/src`) renders every report through one `ReportPage` + a config per
  report (`src/reports/{financialOverview,profitBy,arpc,byCompany}.js`, registry `src/reports/index.js`, router
  `src/router.js`).
- Phase A of the redesign ([spec](../specs/2026-12-02-report-ui-storybook.md)): the kit and the five screens in
  Storybook on contract mocks. `make storybook` → http://localhost:6006. 109 stories, axe, reduced motion,
  offline, 132 screenshot checks at 1440/1280/390, traceability 32/32 of the redesign UI ACs; all in
  `scripts/verify.sh --scope frontend`. Run journal: `DECISIONS.md` ("Current run"); open items: `backlog.md`
  "Follow-ups".

**Not done:** the screens are not routed and read only mocks. Phase B of
[the redesign spec](../specs/2026-12-02-financial-report-redesign.md) is exactly this work. That spec is still
`status: draft`.

## The gap between the screens and the backend

The screens request what the redesign spec's *Contracts* table names (`frontend/src/api/contract.js`,
`frontend/src/stores/requests.js`). The backend today has much less:

| Screens need (redesign *Contracts*) | Backend today |
|---|---|
| `by-company` with metrics `sspSpend`, `dspSpend`, `profit`, `netProfit`, `netProfitDeduction`, `margin`, `netBoughtSold`, `impressions`, `ecpmDsp`, `ecpmSsp` | `backend/src/Domain/Reporting/Reports/ByCompany.php`: metrics `sold`, `bought`, `netProfit` only |
| dimensions `dateMonth`, `companyId`, `companyName`, `companySides`, `side`, `endpoint*`, `counterpartCompany*` | dimensions `companyId`, `companyName`, `sides`; `dateGroups: [null]` (no months) |
| `comparison` (previous period of equal length) → `<metric>Comparison` | no comparison for this report |
| buyer / seller / both cabinets run `by-company` as the actor (own side only, 422 otherwise) | `personas: [Exchange]` only |
| filters: loss-making (`netProfit > 0`), `accountManagerId`, `companyId` | `filters: []` |
| By period: `dateGroup` month (week is shown in the UI, but OpenAPI has no `week`) | — |
| panel accounts: `GET /companies/links` | exists (R7) |

Names: the backend says `sold`/`bought`/`sides`, the screens say `sspSpend`/`dspSpend`/`companySides`. Pick one
set in the spec and rename the other side (fixtures + `contract.js` are one edit; AC-9's contract test catches drift).

## Decisions the person must make before the plan

1. **Approve the redesign spec** (`status: draft` → `approved`), incl. assumptions A1–A8 (A2: may a both-sided
   company see its own sold − bought; A3 margin from sums; A6 pass-through accounts; A8 current month excluded).
2. **What happens to the other reports.** `Financial overview`, `Profit by` and `ARPC` also render through
   `ReportPage`, `FilterPanel`, `ReportTable`, `TrendChart`, `ShareChart`, `ReportStates`, `ExportButton`. The
   redesign spec lists them as a non-goal ("beyond sharing the new shell and tokens"). Removing the old components
   means either (a) moving those three reports onto the new kit too (new spec scope), or (b) keeping the old
   components for those three and removing only what the by-company page used. The person said "legacy components
   are not needed" — confirm which.
3. **Total row with loss-making hidden** (RPT-04): today "Total, 21 companies" with Σ from all deals.
4. **Week in By period:** add `week` to OpenAPI `dateGroup`, or drop Week from the UI.

## Suggested way to run it

Follow [docs/process/workflow.md](../process/workflow.md):

1. `/write-spec` is not needed if the redesign spec is approved as is; otherwise amend it (scope of decision 2,
   name set, week).
2. `/write-plan docs/specs/2026-12-02-financial-report-redesign.md` — Big mode. Likely lanes:
   - **L0 contract:** report definition of `by-company` (dimensions, metrics, filters, date groups, personas,
     comparison) in OpenAPI + `contract.js`; one name set.
   - **L1 backend:** `ByCompany` definition and statistics (months, comparison, sides, endpoints, counterparts,
     cabinet personas with own-side metrics, 422 for the rest), metric registry entries `netProfitDeduction` and
     `netBoughtSold` (compositions, no new formula), access tests per persona (AC-31), golden snapshots for the
     new fields on the frozen seed (existing snapshots stay byte-identical). Skills: `onion-architecture`,
     `clickhouse-best-practices`, `security`, `phpunit-testing`.
   - **L2 frontend wiring:** one data layer (see below), `httpTransport` provided by the app shell, routes for
     Exchange (Totals / By period) and the three cabinets by persona, URL state (redesign AC-13), exports
     (AC-33), remove the old by-company page and the components decision 2 frees.
   - **L3 e2e on the seed:** redesign ACs marked "e2e on the seed" (AC-4, AC-8, AC-20–AC-26, AC-28, AC-30, AC-32).
   Backend and frontend lanes can run in parallel after L0 only if the Docker stack issue below is solved;
   otherwise in order.
3. `/run-plan` under `/goal`, reviewer gate, `scripts/ship.sh` (or push to `main` if the person asks again).

## Traps found in phase A (read before starting)

- **Two data layers in `frontend/src`.** The SPA: `api/client.js`, `api/http.js`, `api/actor.js`,
  `access/store.js`. The redesign screens: `api/reportClient.js`, `api/httpTransport.js`, `api/contract.js`,
  `access/actor.js` (provide/inject of actor + clock), stores `stores/use*.js` → view models
  (`stores/viewModels.js`). Unify on one when wiring; the screens must keep getting data only through their store
  (boundary test `tests/boundaries.test.js`).
- **The Both cabinet subtracts sold − bought in the store** (`src/stores/cabinets.js`) because no persona may
  get its own `netBoughtSold`. Allow it for a both-sided actor in L1 and read it instead (A2).
- **Contract gaps** in `viewModels.js`: `MonthPoint.net`, `EndpointRow.sparkline`, a source for
  "Data starts in {month}" (`dataStartsLabel`).
- **By period sends no filters** (`byPeriodCompaniesRequest`, `byPeriodTotalsRequest`): loss-making and manager
  do nothing there yet.
- **Fixture generator:** `src/mocks/generate.mjs:220` must call `exchangeCompaniesRequest(range, { showLossMaking:
  true })`, or regenerating fixtures breaks every Totals story.
- **Kit tests are scoped to the kit** (`src/components/<Folder>/`, `src/reports/{exchange,cabinet}`); when the old
  flat components are deleted, the scope can widen to all of `src`.
- **Docker:** compose has a fixed project name, so lanes in worktrees would take over the shared stack: run lanes
  in order in one checkout. After pulling a backend change, `composer install` inside the container (the
  entrypoint skips it when `vendor/autoload.php` exists, and `workshop:setup` then "has no commands").
  `verify.sh` takes ~15 min for `--full` (Storybook build + Playwright in `ui-tests`).
- **Screenshot baselines** are made only in the `ui-tests` container; after wiring, the screens' look must not
  change (the baselines are the regression net for "only the data source changed").
- **Design review pending** for canvas deviations (DECISIONS.md): margin Δ and Apex deltas follow the monthly
  numbers, AA-driven greys, "Lost" pill, "New" vs "First month", forbidden-state alignment.

## Commands

```
make up                                  # stack; first start seeds the demo data
make storybook                           # http://localhost:6006
scripts/verify.sh --scope frontend       # vitest, build, Storybook, stories, screenshots, trace, contract
scripts/verify.sh --full --plan <plan>   # everything + golden + owned paths
docker compose run --rm ui-tests screens --update   # rewrite baselines (review PNGs)
```
