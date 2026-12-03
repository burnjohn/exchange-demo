---
id: SPEC-2026-12-03-traffic-charts
status: approved
date: 2026-12-03
approved: 2026-12-03 (person; recommended answers taken: manager filter yes, OpenRTB 2.5 device names, one feature)
requirements: [RPT-05, RPT-06, ACC-02, ACC-03, UI-03]
supersedes: none
depends-on: SPEC-2026-12-02-financial-report-redesign (the exchange screens, the cabinets and the kit)
---

# Spec: Traffic charts for the exchange, buyers and sellers

## Problem and why

Every screen today answers one question: how much money, by company and by month. Nobody can see how the
traffic behind the money behaves, though the statistics already hold it: requests, bids, wins, impressions,
clicks, the hour, the device and the country of every row. The exchange cannot see where a company loses
traffic, when in the week it earns, or whether its margin and its dependence on a few companies are moving.
Buyers and sellers cannot see the same about their own traffic, which is the first thing their ad-ops teams ask
an account manager for.

This spec adds four charts, each shown to every persona that may see its numbers, and only its own side.

Design: canvas row **Demo 3 · Traffic charts** (https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy):

- [Exchange · Traffic](https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy#artboard-Traffic), source [Traffic.dc.html](../design/canvas/Traffic.dc.html)
- [Buyer cabinet · Your traffic](https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy#artboard-TrafficBuyer), source [TrafficBuyer.dc.html](../design/canvas/TrafficBuyer.dc.html)
- [Company on both sides · Your traffic](https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy#artboard-TrafficBoth), source [TrafficBoth.dc.html](../design/canvas/TrafficBoth.dc.html)

## Goals and non-goals

- Goal: a traffic funnel, an hour × weekday heatmap, a country and device breakdown, and (exchange only) margin
  and concentration over time.
- Goal: the exchange sees them for the whole exchange or for one company and side; a buyer or seller sees them
  in its cabinet for its own side; a company on both sides switches between its two sides.
- Goal: the demo seed has the data the charts need, without changing any number the app shows today.
- Non-goal: viewability (the `views` columns are empty in the seed), conversions, campaigns, creatives, deals.
- Non-goal: a change to any existing metric formula, report or golden snapshot.
- Non-goal: exports of the traffic charts.
- Non-goal: time zones other than the one the statistics are stored in.

## User stories

- As the exchange, I want to see where a company's traffic drops between request and click, so that I know
  whether to fix the integration, the price floor or the demand.
- As the exchange, I want to see on which hours and weekdays we earn, so that I plan maintenance and
  campaigns away from the peak.
- As the exchange, I want to see our margin and the share of our five largest buyers and sellers by month, so
  that I see whether we are becoming dependent on a few companies.
- As the exchange, I want to see revenue by country and device, so that I know which markets carry the business.
- As a buyer, I want to see my funnel, my spend by hour, country and device, so that I tune bids and targeting.
- As a seller, I want to see my fill and my revenue by hour, country and device, so that I know which of my
  traffic sells.

## Acceptance criteria (EARS)

### Where the charts are

- **AC-1.** WHEN the exchange opens the new exchange screen "Traffic", the screen SHALL show, for the selected
  period, the funnel (AC-6), the heatmap (AC-9), countries and devices (AC-12) and margin and concentration
  (AC-15), for the whole exchange. _(observable: story `Screens/Exchange/Traffic`; route test)_
- **AC-2.** The exchange header nav SHALL list "Traffic" after "ARPC". _(observable: story; header test)_
- **AC-3.** WHEN the exchange picks a company and a side (Buyer or Seller) on "Traffic", the funnel, heatmap
  and countries and devices SHALL show that company's side only, and margin and concentration SHALL stay
  exchange-wide. The company panel on Totals SHALL link to "Traffic" with that company and side selected.
  _(observable: story; e2e click from the panel)_
- **AC-4.** WHEN a buyer or a seller opens its cabinet, the cabinet SHALL show a section "Your traffic" under
  "Month by month" with the funnel, the heatmap and countries and devices of its own side for the cabinet's
  period; it SHALL NOT show margin and concentration. _(observable: cabinet stories; access test)_
- **AC-5.** WHEN a company on both sides opens its cabinet, "Your traffic" SHALL have the switch "As a buyer" |
  "As a seller", "As a seller" first, and show one side at a time. _(observable: Both cabinet story)_

### Funnel

- **AC-6.** The funnel SHALL show the steps of the side shown, each with its count, its rate against the step
  before and its rate against the first step:
  - buyer side: bid requests sent to the buyer → bids → wins → impressions → clicks;
  - seller side: requests from the seller → bids received → impressions → clicks;
  - the whole exchange: requests → bids → wins → impressions → clicks.
  _(observable: unit test of the rates on a fixture; story)_
- **AC-7.** The funnel SHALL name its two key rates in words under the chart: win rate (wins ÷ bids) and
  render rate (impressions ÷ wins) for a buyer; fill rate (impressions ÷ requests) for a seller; CTR (clicks ÷
  impressions) for both. Ratios in totals SHALL be weighted (Σ ÷ Σ), never averaged.
  _(observable: unit test)_
- **AC-8.** Each step SHALL show its change against the previous period of the same length, in percentage
  points for a rate. _(observable: unit test; story)_

### Hour × weekday heatmap

- **AC-9.** The heatmap SHALL be a 7 × 24 grid (Monday to Sunday × 00–23) of the measure the persona may see:
  net profit for the exchange, spend for a buyer, revenue for a seller, with a switch to impressions.
  _(observable: story; unit test of the grid)_
- **AC-10.** Each cell SHALL be the average per day of that weekday in the period, so a period with five
  Mondays and four Sundays compares fairly; the hours are those of the stored statistics, and the chart says
  which ("Hours in UTC"). _(observable: unit test with a 30-day period)_
- **AC-11.** The heatmap SHALL use one-hue shading for spend, revenue and impressions and a diverging scale
  around zero for net profit; the peak cell and the weakest cell SHALL be named in one sentence under it, and
  every cell's value SHALL be readable on hover and focus. _(observable: story play test with keyboard focus)_

### Countries and devices

- **AC-12.** The card SHALL show two ranked bar lists for the same measure as the heatmap: by country (the 8
  largest, then "Other (N countries)") and by device type (every type with traffic), each with amount, share of
  the total and change in percentage points against the previous period. _(observable: unit test; story)_
- **AC-13.** The bars of each list SHALL add up to the total of the measure for the same period and filters.
  _(observable: unit test; on the seed, the list total equals the hero total of the same screen)_
- **AC-14.** Device types SHALL be shown by their OpenRTB 2.5 names (1 Mobile / tablet, 2 Desktop, 3 Connected TV, 4
  Phone, 5 Tablet, 6 Connected device, 7 Set-top box), never as a number. _(observable: unit test of the names)_

### Margin and concentration (exchange only)

- **AC-15.** The card SHALL show two line charts over the 12 months that end with the selected period, the
  selected months shaded: the margin (1 − sold ÷ bought) by month, and the share of the 5 largest buyers in
  "bought from us" and of the 5 largest sellers in "sold to us" by month. Bought and sold themselves stay on
  Totals. _(observable: unit test; story)_
- **AC-16.** The "5 largest" SHALL be chosen per month, ties broken by company name, and the card SHALL name
  them for the last full month. _(observable: unit test with a tie)_
- **AC-17.** The margin per month SHALL equal the margin of the by-company report for the same month and
  filters. _(observable: reconciliation test on the seed)_

### Common

- **AC-18.** The period, company, side and measure of "Traffic" SHALL be in the URL; opening the URL SHALL
  reproduce the screen, limited to what the opener's persona may see. _(observable: URL test)_
- **AC-19.** Every chart SHALL have loading, empty ("No traffic in <period>"), error and partial-month states;
  a partial month says which days it covers. _(observable: stories `· loading`, `· empty`, `· error`)_
- **AC-20.** Every chart SHALL have `role="img"` with an `aria-label` that states its point, and a "Show as
  table" toggle with the same numbers. _(observable: axe in `make ui-tests`; story)_
- **AC-21.** A month with no data before a company started trading SHALL be drawn as empty with a sentence, not
  as zero. _(observable: story with a new seller)_

- **AC-24.** WHEN the exchange picks an account manager on "Traffic", the funnel, heatmap and countries and
  devices SHALL count only that manager's companies; margin and concentration SHALL stay exchange-wide.
  _(observable: unit test; story)_

### Data

- **AC-22.** The demo seed SHALL give wins that are at least the impressions of the same row (impressions ÷
  wins between 90% and 98%), and sellers SHALL have traffic from more than one country (2–5 countries, the home
  country the largest). _(observable: database test on the seed)_
- **AC-23.** WHEN the seed changes for AC-22, every existing golden snapshot SHALL stay unchanged: spend,
  impressions, clicks, requests, bids, hours and devices of existing rows keep their values. _(observable:
  `make golden` passes without `golden-update`)_

## Numbers

- **No existing formula, aggregation or default filter changes.** Margin, bought, sold, net profit,
  impressions, clicks, bids and requests come from the metric registry as they are.
- **New aggregations** (product decision, this spec): win rate = Σ wins ÷ Σ bids; render rate = Σ impressions ÷
  Σ wins; fill rate = Σ impressions ÷ Σ requests; heatmap cell = Σ measure ÷ number of that weekday in the
  period; top-5 share = Σ of the 5 largest companies ÷ total, per month. `wins` becomes a metric with the same
  visibility as `bids`.
- **Golden snapshots:** none of the existing ones changes (AC-23). New snapshots: the traffic report on the seed
  for the exchange, one buyer, one seller and the exchange with one company selected.

## Edge cases

- A company on both sides (BrightBid) → the exchange picks the side; the cabinet switches sides (AC-3, AC-5).
- A new seller that started mid-period → months before its first deal are empty with a sentence (AC-21).
- A lost company → its funnel shows the period's numbers; the heatmap is empty for the weeks after its last deal.
  Accepted: no special state.
- Zero bids or zero requests → the rate shows "—", not 0% or an error (AC-7).
- A period shorter than a week → some weekdays have no day; their row is empty and says so (AC-10).
- Fewer than 5 buyers or sellers in a month → the line is their share of all, 100% (AC-15). Accepted.
- Loss-making filter → "Traffic" has none; it shows all traffic. Accepted: the funnel is not about profit.
- Account manager filter → AC-24.
- A renamed company → identified by id; the name is display data (CMP-01).
- ClickHouse unavailable → the error state of AC-19.

## Access

| Chart | Exchange | Buyer | Seller | Both sides |
|---|---|---|---|---|
| Funnel | all, or one company's side | own buyer side | own seller side | own side, switched |
| Heatmap | net profit or impressions | own spend or impressions | own revenue or impressions | own side's measure |
| Countries and devices | net profit | own spend | own revenue | own side's measure |
| Margin and concentration | yes | never | never | never |

- The scope of a buyer or seller comes from the actor, never from a request filter (ACC-02); a company or side
  parameter from a buyer or seller is refused with 403.
- Net profit, margin, shares of other companies and the other side's spend never reach a buyer or seller,
  in a response, a tooltip, an aria-label or the URL (ACC-03).
- Inference check: a seller sees bids received on its traffic as a count only, never the bid prices; a buyer
  sees bid requests sent to it, never which seller they came from.

## Contracts

New named report `traffic` under `/api/v1/reports/` (OpenAPI first, in the same slice as the code):

- Request: `period` (from, to); `companyId` and `side` (`buyer` | `seller`): exchange only, optional;
  `side` for a both-sided actor; `measure` (`money` | `impressions`) for the heatmap and the bars.
- Response: `side`; `funnel`: steps (`requests`, `bids`, `wins`, `impressions`, `clicks`, only those of the
  side) with current and previous values; `heatmap`: 7 × 24 values plus the number of days per weekday;
  `countries` and `devices`: code, label, value, previous value, plus `other` with its count; `concentration`
  (exchange only, absent otherwise): per month `bought`, `sold`, `margin`, `top5BuyerShare`,
  `top5SellerShare` and the top 5 names of the last full month; `partial` with the days covered.
- Device type labels come from a reference list (`/reference/device-types`), not from the client.
- The client builds the sentences from these fields; the API returns no copy.

## Open questions

None. Decided 2026-12-03 (person): "Traffic" takes the account manager filter (AC-24); device types use the
OpenRTB 2.5 names (AC-14); the four charts are one demo feature, not two.
