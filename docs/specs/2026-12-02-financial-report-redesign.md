---
id: SPEC-2026-12-02-financial-report-redesign
status: approved
date: 2026-12-02
approved: 2026-12-03 (person; with A1–A8, slice S6 and the phase-B decisions below)
requirements: [RPT-03, RPT-04, RPT-05, RPT-06, CMP-03, ACC-02, ACC-03, EXP-01, UI-01, UI-02, UI-03, UI-04, NFR-01, NFR-06]
supersedes: none
depends-on: SPEC-2026-12-02-report-ui-storybook (phase A); SPEC-2026-12-02-migration-to-target-architecture R4, R5, R6, R7 (phase B)
---

# Spec: Financial report redesign ("the spread")

## Problem and why

Today's financial report is a pivot of ~6 metrics × every period (up to ~90 columns), with no company view,
no cabinets for buyers and sellers, and a look the client calls standard. The client asked for one row per
company "where everything is added and subtracted", and small cabinets where a buyer or seller sees only its
own numbers and a small dynamics chart. The content was decided in
[financial-report-views.md](../design/financial-report-views.md) and
[company-drilldown.md](../design/company-drilldown.md); the approved look is the design canvas
<https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy> (5 artboards: Exchange Totals, Exchange By period, Buyer,
Seller, Both sides); its source is in the repo at [docs/design/canvas/](../design/canvas/) (`Main`, `Period`,
`Buyer`, `Seller`, `Both`; numbers in it are mock). This spec turns them into behavior and the report data the screens need.

**Delivery in two phases.** Phase A, now (after R1): the UI kit and all five screens are built in Storybook on
mocks in the API contract's shape, by [2026-12-02-report-ui-storybook.md](2026-12-02-report-ui-storybook.md).
Phase B, after R4 (named reports), R5 (access) and R6 (frontend on the API): the same screens are connected to
the real reports and every AC of this spec is verified on real data. Never on the legacy views.

The both-sided screens and ACs (AC-8, AC-25) need a company on both sides in the seed; today's seed has none
(`database/INSIGHTS.md`, 2026-12-02). R7 adds it; this spec does not change the seed.

## Goals and non-goals

- Goal: the five screens of the canvas, with every number explained, in one light theme, usable at 1280 px
  without horizontal scrolling and readable on a phone.
- Goal: the report data those screens need, as new named-report fields over **existing** formulas.
- Goal: buyer, seller and both-sided cabinets that can never show exchange-only numbers.
- Non-goal: changing any metric formula, aggregation or default filter (see *Numbers*).
- Non-goal: dark theme, insights (UC-16), billing or invoices, sign-in (ACC-06), Vue 3.
- Goal (S6, added 2026-12-03): Financial overview, Profit by and ARPC move onto the new kit with their data,
  filters and exports unchanged, and the old report components are deleted.
- Non-goal: a new information design for Financial overview, Profit by and ARPC: they keep today's columns,
  filters and charts, only drawn with the kit.

## Delivery slices

Each slice is shippable on its own, in this order: **S1** design foundation → **S2** exchange Totals →
**S3** exchange By period → **S4** cabinets → **S5** company drill-down (UC-15) → **S6** the other reports on
the kit. S5 can be dropped without touching the rest. Phase B wires S2–S5 to real data (AC-37–AC-39) and adds S6.

## User stories

- As exchange finance, I want net profit for the period explained as arithmetic from what buyers paid and
  sellers got, so that I trust the number and see where it moved. (AC-4–AC-7)
- As an account manager, I want one row per company with sold and bought on that row, so that I see a
  company on both sides as one business. (AC-8–AC-13; UC-03)
- As an account manager, I want to open a company and see it over time, its endpoints and its counterparts,
  so that I find which integration or partner moved. (AC-14, AC-15, AC-27–AC-30; UC-15)
- As exchange finance, I want one metric by period for every company, so that I reconcile months without a
  90-column pivot. (AC-16–AC-19; UC-01, UC-02)
