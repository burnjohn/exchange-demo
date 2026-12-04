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
  and `lastDealOn` the last day of the last active month: the canvas has months only.
- **Traffic** (`traffic.mjs`, called by `generate.mjs`; spec 2026-12-03-traffic-charts-v2). The requests are written
  in `traffic.mjs` itself (no store builder exists yet): the screens' stores must build exactly these
  (`{ period: {from, to}, measure, companyId?, side?, managerId? }`) or the mock transport answers 404. Cases with two
  files are `.1` money and `.2` impressions. Choices:
  - Previous period = the previous whole months (`compFrom`/`compTo`, Jun 1 – Aug 31 for Sep–Nov: 92 days against 91),
    as the other fixtures; only the partial month is cut to the same days (Dec 1–3 against Nov 1–3).
  - `response.side` is the funnel's side: `exchange` for the whole exchange and a manager, the company's side when the
    exchange picks `companyId` + `side`.
  - Apex Demand as seen by the exchange has net profit $52.9K (its row in `exchange-companies`), not the canvas's $62.8K;
    its funnel is the canvas's, and the country and device shares are the buyer cabinet's. Its cabinet spend is $231.4K
    and impressions 98.2M (as the cabinet fixtures). StreamNest TV's cabinet has impressions 23.7M (its months) and
    revenue $48.0K; a funnel of 308M requests gives the canvas's 7.7 % fill. BrightBid's impressions are the canvas's
    (96.6M bought, 29.4M sold), not the cabinet's assumed-CPM months.
  - The canvas buyer list has 7 countries and "Other (4)"; the spec wants 8 rows, so Netherlands is split out of it.
  - The monthly margin of the 12-month card is (bought − sold) ÷ bought of `exchange-months` (28.58 % in Nov 2026), not
    the canvas line (28.3 %), so it equals the by-company number (AC-21). The top-5 shares are the canvas's; Dec 2026
    is 74.2 / 51.8. The concentration card is the same in every exchange fixture (exchange-wide, AC-4).
  - The funnel changes are the canvas's step changes in pp; the canvas sentences are not copied (the client builds them),
    so BrightBid-as-seller shows the canvas's step changes, which do not add up to its sentence "fill ▲ 0.3 pp".
  - Manager 1 owns the companies that moved in Sep–Nov (see Managers): its money is their net profit, its funnel a
    share of the exchange's with slightly different rates.
  - `traffic-empty`: Kiwi Local as a seller (company id 114 = 100 + its `ssp_companies` id), never activated.
  - `traffic-partial.1` is Dec 1–3 (the plan and the canvas); `.2` is Dec 1–2 because the stories' clock is 2026-12-02.
  - `traffic-loss-hour`: NorthPeak News as a seller, Sunday 05:00 UTC −$1,560 over 13 Sundays (Lumen Apps' total is
    negative in Sep–Nov, and the card's 12 months need months before the series for an earlier period).
  - `traffic-many-countries`: Jun–Nov 2026, "Other (23)"; Monday 27 days, the others 26.
  - The heatmap values are SUMS over the period (the client divides by `daysPerWeekday`) and add up to `total`; the
    shape is the canvas's formula, whole dollars or impressions distributed by largest remainder.
  - `reference-device-types.json` is `{ report: 'reference/device-types', request: {}, response: [{code, name}] }`.
  - The transport also has `reference(name)`, the mock of `GET /reference/{name}`: `device-types` from that fixture,
    `countries` from `countries.js` (ISO-3 codes; not a fixture file, the contract test wants integer codes). The app
    reads reference lists with `getReference`; a stores' `useReferenceSource()` picks `transport.reference` when the
    provided transport has it (Storybook, tests), so every story shows names for every actor.
  - The mock transport gives a buyer or seller 422 for `companyId`, `managerId`, or a `side` of a one-sided company;
    `empty` and `no-data` zero every count, list and cell and keep the concentration card.
- **Sparklines of endpoints** (`endpoints-*-months`): dimensions `endpointId` + `dateMonth`, metric `netProfit`; the
  company's monthly shape fitted so Sep–Nov and Jun–Aug add up to the endpoint row.
- **Both cabinet, sold − bought** (`both-brightbid-net`): `netBoughtSold` alone, totals with comparison and 12
  months; one fixture answers the cabinet run as buyer or as seller.
