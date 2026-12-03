---
id: SPEC-2026-12-03-traffic-charts-v2
status: draft
date: 2026-12-03
requirements: [RPT-01, RPT-02, RPT-05, RPT-06, ACC-02, ACC-03, ACC-04, UI-03]
supersedes: SPEC-2026-12-03-traffic-charts (branch `docs/traffic-charts-spec`, approved but never merged; written before #8 and #9)
depends-on: SPEC-2026-12-02-financial-report-redesign (exchange screens, cabinets, the report kit)
---

# Spec: Traffic charts for the exchange, buyers and sellers (v2)

## Problem and why

Every screen today answers one question: how much money, by company and by month. Nobody can see how the
traffic behind the money behaves, though the statistics already store requests, bids, wins, impressions and
clicks with the hour, device type and country of every row. The exchange cannot see where a company loses
traffic, at which hours of the week it earns, or whether its margin and its dependence on a few companies are
moving. Buyers and sellers cannot see the same about their own traffic, and that is the first thing their ad-ops
teams ask an account manager for.

This spec adds four charts. Each persona allowed to see a chart's numbers gets it, and only for its own side.

**v2 replaces the never-merged v1** to fit the current `main`. Changes from v1:

- No e2e suite, so what a persona sees is a `UI check`.
- `wins` is not a metric yet.
- The demo seed has one country per seller and `wins = impressions`.
- The heatmap uses one hue as in the design, and red means a loss only.
- Margin is the registry metric, not "1 − sold ÷ bought".
- The top 5 are ranked with ties broken by id, not by name.
- Device and country labels come from reference lists.
- A forbidden parameter gets 422, as on every other report.

**Design** (source of truth for layout, copy and states): canvas row **Demo 3 · Traffic charts**,
https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy. Sources in the repo:
[Traffic.dc.html](../design/canvas/Traffic.dc.html) (exchange),
[TrafficBuyer.dc.html](../design/canvas/TrafficBuyer.dc.html) (buyer cabinet),
[TrafficBoth.dc.html](../design/canvas/TrafficBoth.dc.html) (company on both sides; the seller-only cabinet
is the same section without the side switch). Where this spec and the design differ, the spec wins and says so.

## Goals and non-goals

- Goal: a traffic funnel, an hour × weekday heatmap, a country and device breakdown, and, for the exchange only,
  margin and concentration over 12 months.
- Goal: the exchange sees them for the whole exchange, one company's side or one account manager. A buyer or
  seller sees them in its cabinet for its own side. A company on both sides switches between its two sides.
- Goal: the demo data makes every chart readable. Existing golden snapshots stay unchanged.
- Non-goal: viewability, conversions, campaigns, creatives, deals.
- Non-goal: changing any existing metric formula, report, default filter or golden snapshot.
- Non-goal: export of the traffic charts.
- Non-goal: any time zone other than UTC, the one the statistics are stored in.
- Non-goal: the "What changed vs last year" spec that sits on the same old branch.

## User stories

- As the exchange, I want to see where a company's traffic drops between request and click, so that I know
  whether to fix the integration, the price floor or the demand.
- As the exchange, I want to see on which hours and weekdays we earn, so that I plan maintenance and campaigns
  away from the peak.
- As the exchange, I want to see our margin and the share of our five largest buyers and sellers by month, so
  that I see whether we are becoming dependent on a few companies.
- As the exchange, I want to see net profit and impressions by country and device, so that I know which
  markets carry the business.
- As a buyer, I want to see my funnel and my spend by hour, country and device, so that I can tune bids and
  targeting.
- As a seller, I want to see my fill and my revenue by hour, country and device, so that I know which of my
  traffic sells.
- As a company on both sides, I want to switch between my seller and buyer traffic, so that I read one side at
  a time.

## Acceptance criteria (EARS)

### Where the charts are

- **AC-1.** WHEN the exchange opens the new screen "Traffic", the screen SHALL show, for the selected period
  and the whole exchange: the funnel (AC-8), the heatmap (AC-12), countries and devices (AC-16), and margin and
  concentration (AC-20). _(observable: story `Screens/Exchange/Traffic`; UI check)_
- **AC-2.** The exchange header nav SHALL list "Traffic" after "ARPC" and mark it as current on that screen.
  _(observable: unit test of the exchange header; story)_
- **AC-3.** The "Traffic" filters SHALL be: Period; "Company and side" (all companies, or one company as a buyer
  or as a seller, so a company on both sides is listed twice); Account manager; and Measure ("Net profit" |
  "Impressions"). Each filter SHALL have an info tooltip that says what it changes. _(observable: story; UI check)_
- **AC-4.** WHEN the exchange picks a company and side or an account manager, the funnel, heatmap and countries
  and devices SHALL count only that company's side or that manager's accounts, and margin and concentration
  SHALL stay exchange-wide and say so in their lead. _(observable: backend feature test; story)_
- **AC-5.** The company panel on the exchange Totals screen SHALL link to "Traffic" with that company and side
  selected and the same period. _(observable: unit test of the link; UI check: click from the panel)_
- **AC-6.** WHEN a buyer or a seller opens its cabinet, the cabinet SHALL show a section "Your traffic" under
  "Month by month", with the funnel, heatmap and countries and devices of its own side for the cabinet's
  period, a measure switch ("Your spend" for a buyer, "Your revenue" for a seller, | "Impressions"), and the
  note "Only your own traffic. You never see what the other side paid, the exchange margin or other companies."
  It SHALL NOT show margin and concentration. The cabinet's existing hero, 12-month chart and "Month by month"
  SHALL stay unchanged. _(observable: cabinet stories; backend access test; screenshot baselines of existing
  cabinet stories unchanged above the new section)_
- **AC-7.** WHEN a company on both sides opens its cabinet, "Your traffic" SHALL have a side switch "As a
  seller" | "As a buyer", with "As a seller" selected first, and show one side at a time in that side's colour
  (seller saffron, buyer ultramarine). _(observable: Both cabinet story with a play that switches sides; UI check)_

### Funnel

- **AC-8.** The funnel SHALL list the steps of the side shown. Each step SHALL show its count, a bar and rate
  against the step before, its rate against the first step, and its change:
  - whole exchange: Requests → Bids → Wins → Impressions → Clicks;
  - buyer side: Bid requests sent to you (exchange: "to it") → Your bids ("Its bids") → Wins → Impressions → Clicks;
  - seller side: Requests you sent ("from it") → Bids you received ("it received") → Impressions → Clicks.
    A seller never sees a Wins step.

  The first step's rate SHALL read "first step". _(observable: unit test of the step lists per side; story)_
- **AC-9.** Every rate SHALL be weighted, Σ numerator ÷ Σ denominator over the period and filters, never an
  average of rates. IF a denominator is 0, THEN the rate SHALL show "—", never 0% or an error.
  _(observable: unit test on a fixture with a zero step)_
- **AC-10.** Each step's change SHALL compare it with the previous period of the same length: percentage
  points for a rate, with ▲ / ▼ and the period it compares with in the card's lead ("Change against Jun – Aug
  2026"). IF the previous period has no traffic for the side shown, THEN the change SHALL read "New".
  A drop of more than 1 pp SHALL use the loss colour together with the ▼ arrow, as in the design.
  _(observable: unit test; story with a new seller)_
- **AC-11.** One sentence under the funnel SHALL name the key rate of the side and its change:
  - exchange: the step whose rate moved most, in pp;
  - buyer: win rate (wins ÷ bids) and render rate (impressions ÷ wins);
  - seller: fill rate (impressions ÷ requests), in words such as "of every 100 requests you send, about 8
    become a paid impression".

  The frontend builds the sentence from API fields; the API returns no copy. _(observable: unit test of the
  sentence builder; story)_

### Hour × weekday heatmap

- **AC-12.** The heatmap SHALL be a 7 × 24 grid, Monday to Sunday by hours 00–23 in UTC, of the selected
  measure. The money measure is net profit for the exchange, own spend for a buyer and own revenue for a seller.
  The other measure is impressions. The lead SHALL say "Average per day of each weekday, <period>. Hours in UTC."
  _(observable: unit test of the grid; story)_
- **AC-13.** Each cell SHALL be Σ measure of that weekday and hour ÷ the number of that weekday in the period,
  so a period with five Mondays and four Sundays compares fairly. A weekday the period does not contain SHALL
  show as empty with a sentence, not as zero. _(observable: unit test with a 30-day and a 5-day period)_
- **AC-14.** Cells SHALL be shaded in one hue of the side's colour, ink for the exchange. IF a net-profit cell is
  below 0, THEN that cell SHALL use the loss colour and its readout SHALL say "Loss". The legend SHALL show the
  minimum and maximum. _(observable: story with a loss-making hour; unit test of the scale)_
- **AC-15.** Every cell SHALL be readable on hover and on keyboard focus in a live readout ("Thursday,
  21:00–22:00: $221 net profit per day"). A sentence under the grid SHALL name the peak cell and the weakest
  cell. _(observable: story play test with keyboard focus; axe)_

### Countries and devices

- **AC-16.** Two ranked bar lists SHALL show the heatmap's measure: by country (the 8 largest, then "Other (N
  countries)" when there are more than 8) and by device type (every type with traffic). Each row SHALL show the
  amount, its share of the total and the change of that share in pp against the previous period ("New" when it
  had none). _(observable: unit test; story)_
- **AC-17.** The bars of each list SHALL add up to the total of the measure for the same period and filters,
  and the lead SHALL state that total ("Bars add up to $268.4K"). _(observable: backend test: Σ countries = Σ
  devices = total; reconciliation on the seed against `platform-statistics` for the same period)_
- **AC-18.** Device types SHALL be labelled from a reference list with the OpenRTB 2.5 names (1 Mobile / tablet,
  2 Desktop, 3 Connected TV, 4 Phone, 5 Tablet, 6 Connected device, 7 Set-top box), never as a number. IF a code
  has no name, THEN it SHALL read "Other device (<code>)". _(observable: contract test of the reference list;
  unit test)_
- **AC-19.** Countries SHALL be labelled from the existing `countries` reference list. IF a code has no label,
  THEN the code itself SHALL be shown. _(observable: unit test)_

### Margin and concentration (exchange only)

- **AC-20.** The card SHALL show two line charts over the 12 months that end with the selected period's last
  month, with the selected months shaded:
  - the registry metric `margin` by month, labelled "Margin" with an info tooltip that explains it in words
    (not the design's "1 − sold ÷ bought");
  - the share of the 5 largest buyers in "bought from us" and of the 5 largest sellers in "sold to us", by month.

  _(observable: unit test; story)_
- **AC-21.** The monthly margin SHALL equal the margin of the by-company report for the same month with no
  company filter. _(observable: reconciliation test on the seed)_
- **AC-22.** The 5 largest SHALL be chosen per month by company, each side separately, ties broken by the lower
  company id. The card SHALL name the 5 largest buyers of the last full month in its sentence. IF a side has
  fewer than 5 companies in a month, THEN its share SHALL be 100%. _(observable: unit test with a tie)_

### Common

- **AC-23.** The parameters of "Traffic" (period, company, side, manager, measure) and the cabinet's traffic
  parameters (side for a company on both sides, measure) SHALL be in the URL. Opening the URL SHALL reproduce the
  screen, limited to what the opener's persona may see. _(observable: URL-state unit tests)_
- **AC-24.** Every traffic chart SHALL have loading, empty ("No traffic in <period> for <company> as a
  <side>."), error and partial-month states. A partial month SHALL name the days it covers, and its changes SHALL
  compare the same number of days of the previous period. _(observable: stories `· loading`, `· empty`,
  `· error`, `· partial`)_
- **AC-25.** Every chart SHALL have `role="img"` or `role="table"` with an `aria-label` that states its point,
  and a "Show as table" toggle that shows the same numbers. _(observable: axe in `make ui-tests`; story play)_
- **AC-26.** IF a buyer or seller sends a company, side or manager parameter, or a side it does not own, THEN
  the API SHALL answer 422 and return no data. The scope SHALL come from the actor. _(observable: backend access
  test per persona)_
- **AC-27.** The traffic response for a buyer or seller SHALL NOT contain net profit, margin, concentration,
  other companies or the other side's money, in any field. _(observable: backend test that scans the buyer and
  seller responses for forbidden keys and values)_

### Data

- **AC-28.** `wins` SHALL become a registry metric (count, summed, visible to everyone, like `bids`). The funnel
  rates SHALL be built from registry metrics only. _(observable: `MetricParityTest`; unit test of the registry)_
- **AC-29.** WHEN the demo data is generated (`make fresh`, several slices a day), it SHALL:
  - give wins of at least the slice's impressions and at most its bids, so impressions ÷ wins (render rate) is
    90–98%;
  - give each seller traffic from 2–5 countries, its home country the largest;
  - use more than 8 countries across the exchange, so "Other" appears;
  - keep the daily curve with an evening peak and the weekend days about 20% lower (both exist in the seed
    today);
  - fill every heatmap cell of the whole exchange over the last three full months;
  - use a device mix with Connected TV, Phone, Desktop and Mobile / tablet;
  - keep the money of a pair's day equal to the sum of its slices.

  _(observable: `Database` suite test on a seed with slices; UI check of the charts on demo data)_
- **AC-30.** The golden-test seed (one row a day) SHALL NOT change, and every existing golden snapshot SHALL pass
  without `golden-update`. _(observable: `make golden`)_

## Numbers

- **Existing numbers: none change.** No formula, aggregation or default filter of an existing report changes.
  Margin, bought, sold, net profit, impressions, clicks, bids and requests come from the metric registry as they
  are. Margin is the registry's `margin`, with the history-table variant where the registry already uses it.
- **New metric:** `wins` (Σ wins), same visibility as `bids` (AC-28).
- **New aggregations** (product decision of this spec):
  - win rate = Σ wins ÷ Σ bids
  - render rate = Σ impressions ÷ Σ wins
  - fill rate = Σ impressions ÷ Σ requests
  - step rate = Σ step ÷ Σ step before
  - heatmap cell = Σ measure ÷ number of that weekday in the period
  - share = Σ row ÷ Σ total
  - top-5 share = Σ of the 5 largest companies ÷ the side's total, per month
- **Default filters:** "Traffic" and "Your traffic" send no `profit > 0` filter. Every traffic counts, including
  loss-making companies. This is a new report, so no existing default changes.
- **Money per persona:** the exchange sees `netProfit`, a buyer `dspSpend` and a seller `sspSpend`, as the
  registry defines them. "No-pay" inventory counts as $0, as today.
- **Known caveat, accepted:** `requests` is stored per seller–buyer pair. The exchange's "Requests" step is the
  sum of requests sent to buyers, not unique requests from sellers. The funnel labels say so in their
  wording.
- **Golden snapshots:** none of the existing ones change (AC-30). New snapshots on the golden seed: traffic for
  the exchange, for one buyer, for one seller, and for the exchange with one company's side selected.
- **Demo data changes** (AC-29). Demo data is not a contract; the golden seed is.

## Edge cases

- A company on both sides (BrightBid) → the exchange picks the side (AC-3); its cabinet switches sides (AC-7).
- A new seller that started mid-period → previous period empty: change reads "New" (AC-10). The 12-month lines
  are exchange-wide, so they have no gap.
- A lost company → its funnel shows the period's numbers, and the heatmap is lower after its last deal.
  Accepted: no special state.
- Zero bids, wins or requests → "—" (AC-9).
- A period shorter than a week → missing weekdays are empty with a sentence (AC-13).
- A loss-making hour in net profit → loss colour and "Loss" (AC-14).
- Fewer than 9 countries → no "Other" row (AC-16). Fewer than 5 companies on a side → 100% (AC-22).
- An unknown device or country code → fallback label (AC-18, AC-19).
- Account manager filter with a company on both sides that has a different manager on each side → only the
  accounts of that manager count (AC-4).
- A renamed company → identified by id; the name is a label.
- A partial current month in the period → partial state, equal-length comparison (AC-24).
- A buyer or seller who edits the URL to add company, side or manager → 422 (AC-26).
- ClickHouse or a dictionary failing → error state (AC-24); the dictionaries that do not exist in this sandbox
  (`sa_deviceType` and others) are not used: device labels come from the reference list (AC-18).

## Access

| Chart | Exchange | Buyer | Seller | Both sides |
|---|---|---|---|---|
| Funnel | all, a company's side, or a manager | own buyer side, with Wins | own seller side, no Wins | own side, switched |
| Heatmap | net profit or impressions | own spend or impressions | own revenue or impressions | the side's measure |
| Countries and devices | net profit or impressions | own spend or impressions | own revenue or impressions | the side's measure |
| Margin and concentration | yes | never | never | never |

- The scope of a buyer or seller comes from the actor, never from a request parameter (ACC-02, AC-26).
- Net profit, margin, top-5 shares and names, other companies and the other side's money never reach a buyer or
  seller in a response, tooltip, aria-label or URL (ACC-03, AC-27).
- Inference check: a seller sees the bids received on its traffic as a count only, never bid prices or which
  buyers bid. A buyer sees the bid requests sent to it, never which seller they came from.
- Capabilities (ACC-04) only hide the "Traffic" nav item and the section; the server enforces access.

## Contracts

New report `traffic`, with its own response shape like `company-changes`. The OpenAPI contract is written first,
in the same slice as the code.

- **Request:**
  - `period` (from, to);
  - `measure` (`money` | `impressions`);
  - exchange only, optional: `companyId` + `side` (`buyer` | `seller`) together, and `managerId`;
  - a company on both sides: `side`.
- **Response:**
  - `side` (`exchange` | `buyer` | `seller`);
  - `period` and `previousPeriod`;
  - `partial`: the days covered, or null;
  - `funnel`: the side's steps (`requests`, `bids`, `wins`, `impressions`, `clicks`, only those of the side),
    each with current and previous counts;
  - `heatmap`: 7 × 24 values of the measure, plus the number of days of each weekday;
  - `countries` and `devices`: code, value, previous value, plus `other` with its count and value;
  - `total` and `previousTotal` of the measure;
  - `concentration`, exchange only and absent otherwise: per month `margin`, `top5BuyerShare` and
    `top5SellerShare`, plus the ids and names of the 5 largest buyers of the last full month.
- **New reference list** `device-types`: code → OpenRTB 2.5 name. The existing `countries` list gives country
  labels.
- The client computes rates, shares and changes from the sums for display only. They are weighted ratios of
  fields in the same response, not formulas over stored data. The API returns no copy.

## Open questions

None. Decided 2026-12-03 (person):

- The heatmap uses one hue plus loss colour (AC-14).
- Margin is the registry metric (AC-20, AC-21).
- The demo data is enriched, and the golden seed is untouched (AC-29, AC-30).
- This is one spec for all personas.

Carried over from v1:

- Manager filter on "Traffic" (AC-3).
- OpenRTB 2.5 device names (AC-18).
- One feature, not two.