- As a buyer or a seller, I want my own total, its change and a 12-month chart, so that I see whether my
  business with the exchange grows. (AC-20–AC-24, AC-26; UC-08, UC-09)
- As a company on both sides, I want what I sold and bought side by side, so that I see my overall position.
  (AC-25, AC-26; UC-10)
- As a buyer, seller or exchange user, I want the screens to work with keyboard, screen reader and on a phone. (AC-12, AC-34–AC-36)

## Acceptance criteria (EARS)

### S1. Design foundation

- **AC-1.** The system SHALL use one light theme defined as design tokens: ground `#EEF0F4`, surface
  `#FFFFFF`, ink `#16182A`, secondary text `#555B6E`, **bought** `#3B2FE3` (tint `#C9C5F8`), **sold**
  `#E8970C` (tint `#F6D9A3`), loss `#B3261E`; Archivo with an expanded width for headline numbers and
  tabular figures in tables. _(observable: token file reviewed against the canvas; component tests read the
  tokens, no raw hex in components)_
- **AC-2.** The system SHALL encode the side of a trade the same way on every screen: bought is the bought
  colour and sits above a zero line, sold is the sold colour and sits below it (or left of a centre line in
  tables). _(observable: visual review of all five screens against the canvas)_
- **AC-3.** WHILE any report is loading, empty, failed or has no data for the period, the system SHALL show
  the matching state from financial-report-views.md §4 *States* with its exact copy and action.
  _(observable: component tests per state)_

### S2. Exchange: report by company, Totals

- **AC-4.** WHEN the exchange opens the report by company, the system SHALL show net profit for the period as
  the hero with its change against the previous period of the same length, in words and with the previous
  value. _(observable: UI check on the seed: "$… ▲ x% vs {prev period} ($…)")_
- **AC-5.** The system SHALL show under the hero the calculation Bought from us − Sold to us = Gross profit
  (with margin) − Revenue share and SWYM deals = Net profit, where every line equals the report's own totals.
  _(observable: contract test: bought − sold = gross; gross − deduction = netProfit, to the cent)_
- **AC-6.** The system SHALL show a 12-month chart of bought (above the zero line) and sold (below), one
  dollar axis from $0, the months of the selected period emphasised. _(observable: component test on bar
  heights and axis; UI check)_
- **AC-7.** WHEN the user hovers or focuses a month in that chart, the system SHALL show that month's bought,
  sold, gross and net profit in a readout line announced politely to screen readers. _(observable:
  component test, keyboard focus included)_
- **AC-8.** The system SHALL show one row per company with: name and side badges (Buyer, Seller), Sold to us
  and Bought from us as values plus bars growing from one shared centre line on one scale, Net (bought −
  sold), Net profit, Δ vs previous period, and a 12-month net-profit sparkline. _(observable: UI check on the
  seed; BrightBid is one row with both sides)_
- **AC-9.** IF a company has no account on a side, THEN the system SHALL show "—" for that side, never $0.
  _(observable: component test)_
- **AC-10.** IF a company's net profit for the period is below zero, THEN the system SHALL show the value with
  a true minus in the loss colour and a "Loss" badge in the Δ column. IF the previous period was zero, THEN
  Δ SHALL read "New"; IF the current period is zero and the previous was not, THEN Δ SHALL read "Lost". _(observable: component tests: Lumen Apps, StreamNest TV on the seed)_
- **AC-11.** The system SHALL show a Total row with Σ sold, Σ bought and the report's net profit, and "—" for
  Net (bought − sold), with the footnote that rows overlap. _(observable: contract test: Σ sold = total
  seller payout, Σ bought = total buyer spend, same filters; UC-03)_ The Total is Σ over all deals and does
  not follow the loss-making toggle; with loss-making hidden the footnote also says the hidden companies are
  included (person, 2026-12-03, RPT-04).
