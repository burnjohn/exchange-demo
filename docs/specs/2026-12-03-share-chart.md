---
id: SPEC-2026-12-03-share-chart
status: approved
date: 2026-12-03
approved: 2026-12-03 (person, task T-22; 6 named slices; donut follows the table filters; Profit by keeps its ≤ 20 pie)
requirements: [RPT-05]
supersedes: none (the Profit by pie keeps the ≤ 20 rule of SPEC-2026-12-02-pie-chart-other-slice, redesign AC-41)
depends-on: SPEC-2026-12-02-report-ui-storybook (the kit and the Totals screen story)
---

# Spec: Share chart of buyers and sellers on the Totals screen

## Problem and why

The redesigned Totals screen answers "how much did we earn and on whom", but not "how concentrated is the
business": does one buyer bring a fifth of all money, is the long tail growing? The old report had a pie
chart for this; the redesign removed it together with the old pages, and RPT-05 still asks for a share chart
whose slices add up to the total.

A share chart of **net profit by company** would be wrong here: a deal counts in both its buyer's and its
seller's row (see the note under the companies table), so company profits overlap and add up to more than
the exchange's net profit. Money bought from us and money sold to us do not overlap: every deal has exactly
one buyer and one seller. So the chart shows those two.

Design: canvas artboard **Demo 1 · share of buyers and sellers**
(<https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy>, source [../design/canvas/Share.dc.html](../design/canvas/Share.dc.html)).

## Goals and non-goals

- Goal: on the exchange Totals screen, a donut that shows each buyer's share of "Bought from us" and, after a
  switch, each seller's share of "Sold to us", for the selected period and filters.
- Goal: slices always add up to the total of the measure shown.
- Non-goal: a share chart of net profit, gross profit or margin (they overlap between companies, see above).
- Non-goal: any change to the API, a metric formula or a golden snapshot.
- Non-goal: share charts in buyer or seller cabinets, or on the By period layout.

## User stories

- As the exchange, I want to see what share of all purchases each buyer brings, so that I see how much we
  depend on our largest buyers.
- As the exchange, I want the same for sellers, so that I see how much traffic comes from a few sellers.

## Acceptance criteria (EARS)

- **AC-1.** WHEN the exchange opens the Totals layout of the by-company report, the screen SHALL show the card
  "Who buys from us: share of the period" under the hero, with a donut, a legend table and the switch
  "Bought from us, by buyer" | "Sold to us, by seller"; "Bought from us" is selected first.
  _(observable: story `Screens/Exchange/Totals · Share AC-1`; screenshot)_
- **AC-2.** WHEN the measure has more than 6 companies with a non-zero value, the chart SHALL show the 6
  largest as named slices, largest first, and one slice "Other (N buyers)" or "Other (N sellers)" whose value
  is the sum over all the others. _(observable: unit test with 14 buyers)_
- **AC-3.** WHEN the measure has 6 companies or fewer with a non-zero value, the chart SHALL show one slice
  per company and no Other slice. _(observable: unit test with 6 and with 2 companies)_
- **AC-4.** The sum of all slice values SHALL equal the Total row of the same measure in the companies table,
  for the same period and filters. _(observable: unit test; on the seed, legend Total = table Total)_
- **AC-5.** Companies with a zero value for the measure SHALL NOT get a slice and SHALL NOT count in N: a
  seller-only company never appears in the buyers chart. _(observable: unit test)_
- **AC-6.** Each legend row SHALL show the company, the amount, its share of the total with 1 decimal, and the
  change of that share in percentage points against the previous period of the same length; a company with
  nothing in the previous period shows "New this period" instead.
  _(observable: unit test of the share and pp values; story)_
- **AC-7.** WHEN the user hovers or focuses a slice's legend row, the chart SHALL dim the other slices, show
  that company's share and name in the centre and write one sentence with its numbers to a polite live
  region. _(observable: story play test with keyboard focus)_
- **AC-8.** Ties at the 6th place SHALL be broken by company name, so the same data always gives the same
  chart. _(observable: unit test with a tie)_
- **AC-9.** IF the measure is zero for every company in the period, THEN the card SHALL show "No purchases
  from buyers in <period>. Try a longer period." (or "No sales to us…") instead of the chart.
  _(observable: story `· empty`)_
- **AC-10.** The chart SHALL read its rows from the same by-company report response as the table: no new
  request, no new endpoint. _(observable: network log in the story; no OpenAPI diff)_
- **AC-11.** The donut SHALL have `role="img"` and an `aria-label` listing every slice with its share; the
  legend table is the text alternative and works without the chart. _(observable: axe in `make ui-tests`)_

## Numbers

None change. Shares are computed in the client from the report's existing `bought` and `sold` per company:
share = company value ÷ sum over all companies, Total included. The pp change uses the previous-period values
the report already returns for the Δ column. No golden snapshot changes.

## Edge cases

- Exactly 7 companies → 6 named + "Other (1 buyer)". Accepted: the label says 1, not the company name.
- A company on both sides (BrightBid) → it is in both charts, with its buyer amount in one and its seller
  amount in the other (AC-5).
- Loss-making filter "Show loss-making" off → the chart follows the table's filters, so loss-making companies
  drop out of both (AC-4 keeps chart and table equal).
- Account manager filter → the chart shows that manager's companies only; with 6 or fewer, no Other (AC-3).
- Share rounding: the legend shares can add up to 99.9% or 100.1%. Accepted: each share is rounded on its own;
  the Total row always says 100%.
- Very small slices (under 1%) → still drawn, at least 1° wide. Accepted.

## Access

Exchange only. The card shows other companies' amounts, so it never renders in buyer or seller cabinets and
the cabinet stories assert it is absent (rule: margin and other companies stay inside the exchange).

## Contracts

None crosses a boundary. Inside the frontend: a pure function `shareSlices(rows, measure, limit = 6)` →
`{ slices: [{ id | 'other', name, value, share, sharePrev | null, isNew }], total, n }`, used by a kit
component `ShareChart` (props: `slices`, `total`, `measureLabel`, `emptyText`). The same component is what
S6 of the redesign plan reuses on the Profit by report.

## Open questions

None. Decided 2026-12-03 (person, task T-22): 6 named slices; with loss-making hidden the donut sums the visible
rows (the table's Total row keeps Σ over all deals, redesign AC-11), so AC-4 holds when loss-making companies are
shown and the legend says hidden companies are excluded otherwise. Measures are the by-company names `dspSpend`
(bought from us) and `sspSpend` (sold to us).
