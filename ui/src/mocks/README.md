# Mocks: contract fixtures and the mock transport

Used only by Storybook (`.storybook/decorators/`) and tests. Components and screens never import this folder
(`tests/boundaries.test.js`).

| File | What |
|---|---|
| `catalog.js` | L0: which fixture cases exist and for which actor (do not edit here) |
| `generate.mjs` | Writes `fixtures/*.json` from the canvas numbers and the seed names, with the stores' own request builders |
| `fixtures/*.json` | `{ report, actor, request, response }`; `response` is an OpenAPI v1 `ReportPage` |
| `fixtures/index.js` | `FIXTURES`, `fixturesOf(caseId)`, `fixture(caseId, n)` |
| `mockTransport.js` | Answers a report call from the fixtures; scenarios for the screen states |

Regenerate after changing the numbers or a request builder in `src/stores/requests.js`:

```
docker compose exec -T ui npx vite-node src/mocks/generate.mjs
docker compose exec -T ui npx vitest run tests/fixtures      # invariants (AC-10), cases (AC-12), access (AC-11)
docker compose run --rm ui-tests contract                         # every fixture against openapi.yaml (AC-9)
```

## Where the numbers come from

- Exchange totals and the 12 months: `Main.dc.html` (`EXB`, `EXS`, `EXP`). Company rows, Δ, profit split,
  endpoint shares and counterpart shares: `Main.dc.html` (`CO`, `EPS`, `SH`). By period: `Period.dc.html`
  (Jun–Nov 2026, compared with Dec 2025–May 2026). Cabinets: `Buyer.dc.html`, `Seller.dc.html`,
  `Both.dc.html` and the visible copy of those canvases ("December so far").