- **AC-12.** The system SHALL fit the company table without horizontal scrolling at 1280 px and wider; WHERE
  the viewport is narrower than table plus panel, the panel SHALL move below the table; WHERE the viewport
  is a phone, the table SHALL scroll inside its own box. _(observable: screenshot test at 1440, 1280, 1100,
  390 px: no page-level horizontal scroll)_
- **AC-13.** WHEN the user changes report type, period, group by, manager or the loss-making toggle, the system
  SHALL keep all of them in the URL and reproduce the same report from the URL. _(observable: UI check copy-link
  round trip; RPT-06)_
- **AC-14.** WHEN the user clicks a company row, the system SHALL select it and show the side panel: linked
  accounts and who linked them, Sold / Bought / Net, our net profit with its split on purchases and sales, a
  12-month mirrored chart, and a table of the selected months. _(observable: UI check)_
- **AC-15.** IF the selected company is loss-making, THEN the panel SHALL say so in words instead of the split
  bar. _(observable: component test)_

### S3. Exchange: By period

- **AC-16.** WHEN the user switches the table to By period, the system SHALL show one metric at a time (Net
  profit, Bought from us, Sold to us, Net (bought − sold)) with periods as columns, a Total column, Δ vs the
  previous period and a Total row. _(observable: UI check)_
- **AC-17.** The system SHALL print every value and shade cells only as a hint: one hue for Bought and Sold,
  two hues around a grey zero for Net profit and Net (bought − sold), each column on its own scale, with a
  legend. _(observable: component test on shade steps)_
- **AC-18.** IF the period and grouping give more than 13 columns, THEN the system SHALL not render the grid
  and SHALL offer "Switch to Month" and "Narrow the period". _(observable: component test)_
- **AC-19.** IF a company has no account on the chosen metric's side, THEN its cells SHALL show "—".
  _(observable: component test)_

### S4. Cabinets

- **AC-20.** WHEN a buyer opens My purchases, the system SHALL show You bought for the period as the hero, its
  change vs the previous period with the previous value, impressions and average CPM paid with their change,
  a 12-month spend chart from $0 and a month table. _(observable: UI check as Buyer · Apex Demand)_
- **AC-21.** WHEN a seller opens My sales, the system SHALL show the same structure for You sold, impressions
  sold and average CPM earned. _(observable: UI check as Seller · StreamNest TV)_
- **AC-22.** IF the company had no activity in the previous period, THEN the cabinet SHALL say "New: you
  started buying/selling in {month}" instead of a change, and the chart SHALL draw empty months as a baseline
  with the sentence "No sales/purchases before {month}". _(observable: component test on StreamNest TV)_
- **AC-23.** WHILE the current month is incomplete, the system SHALL leave it out of the chart and state
  "{Month} so far: $…" under it. _(observable: component test with a frozen clock)_
- **AC-24.** The cabinet chart SHALL offer "Show as table" and an accessible summary of the series.
  _(observable: a11y test)_
- **AC-25.** WHEN a company with both accounts opens My numbers, the system SHALL show Sold − bought as the
  hero with a sentence in words, You sold and You bought as two figures with their change, a mirrored
  12-month chart and a month table, and links to My sales and My purchases. _(observable: UI check as BrightBid)_
- **AC-26.** The header of every cabinet SHALL show the persona and the company (UI-04). _(observable: UI check)_

### Phase B wiring (S2–S5 on real data)

- **AC-37.** The app SHALL route the screens by persona: the exchange gets Report by company (Totals and By
  period); a buyer gets My purchases, a seller My sales, a company with both accounts My numbers; the old
  by-company page is gone. _(observable: UI check per persona with the persona switcher)_
- **AC-38.** The screens SHALL get their data from `/api/v1` through one data layer (one transport, one actor
  source); fixtures stay for Storybook only, and the screenshot baselines of phase A stay unchanged except
  where real-data fields close a listed contract gap. _(observable: boundary test; `ui-tests screens`)_
