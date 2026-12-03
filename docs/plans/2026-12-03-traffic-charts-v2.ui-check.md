# UI check: 2026-12-03-traffic-charts-v2 on 48110b5

Stack: this worktree's own compose project `exchange-traffic-v2` (app at http://localhost:23080, not 8080), after
`make fresh` on 2026-12-03 (demo data with L1's slices: 16 countries, 4 device types, all 24 hours, wins >
impressions). Browser: Playwright MCP, Chrome, 1440×900. Screenshots: `docs/plans/2026-12-03-traffic-charts-v2.ui-check/`
(evidence, not committed).

Deviations from the plan's scenarios:
- **Apex Demand.** The demo seed has no company named Apex Demand (it is a mock and story name). Its demand
  account belongs to a company that also sells, so as a buyer it opens the both-sided cabinet.
- **Substitutes.** UC2 uses Kinetic Video Ads as the buyer and UC5 uses Kinetic Video Ads, a buyer-only company.

| # | AC | Persona | Route | Result | What I saw |
|---|----|---------|-------|--------|------------|
| UC1 | AC-1, AC-2 | Exchange | `/finance/financialreport/traffic` | pass | Nav: Financial report, Financial overview, Profit by, ARPC, **Traffic** (current). Four cards, Sep–Nov 2026. Funnel: Requests 8.67B, Bids 1.4B, Wins 658.68M, Impressions 619.02M, Clicks 1.53M. Heatmap 7 × 24, peak Fri 22:00 $230/day. Countries: 8 + "Other (6 countries)", bars add up to $263.6K. Devices: 4. Margin 27.8–30.1 % over Dec 2025 – Nov 2026. |
| UC2 | AC-3, AC-4 | Exchange | `…/traffic?company=18&side=buyer`, then `?manager=1` | pass | **Kinetic Video Ads as a buyer:** funnel steps "Bid requests sent to it 1.98B", "Its bids 315.54M", Wins, Impressions, Clicks. Heatmap, countries and devices change (bars $68.9K). Margin card unchanged, lead "Whole exchange, whatever company or account manager is picked above". **Company + manager** (`&manager=1`): empty state "No traffic … for Kinetic Video Ads as a buyer" (the filters combine; Olivia Carter does not manage it), margin card stays. **Manager alone:** "Traffic of the accounts of Olivia Carter", Requests 361.95M, bars $10.4K. |
| UC3 | AC-5 | Exchange | Totals → BrightBid panel → "Traffic as a seller" | pass | The panel shows "Traffic as a buyer" (`?company=2&side=buyer`) and "Traffic as a seller" (`?company=2&side=seller`). The click opens Traffic with "BrightBid · as a seller", Sep–Nov 2026 (the Totals period). Funnel: 4 seller steps, no Wins. |
| UC4 | AC-12, AC-23 | Exchange | `…/traffic?company=2&side=seller&measure=impressions`, reloaded | pass | Measure "Impressions" pressed after the reload. Titles: "Impressions by hour and weekday / by country / by device". Country and device bars add up to 216.1M = the funnel's Impressions. |
| UC5 | AC-6 | Buyer · Kinetic Video Ads | `/cabinet/purchases` | pass | "Your traffic" under "Month by month". Measure "Your spend" \| "Impressions". Note "Only your own traffic. You never see what the other side paid, the exchange margin or other companies." Funnel with Wins (1.98B → 315.54M → 146.99M → 138.14M → 340K), the same numbers as the exchange's view of this company. No margin or concentration card. Every `/api/v1` call 200. |
| UC6 | AC-6, AC-8, AC-10 | Seller · StreamNest TV | `/cabinet/sales` | pass | Funnel: Requests you sent 1.13B, Bids you received 187.07M, Impressions 83.01M, Clicks 197K. No Wins step. Every change reads "New". Lead "Nothing to compare with in Jun–Aug 2026". 3 countries. |
| UC7 | AC-7 | Both · BrightBid | `/cabinet`, then `/cabinet?side=buyer` | pass | **Seller side** ("As a seller" pressed first): saffron bars and heatmap, "Your revenue", 4 steps, the same numbers as the exchange's BrightBid-as-seller. **"As a buyer"**: URL `?side=buyer`, ultramarine, "Your spend", Wins step (889.18M → 138.16M → 67.09M → 63.11M → 156K), bars $130.3K = BrightBid's "bought from us" on Totals. |
| UC8 | AC-26 | Buyer · Kinetic Video Ads | `/cabinet/purchases?companyId=2&company=2&side=seller&manager=1` | pass | **UI:** the cabinet ignores the added params; same own numbers, and `POST /reports/traffic` 200 without them. **API with the buyer's headers:** 200 response keys are side, period, previousPeriod, partial, funnel, heatmap, countries, other, devices, total, previousTotal; no concentration, netProfit, margin or sspSpend. With `companyId: 2, side: seller`: **422**, errors keyed `companyId` and `side`. |
| UC9 | AC-15 | Exchange | `/finance/financialreport/traffic`, Tab into the heatmap | pass | Tab from the heatmap's "Show as table" lands in the grid; ArrowRight moves. The focused cell and the aria-live readout both read "Monday, 01:00–02:00: $145 net profit per day". |
| UC10 | AC-29 | Exchange | `/finance/financialreport/traffic` | pass | Render rate (Impressions ÷ Wins) 94.0 %, below 100 %. "Other (6 countries)" row (14 countries with traffic). Sellers trade in several countries: BrightBid 5, StreamNest TV 3. 4 device types. |

Console: no errors on the Traffic screen or in the cabinets. Layout: no horizontal overflow at 1440 px
(`scrollWidth` 1440).

Observations, not failures of this change:
- **Pre-existing:** opening BrightBid's panel on Totals logs `[Vue warn] Duplicate keys detected: 'e2-2' / 'e2-3'`
  in `CompanyTable.vue:88`. The endpoint row key is `e${row.id}-${e.id}` without the side, so a both-sided
  company's buyer and seller endpoints with the same id collide. `CompanyTable` is unchanged in this branch.
- **Copy nit:** "Other (1 countries)" when one country is folded (seen for Kinetic Video Ads and for Olivia
  Carter's accounts).

Verdict: pass

## Recheck after review round 1 fixes (1b17333)

| # | AC | Persona | Route | Result | What I saw |
|---|----|---------|-------|--------|------------|
| UC1 | AC-22 | Exchange | `/finance/financialreport/traffic` | pass | "In Nov 2026 the 5 largest buyers brought 85.5% … (Vertex Sports, Kinetic Video Ads, BlueOrbit Media, BrightBid, Ion Performance)": five named, no company-less wording needed on the demo seed |
| UC2 | AC-3 | Exchange | same, "Company and side" opened | pass | 28 unique options ("All companies" + company · side), none with "null"; no console error |

Verdict: pass