- Company names: `database/seed/ReferenceDataSeeder.php`. "Today" is 2026-12-02 (the stories' fixed clock).

## Decisions (numbers the canvas does not show, or shows inconsistently)

- **Company ids.** The seed has separate `dsp_companies` and `ssp_companies` tables (both start at 1) and no
  linked company yet (R7). In the exchange fixtures `companyId` is the `dsp_companies.id` of a company with a
  buyer account (Apex Demand 1, BrightBid 2, …) and `100 + ssp_companies.id` of a seller-only company
  (BlueOrbit Media 101, StreamNest TV 104, Lumen Apps 108, …). Actor ids are the seed ids the `X-Company-Id`
  header takes today: Buyer · Apex Demand 1, Seller · StreamNest TV 4 (`ssp_companies`), Both · BrightBid 2.
- **24 companies.** The canvas names 11; the other 13 seed companies (all but the unactivated Kiwi Local and
  Lattice Retail Media) share, month by month, what the 11 leave of the exchange's bought and sold, inside
  their seed activity window. So Σ companies = the exchange per month, not only per period. Delta Reach, Ion
  Performance and Bytewise Studio are new; Glide Media Buying and Sunbeam Lifestyle are lost (0 now, > 0 in
  Jun–Aug); Harbor Mobile stops after Sep. Their net profit is 18–25 % of their volume.
- **Monthly company series** follow the canvas `series()` shape and are scaled so Sep–Nov add up to the canvas
  period value and Jun–Aug to the previous value implied by the canvas Δ (`profit ÷ (1 + Δ)`).
- **Margin Δ.** The canvas says "28.5 %, ▼ 0.3 pp", but its own monthly bought and sold give 28.29 % for
  Jun–Aug, so the fixture has `marginComparison` 28.29 (▲ 0.2 pp). The monthly series win because the months
  must add up to the period.
- **Apex Demand impressions and CPM Δ.** The canvas tiles say impressions ▲ 4.0 % and CPM ▲ 2.0 %; the canvas
  months give Jun–Aug 92.4M impressions (▲ 6.3 %) and CPM $2.36 (▼ 0.2 %). The fixtures follow the months.
- **Counterparts.** BrightBid's purchases: top 5 at 26/18/16/10/5 % as on the canvas, "Other" = the 7 other
  active sellers (the seed has no 9 more). Its sales: the canvas shares would leave "Other" at exactly 5 % ×
  5 buyers, tied with the 5th; shares are 25.5/18/16/10/6 % and "Other (5)" 24.5 %. Responses carry every
  counterpart; the store folds rows after the 5th into "Other (n)".
- **Endpoints.** Ids 21–23 (BrightBid) and 41 (StreamNest TV) are invented; regions use the seed codes (`EU`,
  `US_EAST`). Previous-period endpoint profit is the company's, split by the canvas Δ offsets, so endpoints add
  up to the company in both periods.
- **Partial month (Dec 1–2).** Exchange $29,810 bought, $21,290 sold, $6,290 net profit; BrightBid sold $1,400,
  bought $5,200 (Apex $5,100 and StreamNest $2,300 are on the canvas).
- **BrightBid impressions** (not on the canvas) assume CPM $2.10 sold and $2.40 bought.
- **Too many periods:** net profit by day over Sep–Nov 2026 (91 columns); `dateGroup: 'day'` with the
  `dateMonth` dimension, because the contract has no day dimension (R4 renames it with the rest).
- **Missing side** is `null` in the response (`sspSpend` of a buyer-only company), never `0`.
- **Week, filters, What changed (T-22).** `exchange-by-period-week`: net profit totals over 14 weeks (Sep–Nov) and
  27 weeks (Jun–Nov), dimension `dateWeek`, periods `YYYY-WW` (ISO week, `2026-36` = Aug 31–Sep 6): both are over 13
  columns, so the screen shows the guard and asks for the totals only. `exchange-by-period-filtered`: Jun–Nov with
  `netProfit > 0` (loss-making hidden), and with `accountManagerId = 1` (loss-making shown and hidden, and the
  manager's Total, which ignores the toggle). Filter order in the request: `netProfit` first, then the manager.
  The generator builds these requests itself (`withFilters`): a store builder that differs must be matched here.
  The mock transport also leaves a Total (no `companyId` dimension) alone when a `netProfit` filter comes.
- **Managers.** The canvas names none. Fixtures assign them: manager 4 owns the companies that did not move in
  Sep–Nov (so "nothing moved" has a request), the moved ones are shared by managers 1–3 in the order of the table.
- **`company-changes`.** `changes-all` (Sep–Nov against Jun–Aug 2026: 1 loss, 2 stopped, 4 dropped, 4 new, 7 grew),
  `changes-manager` (manager 1), `changes-empty` (manager 4), `changes-no-previous` (Dec 2025–Feb 2026, the series
  starts in Dec 2025, so `hasData: false`). A request with `kind` is answered from the one without it. Kinds follow
  the spec (3 % **and** $1,000; loss-making wins over new). `firstDealOn` is the 3rd–22nd of the first active month
  and `lastDealOn` the last day of the last active month: the canvas has months only. Every response carries
  `compare` (`previous` here).
- **`company-changes`, year ago** (spec 2026-12-03-what-changed-year-ago). `changes-year` (request `compare: year`,
  Sep–Nov 2026): the seed keeps 14 months, so the baseline is covered from 2025-10-01: `coveredFrom`,
  `previousPeriod` Oct 1–Nov 30 2025, and the figures of both windows cover Oct–Nov (both windows cut); every kind
  present. `changes-year-no-data` (Dec 2025–Feb 2026, baseline Dec 2024–Feb 2025): `hasData: false`, only `new`.
  `generate.mjs` writes both: the monthly series has no 2025 months before December, so it derives them from
  `changes-all` with fixed ratios. Do not edit them by hand; the generator rewrites `fixtures/*.json`.
- **Sparklines of endpoints** (`endpoints-*-months`): dimensions `endpointId` + `dateMonth`, metric `netProfit`; the
  company's monthly shape fitted so Sep–Nov and Jun–Aug add up to the endpoint row.
- **Both cabinet, sold − bought** (`both-brightbid-net`): `netBoughtSold` alone, totals with comparison and 12
  months; one fixture answers the cabinet run as buyer or as seller.