- **AC-39.** WHEN the By period grid is shown, the loss-making toggle and the manager filter SHALL apply to it
  as they do to Totals. _(observable: UI check on the seed)_

### S5. Company drill-down (UC-15)

- **AC-27.** WHEN the user clicks a company row, the system SHALL also expand it into one child row per
  endpoint with the same columns as the company row; a second click SHALL collapse it. _(observable: UI check;
  aria-expanded toggles)_
- **AC-28.** The endpoint rows of a company SHALL add up to the company row for sold, bought and net profit.
  _(observable: contract test on the seed)_
- **AC-29.** IF a company has one endpoint, THEN the expansion SHALL show it with the note "One endpoint: same
  as the company row." _(observable: component test)_
- **AC-30.** The side panel SHALL list the company's main counterparts for each of its sides: top 5 by volume
  plus "Other (n)", each with volume and share of the company's side, excluding the company itself.
  _(observable: contract test: Σ items = the company's side total)_

### Access, accessibility, exports (all slices)

- **AC-31.** IF the actor is a buyer or a seller, THEN no response, chart, tooltip, export or URL SHALL contain
  net profit, gross profit, margin, share, revenue share, the other side's prices, counterparts, endpoints,
  other companies or exchange totals. _(observable: access tests per persona on every new report; ACC-03)_
- **AC-32.** IF a buyer or seller opens an exchange URL, THEN the system SHALL show "This report is not
  available for {persona} · {company}" with a link to their cabinet. _(observable: UI check)_
- **AC-33.** WHEN the user exports any of these screens, the export SHALL contain exactly the rows and columns
  on screen for that persona. _(observable: export tests; EXP-01)_
- **AC-34.** The system SHALL meet WCAG AA contrast for text and never use colour as the only signal: direction
  by ▲/▼ and words, loss by the word Loss, sides by labels. _(observable: axe run + contrast check)_
- **AC-35.** Every interactive element SHALL be a real control reachable by keyboard with a visible focus
  ring: rows, months in charts, segmented controls, toggles. _(observable: UI check with the keyboard)_
- **AC-36.** WHERE the user prefers reduced motion, the system SHALL not animate. _(observable: component
  test with the media query)_

### S6. Financial overview, Profit by and ARPC on the kit

- **AC-40.** The three reports SHALL render through the kit (header, filter bar, select and segmented controls,
  report states, a kit data table and kit charts) with tokens only. _(observable: kit tests over all of `src`)_
- **AC-41.** For the same URL the three reports SHALL send the same request bodies as before S6 and show the
  same columns, totals and pie "Other" slice. _(observable: request snapshot per config; golden snapshots
  unchanged; shareChart tests)_
- **AC-42.** Every report parameter of the three reports SHALL stay in the URL and a URL from before S6 SHALL
  open the same report. _(observable: urlState round-trip tests on old URLs)_
- **AC-43.** Exports of the three reports SHALL stay byte-identical. _(observable: export golden snapshots)_
- **AC-44.** The old report components (`ReportPage`, `FilterPanel`, `ReportTable`, `TrendChart`, `ShareChart`,
  `ReportStates`, `ExportButton`) and every widget, stylesheet and dependency only they used SHALL be deleted.
  _(observable: a test that fails if any of them is imported or present)_

## Numbers

**No formula, aggregation or default filter changes.** Every number on the screens is an existing metric
(`PlatformStatistics` formulas via the metric registry, R3) over a new grouping or window:

| Field | Defined as | New? |
|---|---|---|
| Bought from us / You bought | buyer spend | existing |
| Sold to us / You sold | seller payout ("no-pay" = 0) | existing |
| Gross profit | buyer spend − seller payout | existing |
| Revenue share and SWYM deals | gross profit − net profit (shown, not a new formula) | derived |
| Net profit | `netProfit` | existing |
| Margin | Σ gross ÷ Σ buyer spend, from sums (assumption A3) | existing variant |
| Δ vs previous period | same metric over the previous window of equal length; previous = 0 → "New" | new window |
| 12-month series | same metric by month, last 12 full months | new grouping |
| Impressions, average CPM paid / earned | `impressions`, `ecpmDsp` / `ecpmSsp`, from sums | existing |
| Per endpoint, per counterpart | same metrics grouped by endpoint id / counterpart company id | new grouping |

- Existing golden snapshots: **none change in values**. The two by-company snapshots (`by-company-year.json`,
  `export-by-company-csv.csv`) change key names only, to the one name set of *Contracts*: `sold` → `sspSpend`,
  `bought` → `dspSpend`, `sides` → `companySides` (decided 2026-12-03). Each new report field gets a new golden
  snapshot on the frozen seed.
- The loss-making toggle keeps today's default (loss-making hidden) until a PDR decides RPT-04; the canvas
  shows it on only to demonstrate the Loss state.

## Edge cases

- Company on one side only → AC-9.
- Company on both sides → AC-8, AC-25.
- Loss-making company → AC-10, AC-15.
- New company (no previous period) → AC-10, AC-22.
- Company with activity before but none now → AC-10 ("Lost").
- Current month incomplete → AC-23.
- More than 13 period columns → AC-18.
- Narrow viewport, phone → AC-12.
- No data for the period, empty filters, error, forbidden → AC-3, AC-32.
- One endpoint, fewer than 5 counterparts → AC-29; "Other" omitted (AC-30).
- Self-trade (a company buying its own traffic) → excluded from counterparts (AC-30); totals unchanged.
- Renamed company → names are labels, rows keyed by id (CMP-01); accepted: no extra handling.
- Pass-through accounts (assumption A6) → no cabinet for them.
- ClickHouse or a dictionary failing → AC-3 error state, last good data greyed "Out of date".

## Access

| Number | Exchange | Buyer cabinet | Seller cabinet | Both-sided cabinet |
|---|---|---|---|---|
| Sold, impressions sold, CPM earned | all companies | — | own | own |
| Bought, impressions bought, CPM paid | all companies | own | — | own |
| Sold − bought | all | — | — | own (A2) |
| Net / gross profit, margin, deduction, profit split | yes | — | — | — |
| Endpoints, counterparts, other companies, exchange totals, rank | yes | — | — | — |

The company of a cabinet comes from the actor, never from the URL (ACC-02). Cabinet URLs carry period and
grouping only.

## Contracts

All data comes from `POST /api/v1/reports/{name}` of OpenAPI v1 (`backend/api/openapi.yaml`); no new endpoint is
needed. The response is the paginator envelope with rows keyed by dimension and metric names; with several
periods the metrics are pivoted as `<period>__<metric>`. What this spec adds is **report definitions**: the
dimensions and metrics each report allows. Names below are indicative; R4 fixes them in the definitions and the
Storybook fixtures follow.

| Screen block | Report | Dimensions | Metrics | Other parameters |
|---|---|---|---|---|
| Exchange hero and calculation | `by-company` | none (totals) | `dspSpend`, `sspSpend`, `profit`, `netProfit`, `netProfitDeduction`, `margin` | `comparison` with the previous period of equal length |
| Exchange 12-month chart | `by-company` | `dateMonth` | `dspSpend`, `sspSpend`, `profit`, `netProfit` | last 12 full months |
| Company table | `by-company` | `companyId`, `companyName`, `companySides` | `sspSpend`, `dspSpend`, `netProfit` | `comparison`; loss-making filter as today |
| Row sparklines | `by-company` | `companyId`, `dateMonth` | `netProfit` | last 12 full months |
| By period grid | `by-company` | `companyId`, `companyName`, `companySides` | one of `netProfit`, `dspSpend`, `sspSpend`, `netBoughtSold` | `dateGroup` month/week/day (`week` added to the OpenAPI `dateGroup` enum, 2026-12-03), at most 13 periods; loss-making and manager filters as the company table |
| Panel: accounts | `GET /companies/links` | | | existing |
| Panel: profit split, monthly, month table | `by-company` | `companyId`, `side`, `dateMonth` | `sspSpend`, `dspSpend`, `netProfit` | filter `companyId` |
| Drill-down: endpoints | `by-company` | `companyId`, `endpointId`, `endpointSide`, `endpointRegion`, `endpointProtocol` | as the company table | filter `companyId`, `comparison` |
| Drill-down: counterparts | `by-company` | `counterpartCompanyId`, `counterpartCompanyName`, `side` | `dspSpend` or `sspSpend` | filter `companyId`, ordered by volume, top 5; "Other" = side total − top 5 |
| Cabinets (buyer, seller, both) | `by-company`, run as the actor | none, then `dateMonth` | own side: `dspSpend`, `impressions`, `ecpmDsp` or `sspSpend`, `impressions`, `ecpmSsp` | `comparison`; company from the actor (ACC-02); first active month from the monthly series |

- **One name set:** the names in this table are final; the backend `by-company` renames `sold`/`bought`/`sides`.
- `netProfitDeduction` (= `profit` − `netProfit`) and `netBoughtSold` (= `dspSpend` − `sspSpend`) are registry
  entries composed of existing metrics, not new formulas.
- For buyer and seller, `by-company` allows only the own-side metrics above; any other metric, dimension or
  filter gives **422** (contract rule), which is how AC-31 is enforced.
- Exports call `/reports/{name}/export` with the same request (EXP-01).

## Assumptions (design defaults, to confirm with SmartyAds as PDR drafts)

Each is built as stated; a slice that depends on one waits if SmartyAds answers differently.

- **A1 (Q1).** A company row's net profit counts its purchases and its sales; rows overlap, the Total is
  computed once, a footnote says so. Share % is not shown in the company view. Affects S2.
- **A2 (Q2).** A company on both sides may see its own sold − bought. If not: the hero becomes the two figures
  only. Affects AC-25.
- **A3 (Q3).** Margin is Σ gross ÷ Σ buyer spend from sums. Affects AC-5.
- **A4 (Q7).** Buyers and sellers see their own impressions and average CPM; no regions, endpoints or
  account manager. Affects AC-20, AC-21.
- **A5 (Q10).** Δ compares with the previous period of the same length. Affects every Δ.
- **A6 (Q6).** The pass-through ids (dsp 7504, 8562, 8563, 1891; ssp 2598, 8299, 8300) are internal accounts:
  no cabinet, and they stay in the exchange view. Affects S4.
- **A7 (drill-down).** Endpoints are named by region and protocol; counterparts are counted per company after
  linking.
- **A8 (Q11).** The current month is excluded from charts and named under them ("so far").

## Open questions

None blocking: all business questions are assumptions A1–A8 above, owned by SmartyAds. Decided by the person on
2026-12-03: A1–A8 approved as written; the other reports move to the kit (S6); the Total ignores the
loss-making toggle (AC-11); `week` is added to the API.

Decided by the person on 2026-12-03, while checking phase B in the app (design doc open question 15 answered):

- **Report type (AC-13).** By company is the default view. By buyer / By seller show the same screens for that
  side only (the `side` filter of `by-company`): companies with that side, the other side's numbers not shown, the
  hero, monthly chart and share card on that side (Σ bought / Σ sold, the reconciliation question of
  financial-report-views.md §1). By region shows one row per region of the endpoints, read from the Financial
  overview region report (the by-company report has no per-region sums); the hero stays exchange net profit. The
  type is in the URL (`type`).
- **Defaults of Financial overview, Profit by and ARPC:** the last three full months, shown on open (before: today,
  or the current month, after pressing Generate). A URL with explicit dates opens the same report as before.
- **General ARPC** is drawn one row per month, one column per priority, so it fits without scrolling.
- Every control has an info tooltip; every select is the kit's styled select.
