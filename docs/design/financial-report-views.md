---
status: draft
date: 2026-12-02
method: .claude/skills/product-designer/SKILL.md
scenarios: UC-01, UC-02, UC-03, UC-07, UC-08, UC-09, UC-10, UC-11, UC-12, UC-15, UC-16
requirements: RPT-03, RPT-04, RPT-05, CMP-03, CMP-04, ACC-03, UI-02, UI-03, NFR-06
---

# Financial report views: exchange, buyer, seller

> What the financial report shows, to whom, and how, replacing today's pivot of ~6 metrics × every period
> (about 90 columns for a year by day, 72 for a year by month). Content and structure only: the visual style comes
> later from `ui-ux-pro-max` and `docs/design/design-system.md`. **All numbers below are mock**, sized from the
> seed (`StatisticsSeeder`: high-priority buyer ≈ $2,500/day, margin 18–38%); company names come from
> `ReferenceDataSeeder`. Default period in all examples: **Sep–Nov 2026, by month** (UC-01 says "last 3 months").

## What the client asked (quotes, from the call)

- Managers: *"об'єднайте нам цей фінансіал репорт. Щоб тут одна компанія і на ній плюсувалося-мінусувало все"*:
  one row per real company, with what it sold and what it bought added and subtracted on that row.
- Cabinets: *"мають свій кабінет невеликий буквально подивитися свої цифри… і побачити якийсь невеликий графік
  динаміки… продажі чи купівля залежно від сторони"*: a small cabinet, own numbers, a small dynamics chart.
- *"ДСП-компанії бачать тільки те, за скільки вони купили. ССП-компанії бачать тільки те, за скільки вони
  продали. Різниця бачимо тільки ми"*: buyers see what they bought for, sellers what they sold for; only the
  exchange sees the difference. Nobody else may see the price the traffic was bought at or resold at.

## 1. Frame: question → number → comparison

| Persona | Question | Number that answers it | Compared with |
|---|---|---|---|
| Exchange (finance) | How much did we earn this period, and is it growing? | Exchange net profit | Previous period of the same length; monthly trend |
| Exchange (finance) | Are we keeping our cut? | Margin % (weighted) | Previous period, in percentage points |
| Exchange (AM, BizDev) | Which companies bring the money, and which dropped? | Net profit per company, ranked | Each company's previous period (Δ %), its own 12-month shape |
| Exchange (AM) | How much do we earn from BrightBid as a whole, buyer and seller? (UC-03) | Sold, bought, net (bought − sold), net profit on one row | The same company's previous period |
| Exchange (finance) | Do the books reconcile? (DEMO-AC-4) | Σ sold, Σ bought in the Total row | Total seller payout / buyer spend of *by seller* / *by buyer* |
| Buyer | How much did I spend through the exchange, and is it growing? (UC-08) | You bought | Previous period; monthly columns |
| Buyer | What did I get for it? | Impressions bought, average CPM paid | Previous period |
| Seller | How much did I earn from the exchange, and is it growing? (UC-09) | You sold | Previous period; monthly columns |
| Seller | How much traffic and at what price? | Impressions sold, average CPM earned | Previous period |
| Company on both sides | Overall, did we sell more than we bought? (UC-10) | Sold − bought | Previous period; monthly sold vs bought |

Cut for lack of a question in these screens: Average column (it divides by "months with profit > 0", see §2),
Gross profit % and Net profit % as today labelled (they are period-over-period growth, see §2), Share % in the
*by company* view (undefined until open question Q1 is answered). Questions with no number yet: "what will I be
invoiced?" (Q4, Q5) and "which companies are new or lost?" (UC-16, later).

## 2. Number inventory

Formulas are from the metric registry (`backend/src/Domain/Reporting`) and the removed `Modules/Statistic/Models/PlatformStatistics.php` `$mappedColumns` and
`Transformers/StatisticGroupedByDateTransformer.php`. Shorthand used below:

- `P_dsp` = `has([7504, 8562, 8563, 1891], dspId) AND NOT has([2598, 8299, 8300], sspId)` (pass-through buyers),
- `P_ssp` = `has([2598, 8299, 8300], sspId)` (pass-through sellers),
- `buyerSpend(row)` = `IF(P_dsp, sspSpend, dspSpend)`, `sellerPayout(row)` = `multiIf(inventoryId = 'nopay', 0, P_ssp, dspSpend, sspSpend)`.

A company **C** has a supply account (seller endpoints `sspId ∈ S(C)`), a demand account (buyer endpoints
`dspId ∈ D(C)`) or both (CMP-02).

| Label (persona's words) | Definition (one line) | Formula / source | Unit | Total and aggregation | Visible to |
|---|---|---|---|---|---|
| **Sold to us** (exchange) / **You sold** (seller) | What the exchange owes C for traffic C sold through it | `Σ sellerPayout` where `sspId ∈ S(C)` (`sspSpend` column) | USD | Sum over periods; Total row = Σ rows = total seller payout | Exchange; seller: own |
| **Bought from us** (exchange) / **You bought** (buyer) | What C owes the exchange for traffic C bought | `Σ buyerSpend` where `dspId ∈ D(C)` (`dspSpend` column) | USD | Sum; Total row = Σ rows = total buyer spend | Exchange; buyer: own |
| **Net (bought − sold)** (exchange) | How much more C paid us than we paid C; positive = C is a net payer | Bought(C) − Sold(C) | USD, signed | Sum per period; **Total row: not shown** (Σ over all companies = gross profit, which reads as a second profit number) | Exchange |
| **Sold − bought** (company on both sides) | The same difference seen by C; positive = C sold more than it bought | Sold(C) − Bought(C) | USD, signed | Sum over periods | Exchange; the company itself (UC-10) `[NEEDS CLARIFICATION: Q2]` |
| **Exchange net profit** (KPI, Total) | What the exchange earned after buyer revenue share and SWYM deals | `netProfit` = `Σ(buyerSpend × (100 − revshare)/100 − sellerPayout) − Σ_swym(dspSpend × swymMargin/100)` | USD | Computed **once over all rows of the filter**, never Σ of company rows (see next line) | Exchange only |
| **Net profit from C** (company row) | Exchange net profit on impressions where C was the buyer, plus where C was the seller | `netProfit` where `dspId ∈ D(C)` **+** `netProfit` where `sspId ∈ S(C)` | USD | Rows **overlap**: an impression between two listed companies counts in both rows, so Σ rows ≠ exchange net profit `[NEEDS CLARIFICATION: Q1]` | Exchange only |
| … on its purchases / … on its sales | The two parts of the line above, shown in the detail panel | as above, per side | USD | per side | Exchange only |
| **Gross profit** | Buyer spend minus seller payout, before revshare and SWYM | `profit` = `Σ buyerSpend − Σ sellerPayout` | USD | Sum; on demand only | Exchange only |
| **Margin** | Share of buyer spend the exchange keeps | Glossary: `Σ profit / Σ dspSpend × 100`. Code has three variants: transformer `marginAverage` = `profitTotal / dspSpendTotal` (gross); SQL `margin` = `(gross + SWYM margin) / dspSpend` (adds SWYM, while `netProfit` subtracts it); Total row = **average of row margins** (bug) `[NEEDS CLARIFICATION: Q3]` | % | Weighted: Σ profit ÷ Σ bought, recomputed for Total, never averaged | Exchange only |
| **Δ vs previous period** | Change against the period of the same length just before | `(cur − prev) / prev × 100`; prev = 0 → show **"New"**, not "+100%" (the transformer writes 100) | %, pp for margin | Per row from that row's sums; Total from totals | Per number's own class |
| **Impressions** (bought / sold) | Paid impressions in the period | `impressions` = `Σ IF(inventoryId = 'nopay', 0, impressions)` | count | Sum | Exchange; buyer/seller: own `[NEEDS CLARIFICATION: Q7]` |
| **Average CPM you paid** (buyer) | Price per 1,000 impressions the buyer paid | `ecpmDsp` = `Σ buyerSpend / Σ impressions × 1000` | USD | Weighted from sums, never averaged | Exchange; buyer: own `[Q7]` |
| **Average CPM you earned** (seller) | Price per 1,000 impressions the seller got | `ecpmSsp` (seller payout ÷ impressions × 1000) | USD | Weighted from sums | Exchange; seller: own `[Q7]` |
| ~~Gross profit % / Net profit %~~ | **Today these are period-over-period growth of profit**, not a percentage of spend (transformer lines 85–95), labelled "%" in the table | — | % | — | Renamed "Δ vs previous period" above; the old label is dropped |
| ~~Average~~ | Today `metricTotal ÷ number of periods with profit > 0`, not ÷ all periods | transformer line ~103 | USD | — | Cut (no question); if kept, rename "Average per active month" |
| ~~Share %~~ | Company profit ÷ Σ company profit | transformer `shareAverage` | % | — | Cut from *by company* until Q1; stays in *by buyer* / *by seller* |

**The four words, defined once for a company on both sides (BrightBid, mock, Sep–Nov 2026):**

- **Sold** = what we owe BrightBid for its traffic: **$61,200**.
- **Bought** = what BrightBid owes us for traffic it bought: **$228,400**.
- **Balance** = the difference of the two, *not* a settlement amount (billing is out of scope, Q4). The exchange
  reads it as **Net (bought − sold) = +$167,200** ("BrightBid paid us $167.2K more than we paid it"); BrightBid
  reads the same fact as **Sold − bought = −$167,200** ("You bought $167.2K more than you sold"). The formula
  is in the label on both sides, so the opposite signs never need explaining.
- **Exchange profit from this company** = **$69,800 net**: $50,300 on its purchases + $19,500 on its sales. It is
  *not* the balance; it is computed from the other side's prices on each impression and never leaves the
  exchange view.

## 3. Visibility check

Classes from `personas.md`: **E** = exchange only, **O** = own side (the actor's company), **B** = both own
sides (company on both sides).

| Number | Exchange report | Buyer cabinet | Seller cabinet | Both-sided cabinet |
|---|---|---|---|---|
| Sold, impressions sold, CPM earned | all companies | ✗ | own (O) | own (B) |
| Bought, impressions bought, CPM paid | all companies | own (O) | ✗ | own (B) |
| Sold − bought | ✓ | ✗ | ✗ | own (B) `[Q2]` |
| Net profit, gross profit, margin, share, profit split | ✓ (E) | ✗ | ✗ | ✗ |
| Counterparts, other companies, rank, exchange totals | ✓ | ✗ | ✗ | ✗ |

**Inference leaks checked** (two visible numbers that let someone compute a hidden one):

1. **Self-trade.** If BrightBid sells traffic that BrightBid itself buys back, both prices of the same impressions
   belong to one actor. Aggregated over all its trading this reveals nothing exact, but any breakdown by
   counterpart, site or deal in a cabinet would show "bought from myself at X, sold to the exchange at Y", which
   is our margin. **Rule: cabinets never break numbers down by counterpart.** Whether self-trade exists is Q8.
2. **Pass-through buyers.** For `dspId ∈ [7504, 8562, 8563, 1891]` the code sets buyer spend = `sspSpend`, so such
   a buyer's "You bought" *is* the seller's price. If these ids are real external buyers, their cabinet leaks
   seller prices (zero margin is visible by construction). Q6.
3. **CPM pairs.** A buyer's CPM and a seller's CPM on the same inventory reveal the margin only if two companies
   share their numbers with each other; the product cannot prevent that. A both-sided company sees its CPM paid
   and its CPM earned, but on different impressions (except self-trade, item 1), so no margin follows. Safe.
4. **Exchange totals in cabinets.** "Your share of the exchange", rank, or "average buyer" would let a company
   multiply back to exchange volume. **Rule: no peer or total benchmarks in cabinets.**
5. **The balance in the exchange Total row.** Σ net (bought − sold) over all companies = gross profit. Not a leak
   (exchange only), but a second, unlabelled profit number: hidden from Total (§2).
6. **Transport.** Cabinet URLs carry period and granularity only; the company comes from the actor (ACC-02).
   Exports carry exactly the cabinet's columns (EXP-01). Tooltips in cabinets contain no exchange-class numbers.

## 4. Concepts for the exchange report

All three keep the same filter row (report type, period, group by, manager, "Show loss-making" with its PDR default,
Copy link, Export) and the same KPI row: **Exchange net profit** (hero), **Bought from us**, **Sold to us**,
**Margin**, each with Δ vs the previous period in words ("▲ 6.8% vs Jun–Aug"). They differ in how companies × sides ×
time are laid out.

### Concept A: Ledger with detail panel (the draft, corrected)

Best for: "who brings the money, and how does BrightBid look as one business?" (UC-03).

```
┌ Filters: [by Company|by Buyer|by Seller|by Region]  Sep–Nov 2026 ▾  Month ▾  AM ▾  ☑ Show loss-making  ⧉ ⤓ ┐
├ NET PROFIT $268.4K ▲6.8% │ BOUGHT FROM US $1.31M ▲5.2% │ SOLD TO US $0.94M ▲4.9% │ MARGIN 28.5% ▼0.3 pp ┤
├──────────────────────────────────────────────────────────────┬────────────────────────────┤
│ Companies (24) · one row per company      [Totals|By period] │ BrightBid            [×]   │
│ Company        Sides  Sold to us Bought  Net(b−s) Net profit Δ    12 mo │ Buyer “BrightBid” + Seller │
│ Apex Demand    B        —      $231.4K +231.4K  $52.9K  ▲6.1% ▁▂▃▄▅▆ │ “Bright Bid Inc.”          │
│ BrightBid      B S   $61.2K   $228.4K +167.2K  $69.8K  ▲9.4% ▂▃▃▄▅▇ │ Sold $61.2K Bought $228.4K │
│ Falcon Progr.  B        —      $219.0K +219.0K  $49.1K  ▲3.0% ▃▃▄▄▅▅ │ Net +$167.2K               │
│ BlueOrbit Med. S     $190.6K      —    −190.6K  $47.6K  ▼1.2% ▅▅▄▄▄▄ │ Profit $69.8K = 50.3 + 19.5│
│ StreamNest TV  S      $48.0K      —     −48.0K  $11.9K   New   ____▃▆ │ ── Sold vs bought, monthly │
│ Lumen Apps     S      $14.1K      —     −14.1K  −$0.6K ▼ Loss  ▅▄▃▂▁▁ │  ▇▇▇ ▇▇▇ ▇▇▇  bought ↑     │
│ …                                                             │ ─────────────── 0          │
│ Total (24)          $938.7K  $1,312.9K   —     $268.4K ▲6.8%        │  ▃▃▃ ▃▃▃ ▄▄▄  sold ↓       │
│ Rows overlap: a deal between two listed companies counts in both │ Month Sold Bought Net Profit│
│ rows, so row profits add up to more than Total.                  │ Endpoints · Counterparts   │
└──────────────────────────────────────────────────────────────┴────────────────────────────┘
```

- **Table** (UI-02): 8 columns, sticky header and first column, tabular numerals. "Sides" = text badges `B`/`S`
  (Buyer/Seller) with full words in the accessible name. A missing side is "—", never $0. **Net (bought − sold)**
  is shown only when the row has at least one side; it is signed with "+"/"−" and is text-coloured neutral (it is
  not good or bad). Net profit < 0 shows "−$0.6K" plus a "Loss" text badge (colour never alone, NFR-06).
- **Δ column**: net profit vs the previous period, arrow + text; "New" when the previous period is 0; "Lost"
  when the current period is 0 and the previous is not.
- **Sparkline** (12 points, last 12 months, independent of the selected period): monthly **net profit** of the
  row, 2 px line in the de-emphasis hue, the months inside the selected period in the accent hue, a dot on the
  last point, a hairline zero baseline when any month is negative, **each row on its own y-scale** (stated in the
  column header tooltip: "Shape only, each row has its own scale"). No colour for direction; direction is the Δ
  column's job. Accessible name: "BrightBid net profit, Dec 2025 to Nov 2026, low $14.1K in Jan, high $26.0K in Nov".
- **Detail panel** (click a row, UC-15 later extends it): account names and who linked them; three figures
  (Sold, Bought, Net); profit split by side; **mirrored monthly columns**: bought above a zero axis, sold below it,
  one $ axis, ticks at 0 and two round values, legend + direct labels "Bought" and "Sold"; a 5-column month table
  (Month, Sold, Bought, Net, Net profit); links to endpoints and counterparts (exchange only).
- **"By period" toggle**: swaps the table body for Concept B's grid (one metric at a time), keeping filters.

Trade-offs: answers the top question at zero clicks and shows both sides on one row as asked. Time is reduced
to a sparkline; month-by-month numbers live one click away in the panel. The panel takes ~340 px, so at 1280 px
the table is ~900 px wide: enough for 8 columns, not for more.

### Concept B: One-metric period grid (the pivot, tamed)

Best for: finance reconciling months and spotting drops (UC-01, UC-02, UC-16).

```
┌ Filters …  Metric: [Net profit|Bought|Sold|Net (b−s)|Margin]  ┐
├ KPI row (same as A)                                           ┤
│ Company        Sides   Sep      Oct      Nov     Total   Δ    │
│ BrightBid      B S   ░$21.1K  ▒$22.7K  ▓$26.0K  $69.8K ▲9.4%  │
│ Apex Demand    B     ▒$17.0K  ▒$17.5K  ▒$18.4K  $52.9K ▲6.1%  │
│ StreamNest TV  S      $0.9K   ░$4.1K   ▒$6.9K   $11.9K  New   │
│ Lumen Apps     S     ░$0.2K   −$0.3K   −$0.5K   −$0.6K ▼Loss  │
│ Total                $84.9K   $89.0K   $94.5K  $268.4K ▲6.8%  │
└ Shading: Net profit, own column scale; numbers always printed ┘
```

- One metric at a time (segmented control, in the URL). Periods are columns, capped at **13**; above that the
  grid says "28 weeks don't fit. Switch to Month, or narrow the period" with both actions. At 1280 px: 200 px
  name + 13 × 72 px + Total + Δ ≈ 1,250 px.
- Cell shading is secondary (the number is always printed): **sequential** one hue for Sold and Bought,
  **diverging** around 0 with a grey midpoint for Net profit and Net (b − s). Margin cells are plain text
  (ratios do not shade well across companies of different size).
- Total column = Σ periods; Total row = recomputed from the source for profit (overlap rule as in A) and Σ rows
  for Sold and Bought; Margin Total = Σ profit ÷ Σ bought.

Trade-offs: closest to today's mental model and to DEMO-AC-1 parity checks; good for "which month dropped".
Weak on UC-03: the two sides of BrightBid are on different metric tabs, so "plus and minus on one row" needs the
Net (b − s) tab and loses Sold and Bought. Heat colour invites over-reading small differences.

### Concept C: Two-sided butterfly

Best for: "who is a net payer and who is a net payee, and how big are both sides?" (UC-03 visually).

```
│ Company          ◄── Sold to us │ Bought from us ──►   Net profit  Δ    │
│ BrightBid              ███ 61K │ ███████████ 228K     $69.8K  ▲9.4%    │
│ Apex Demand                    │ ███████████ 231K     $52.9K  ▲6.1%    │
│ BlueOrbit Media   █████████ 191K│                      $47.6K  ▼1.2%    │
│ Pixelwave Publ.    ███████ 164K │ ██ 38K               $41.0K  ▲2.2%    │
│                      one $ scale, both directions from the centre axis │
```

- A diverging horizontal bar per company on one shared $ scale: sold extends left, bought right, the net
  shown as a tick on the longer bar and as text. Sorted by net profit. Top 15 + "Other (9)" row.
- Time lives only in the detail panel (same mirrored monthly columns as A).

Trade-offs: the most direct picture of "plus/minus on one row", and both-sided companies stand out at a glance.
But most rows are one-sided (seed: 14 seller and 12 buyer accounts, ≥5 linked after R7), so most bars are
half-empty; exact numbers need hover or extra columns; it is the most custom component to build, and it does not
fit "By period" at all.

### Scoring

Rubric 0–3 (3 best). Scenarios are scored on how directly the default view answers them.

| | A Ledger + panel | B Period grid | C Butterfly |
|---|---|---|---|
| UC-01 earnings by company | 3 | 3 | 2 |
| UC-02 change cut and granularity | 2 (By period mode) | 3 | 1 |
| UC-03 both sides as one row | 3 | 1 | 3 |
| UC-07 loss-making visible | 3 (badge + Δ) | 3 | 2 |
| UC-11/12 export, link | 3 | 3 | 2 (chart exports badly) |
| UC-15/16 drill-down, insights later | 3 (panel is the hook) | 2 | 2 |
| Fits 1280 px without horizontal scroll | yes (8 cols + panel) | yes up to 13 periods | yes |
| Clicks to the top answer | 0 | 0 (1 to switch metric) | 0 visual, 1 for exact numbers |
| Leak risk | low (exchange only) | low | low |
| Build cost | medium (table, sparkline, panel) | low–medium (table + shading) | high (custom chart) |
| Hierarchy | 3 | 2 | 2 |
| Information density | 2 | 3 | 1 |
| Consistency with other tabs | 2 | 3 | 1 |
| Affordance (what's clickable) | 3 (row → panel) | 2 | 2 |
| **Total (rubric rows)** | **35** | **34** | **24** |

### Recommendation

**A as the default, with B as its "By period" mode, and C's idea (two sides from a zero axis) only inside the
detail panel as mirrored monthly columns.** A answers the client's literal request (one row, plus and minus) at
zero clicks; B keeps finance's period view without 90 columns (one metric, ≤13 periods) and preserves parity
checks; the panel shows the two sides over time where there is room for an axis.

What would change it:

- If Q1 is answered "profit counts once, attributed to one side", the Net profit column and Total reconcile and
  Share % can return to the row; nothing else changes.
- If finance says the period view is their daily tool and the company view is occasional, make B the default
  and A the toggle.
- If the business says both-sided companies are the main story (many of them, large net flows), promote C's
  butterfly to a chart above the table, top 10 only.
- If day granularity over months is a real need, B's 13-period cap needs a scrolling grid with a frozen Total,
  which raises build cost.

### States (every concept)

| State | What shows |
|---|---|
| Loading | Filters stay usable; KPI tiles and 8 table rows as skeletons of the final size; text "Loading Sep–Nov 2026…" for screen readers (aria-live polite) |
| Empty (filters) | "No companies match these filters." + buttons "Clear filters" and "Show loss-making" (if it is off) |
| No data for the period | "No statistics for Jan–Mar 2025. Data starts in Oct 2025." + "Use the earliest available period" |
| Partial period | Current month labelled "Dec (to date)" in grid headers, sparkline last point hollow, Δ compares to the same days of the previous period `[Q11]` |
| Partial side | A company with an unlinked second account shows a note in the panel "Seller account not linked yet · Link accounts" (UC-04) |
| Error | role=alert: "Couldn't load the report. Your filters are kept." + "Try again"; last good data stays visible greyed with "Out of date" |
| Forbidden | (buyer/seller hitting an exchange URL) "This report is not available for Buyer · Apex Demand." + "Go to My purchases" |

## 5. Company cabinets

One screen per side, same skeleton, chosen by the actor. Header always shows "Buyer · Apex Demand" (UI-04).
Filters: period (default last 3 full months), group by (Month, Week, Day), Export. No report type, no managers,
no loss toggle.

### Buyer: "My purchases" (Apex Demand, mock)

```
┌ Buyer · Apex Demand                         Sep–Nov 2026 ▾   Month ▾   ⤓ Export ┐
│ YOU BOUGHT                                │ Spend by month, last 12 months     │
│ $231,400                                  │ $90K ┤                       ▇ ▇ ▇  │
│ ▲ 6.1% vs Jun–Aug 2026 ($218,100)         │ $45K ┤ ▅ ▅ ▅ ▆ ▆ ▆ ▆ ▆ ▆ ▆ ▇ ▇ ▇  │
│ Impressions 98.2M ▲4.0% · CPM $2.36 ▲2.0% │   $0 ┼─────────────────────────────│
│ Traffic you bought through the exchange,  │      D J F M A M J J A S O N   │
│ Sep 1 – Nov 30, 2026                      │ Selected period highlighted     │
├───────────────────────────────────────────┴─────────────────────────────────┤
│ Month      You bought   Impressions   CPM     Change vs previous month       │
│ Nov 2026   $79,800      33.6M         $2.38   ▲ 3.2%                          │
│ Oct 2026   $77,300      32.4M         $2.39   ▲ 3.0%                          │
│ Sep 2026   $74,300      32.2M         $2.31   ▲ 1.9%                          │
│ Total      $231,400     98.2M         $2.36                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Hero**: "You bought" for the selected period, ≥48 px, proportional figures; Δ in words and the previous
  value in brackets, so the arrow never stands alone.
- **Supporting** (2): impressions bought and average CPM paid, each with Δ `[Q7]`.
- **The small dynamics chart**: monthly **columns** of "You bought", always the last 12 full months whatever the
  selected period (context), y-axis from **$0** with 3 ticks in compact $ ("$45K"), x-axis month initials with
  the year on January; months inside the selected period in the accent hue, the rest in the de-emphasis hue
  (emphasis, one series, no legend: the title names it); direct value label on the last column only; hover
  tooltip "Oct 2026 · You bought $77,300 · 32.4M impressions". Group by Week or Day turns it into a 2 px line
  (no markers but the last point). The current partial month is excluded from columns and named under the chart
  "December so far: $5,100" `[Q11]`. A "Show as table" link is the text alternative; the SVG has an accessible
  name "Monthly spend, Dec 2025 to Nov 2026, from $61K to $80K, highest in Nov".
- **Table**: Month, You bought, Impressions, CPM, Change vs previous month. Total row: Σ spend, Σ impressions,
  CPM recomputed from sums.
- **Deliberately absent**: seller payout or seller CPM, exchange profit, margin, share, revenue share applied,
  counterparts (sellers, sites, deals), regions and endpoints `[Q7]`, other companies, rank or exchange totals,
  any "average buyer" benchmark, the persona's account manager `[Q7]`.

### Seller: "My sales" (StreamNest TV, mock)

Same skeleton, with: hero **"You sold" $48,000**, "New: you started selling in Oct 2026" instead of a Δ when the
previous period is empty (StreamNest integrated 2 months ago in the seed); supporting **Impressions sold** and
**Average CPM you earned**; chart "Earnings by month" with empty months drawn as a zero baseline and the text
"No sales before Oct 2026" instead of a blank. Absent: what buyers paid, buyer CPM, exchange profit and margin,
buyers, other sellers.

### A company on both sides: "My numbers" (BrightBid, mock)

```
┌ Company · BrightBid (buyer and seller)      Sep–Nov 2026 ▾   Month ▾   ⤓ Export ┐
│ SOLD − BOUGHT                                                                    │
│ −$167,200   You bought $167.2K more than you sold. Jun–Aug: −$151,900            │
│ You sold $61,200 ▲4.1%            │ You bought $228,400 ▲7.9%                    │
│ Sold and bought by month                                                         │
│ $80K ┤ ▇ ▇ ▇ … bought                                                            │
│   $0 ┼──────────────────                                                         │
│ $20K ┤ ▃ ▃ ▃ … sold        (mirrored: bought above, sold below, one $ axis)      │
│ [ My sales ]  [ My purchases ]   ← the two single-side cabinets as tabs          │
└──────────────────────────────────────────────────────────────────────────────────┘
```

- **Hero**: "Sold − bought", with the sentence in words next to it. The formula is in the label so the sign
  needs no legend. `[Q2: may a both-sided company see its own difference? The client said "the difference only we
  see"; personas.md says it sees its own balance.]` If Q2 says no, the hero becomes two equal tiles and the
  difference is removed (both tiles are still allowed).
- **Chart**: mirrored monthly columns, **one $ axis**, bought above and sold below the zero line (same component
  as the exchange detail panel), legend plus direct labels "Bought" and "Sold", hover shows both values and the
  difference for the month. No net line on a second axis.
- **Tabs** "My sales" and "My purchases" open the single-side cabinets above, unchanged.
- **Absent**: everything absent in the single-side cabinets, plus any breakdown that pairs its own purchases with
  its own sales (self-trade leak, §3).

## 6. Explanation copy (exact UI strings)

**Exchange: labels and tooltips**

| Element | Label | Tooltip / footnote |
|---|---|---|
| KPI | Net profit | "What the exchange earned after buyer revenue share and SWYM deals. Net profit = buyer spend × (1 − revenue share) − seller payout − SWYM deduction." |
| KPI | Bought from us | "What buyers owe the exchange for the traffic they bought. Equals total buyer spend." |
| KPI | Sold to us | "What the exchange owes sellers for their traffic. Equals total seller payout. 'No-pay' inventory counts as $0." |
| KPI | Margin | "Share of buyer spend the exchange keeps before revenue share and SWYM. Margin = Σ gross profit ÷ Σ buyer spend, from totals, not an average of rows." `[Q3]` |
| KPI delta | ▲ 6.8% vs Jun–Aug 2026 | "Compared with the 3 months before the selected period." |
| Column | Sides | "B: has a buyer account. S: has a seller account." |
| Column | Net (bought − sold) | "Positive: the company paid us more than we paid it. Negative: we paid it more. This is not profit." |
| Column | Net profit | "Exchange net profit on this company's purchases plus on its sales. A deal between two listed companies counts in both rows." |
| Column | Δ | "Net profit compared with the previous period of the same length. New: no activity before. Lost: no activity now." |
| Column | 12 months | "Net profit by month, Dec 2025 – Nov 2026. Shape only: each row has its own scale." |
| Total row | Total (24 companies) | Footnote: "Rows overlap: a deal between two listed companies counts in both rows, so row profits add up to more than Total. Total is computed once from all deals." |
| Badge | Loss | Screen reader: "Loss-making in this period." |
| Panel | Profit from BrightBid · $69.8K | "$50.3K on its purchases + $19.5K on its sales." |
| Panel | Linked accounts | "Seller account “Bright Bid Inc.” and buyer account “BrightBid”, linked by J. Park on 12 Nov 2026." |

**Cabinets**

| Element | Buyer | Seller | Both-sided |
|---|---|---|---|
| Nav | My purchases | My sales | My numbers |
| Hero label | You bought | You sold | Sold − bought |
| Hero caption | Traffic you bought through the exchange, {period}. | Traffic you sold to the exchange, {period}. | You bought $167.2K more than you sold. / You sold $X more than you bought. |
| Hero tooltip | "Total spend on impressions you bought, {period}." `[Q5]` | "Total earnings for impressions you sold, {period}. Impressions marked no-pay are not included." | "You sold minus you bought, for {period}." |
| Supporting | Impressions · Average CPM you paid ("Spend ÷ impressions × 1,000") | Impressions · Average CPM you earned ("Earnings ÷ impressions × 1,000") | You sold · You bought |
| Chart title | Spend by month | Earnings by month | Sold and bought by month |
| Delta, first period | New: you started buying in {month} | New: you started selling in {month} | — |
| Footnote | Figures update every few minutes. The current month is incomplete. | same | same |
| Empty | No purchases in {period}. Try a longer period. | No sales in {period}. Try a longer period. | No activity in {period}. |

Numbers: compact in tiles and axes ($231.4K, 98.2M), full in tables ($231,400), negative with a true minus "−",
signed net always with "+" or "−", dates "Sep–Nov 2026", currency USD `[Q16]`.

## 7. Open questions for the business

1. **How is profit attributed to a company row?** A deal between BrightBid (buyer) and BlueOrbit (seller) earns
   profit once but appears in both rows; a company trading with itself counts twice in its own row. Options:
   count on both sides (rows overlap, Share % meaningless), split 50/50, or attribute to one side only. *Design
   impact:* whether the Total row equals Σ rows, whether Share % returns, the overlap footnote.
2. **May a both-sided company see its own "sold − bought"?** The client said "the difference only we see";
   `personas.md` and UC-10 say it sees its own balance. We read "the difference" as our margin, but need a yes.
   *Impact:* the both-sided hero (§5).
3. **Which margin is the margin?** Three formulas exist (gross ÷ spend in the transformer; (gross + SWYM) ÷ spend
   in SQL; Total row averages row margins). *Impact:* the Margin KPI and its tooltip.
4. **Is "balance" a settlement amount?** If invoices are netted for both-sided companies, balance must use the
   invoiced amounts (after revenue share, SWYM) and becomes a billing number. *Impact:* label, formula, whether
   it belongs in the cabinet at all.
5. **What does a buyer pay: spend before or after revenue share?** `netProfit` deducts `revenue_share` (0–15% in
   the seed). If the buyer is invoiced net of it, "You bought" must be that number. *Impact:* hero value.
6. **What are the pass-through ids** (`dspId` 7504, 8562, 8563, 1891; `sspId` 2598, 8299, 8300)? For those buyers
   "You bought" equals the seller's price. Internal accounts (hide from cabinets and the company report) or real
   customers? *Impact:* leak §3.2, row list.
7. **What exactly may a buyer and a seller see?** Impressions and CPM (personas say "volume, prices it paid"),
   regions, endpoints, their account manager. *Impact:* supporting numbers and table columns in cabinets.
8. **Does self-trade happen** (a company buying its own traffic)? *Impact:* confirms the "no counterpart
   breakdown in cabinets" rule and Q1.
9. **Default of "Show loss-making"** (UC-07, RPT-04). *Impact:* default ranking, Total, the Lumen Apps row.
10. **Default comparison:** previous period of the same length, or the same period last year? How far back does
    data go (seed: 14 months)? *Impact:* every Δ; the draft's "vs previous 12 months" has no data behind it.
11. **Partial current month:** show "to date" or only full periods; compare to the same days last period? *Impact:*
    chart last column, Δ fairness.
12. **Which manager, status and priority for a both-sided company** (CMP-04)? *Impact:* the AM filter in the
    company report.
13. **Inactive companies:** show companies with zero activity in the period (lost, unactivated) or hide them?
    *Impact:* row count, "Lost" badge, empty states.
14. **Several accounts per side** (e.g. two buyer accounts for one company)? *Impact:* "Sides" badge, panel list.
15. **Is the by-company view the default report** for the exchange, or one of the four report types? *Impact:*
    landing view, KPI row placement.
16. **Currency and rounding** in cabinets: always USD, whole dollars or cents? *Impact:* formats, export.

## 8. How to render

Data comes from named reports (RPT-01); the frontend computes nothing but formats. Field names are indicative.

**Exchange · Financial report, by company (Concept A + B mode)**

| Region | Components | Data needed |
|---|---|---|
| Header | App shell, persona label "Exchange", persona switcher (demo) | actor, capabilities (`GET /api/me`) |
| Filter row | Segmented control (report type), period picker, group-by select, AM select, loss toggle, Copy link, Export | report params from URL |
| KPI row | 4 stat tiles (label, value, delta text, previous value in tooltip); Net profit is the hero size | totals for period and previous period: netProfit, dspSpend, sspSpend, margin |
| Table, Totals mode | ReportTable: sticky header and first column, 8 columns, sortable, Total row set apart, overlap footnote; Sides badge; Loss badge; Sparkline cell | per company: id, name, sides, sold, bought, net, netProfit, netProfitPrev, 12 monthly netProfit values |
| Table, By period mode | Same table with metric segmented control; cells with printed value + sequential or diverging shade; ≤13 period columns; "too many periods" state | per company × period: one metric; Total column; Total row from the server |
| Detail panel | Side panel (~340 px): title, linked accounts line, 3 figures, profit split line, mirrored column chart (one axis), month table, links | one company: accounts, link author/date, per month sold, bought, net, netProfit, profit by side |
| States | Skeleton, empty, no data, error (role=alert), partial, forbidden | status from the request; earliest data date |

**Buyer · My purchases / Seller · My sales**

| Region | Components | Data needed |
|---|---|---|
| Header | Shell with "Buyer · Apex Demand" | actor |
| Filter row | Period picker, group-by select, Export | params from URL (no company param) |
| Hero | Stat tile, hero size: label, value, delta sentence, caption | own spend (or sold) for period and previous period, first active month |
| Supporting | 2 small stat tiles | impressions, CPM (current, previous) |
| Chart | Column chart (line for week/day), zero baseline, emphasis on selected months, last-column label, tooltip, "Show as table" | last 12 full months of own spend (or sold) and impressions; to-date value of current month |
| Table | ReportTable, 5 columns, Total row | per period: spend/sold, impressions, CPM, change vs previous period |

**Company on both sides · My numbers**: hero tile (sold − bought + sentence), 2 tiles (sold, bought), mirrored
column chart (shared with the exchange panel), tabs to the two single-side screens. Data: per month sold and bought
for the actor's company only.

**Shared pieces to build once:** stat tile (hero and small), sparkline cell, column/line chart, mirrored column
chart, side badge, loss badge, state blocks. Charts follow `dataviz`: one axis, zero baseline, legend for ≥2
series plus direct labels, text alternative, colours validated with its script against both themes.

## Draft mockup review (design-preview Main / Buyer / Seller)

Kept: one hero number in cabinets, the Totals / By period toggle, the side detail panel with linked accounts,
Copy link, "Loss" as text, persona in the header. Changed, and why:

- **"Balance = bought − sold"** with a bare label: shows −$968,200 for a seller-only company and +$1.7M in Total
  (which is gross profit). Now "Net (bought − sold)", "—" for missing sides, no Total.
- **Row net profit and Share summing to the total**: rows overlap for both-sided trading, so the Total is not Σ
  rows and Share is undefined (Q1). Share removed from this view, overlap footnote added.
- **Margin per row** with a denominator not on the row (seller-only rows): moved to the KPI and the panel.
- **"vs prev. 12 months"**: needs 24 months of data, the seed has 14; default period changed to UC-01's 3 months.
- **Truncated y-axes**: cabinet bars start at ~$50K and the panel area chart at $18K, both exaggerate growth.
  All columns and areas now start at $0, with axis ticks.
- **Sparkline coloured red below a slope threshold**: colour-only, arbitrary cut-off, unknown scale. Now neutral
  shape with a stated per-row scale; direction moves to the Δ column in text.
- **"All 26 companies"** counts accounts (14 + 12), not companies after linking.
- **Cabinets** lacked volume and price (listed in personas), the both-sided case, the partial month and the
  "New" state; the Change column relied on red/green.
