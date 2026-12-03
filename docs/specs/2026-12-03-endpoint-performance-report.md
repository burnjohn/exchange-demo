---
id: SPEC-2026-12-03-endpoint-performance-report
status: approved
date: 2026-12-03
requirements: [RPT-01, RPT-02, ACC-02, ACC-03, EXP-01]
supersedes: none
---

# Spec: Endpoint performance report

## Problem and why

Every report today stops at the company. But a company trades through several endpoints (an SSP endpoint per
region or format, a DSP endpoint per seat), and the questions people bring to account managers are about
endpoints: "our video endpoint dropped, is it the price or the volume?", "which of our seats pays the most per
thousand?". Today the only way to answer is `platform-statistics` with `sspId` / `dspId`, which is exchange-only,
has no endpoint names, no Total row and nothing for the exchange's own earnings per impression.

Sellers and buyers ask for the same view in their cabinet: their own endpoints with volume, spend and price.

## Goals and non-goals

- Goal: a named report `endpoint-performance` with one row per endpoint of one side over the period, and a Total
  row over all rows.
- Goal: the same report in the seller and buyer cabinets, limited to the actor's own endpoints and own-side
  columns.
- Goal: a new exchange metric `marginEcpm`: what the exchange keeps per 1,000 impressions.
- Goal: filter by company (exchange), search by endpoint name, order by any column, export with the Total row.
- Non-goal: the frontend screen (a separate change; the API is ready for it).
- Non-goal: a period pivot or comparison; the report covers one period as a whole.
- Non-goal: changing any existing metric, report or golden snapshot.

## User stories

- As the exchange, I want endpoint rows with spend, profit, margin and margin per 1,000 impressions, so that I can
  see which endpoints earn us money and which only move volume.
- As the exchange, I want to narrow the report to one company, so that an account manager can review a client's
  endpoints before a call.
- As a seller, I want my supply endpoints with impressions, revenue and my eCPM, so that I can compare my
  inventory.
- As a buyer, I want my demand endpoints with impressions, spend and the eCPM I paid, so that I can compare my
  seats.

## Acceptance criteria (EARS)

- **AC-1.** WHEN the report is requested with the supply dimensions (`sspId`, `sspName`) or the demand dimensions
  (`dspId`, `dspName`), the system SHALL return one row per endpoint of that side that had impressions or spend in
  the period. _(observable: `EndpointPerformanceTest`)_
- **AC-2.** IF a request names endpoints of both sides, or no endpoint dimension at all, THEN the system SHALL
  answer 422 with an error on `dimensions`. _(observable: feature test)_
- **AC-3.** The metric `marginEcpm` SHALL be defined once, in `MetricRegistry`, as
  `(dspSpend − sspSpend) / impressions × 1000` over the registry measures (so the pass-through and unpaid-inventory
  rules apply exactly as in `profit` and `impressions`), and SHALL give the same number on every statistics table
  that can compute it. A request that combines it with any other metric of the report SHALL never answer 500.
  _(observable: `MetricParityTest` covers it like every registry metric)_
- **AC-4.** For a seller, the rows, the Total row and the export SHALL contain only the seller's own supply
  endpoints and only `sspId`, `sspName`, `impressions`, `clicks`, `ctr`, `sspSpend`, `ecpmSsp`; for a buyer only
  their own demand endpoints and `dspId`, `dspName`, `impressions`, `clicks`, `ctr`, `dspSpend`, `ecpm`. Asking for
  anything else is 422. Neither ever receives the other side's spend or price, `profit`, `margin` or `marginEcpm`,
  in any part of the response. _(observable: feature test as seller and buyer)_
- **AC-5.** WHEN the exchange filters by `companyId`, the system SHALL return the endpoints of the accounts that
  belong to that company on the side of the rows, resolved by id. A renamed company, a company whose label
  differs from its account names, and a company linked across both sides SHALL give the same rows as before the
  rename or the link. A company with no account on that side SHALL give no rows. _(observable: feature test with a
  renamed and a linked company)_
- **AC-6.** WHEN a request filters `sspName` or `dspName` with `LIKE`, the system SHALL keep the endpoints whose
  name contains the value, in any letter case. The value SHALL be bound as a parameter and never become part of
  the SQL text; any characters, including quotes, are valid search text. _(observable: feature test)_
- **AC-7.** The Total row SHALL be returned in `totals`, cover every row of the result (not only the current page),
  and be computed as follows: counts and money are the sums of the rows; `ctr`, `ecpm`, `ecpmSsp`, `margin` and
  `marginEcpm` are computed from those sums (for example Total margin = Σ profit / Σ dspSpend × 100), never as an
  average of the row values. _(observable: unit test with endpoints of different size)_
- **AC-8.** WHEN `orderField` is a dimension or metric of the request, the rows SHALL be ordered by it in
  `orderDirection`, ties by endpoint name; without one, by the spend of the rows' side, largest first.
  _(observable: feature and unit test)_
- **AC-9.** The export SHALL contain the rows of the same request on screen and the Total row last, under the same
  access rules. _(observable: feature test)_

## Numbers

One new metric, `marginEcpm` (exchange only, money per 1,000 impressions), defined in the registry. No existing
formula, aggregation, default filter or golden snapshot changes.

## Edge cases

- An endpoint with neither impressions nor spend in the period → not listed (AC-1).
- A filter matching nothing → `data` is empty and `totals` is null.
- `companyId` of a company that does not exist → no rows (AC-5).
- Search text with `%`, `_` or a quote → matched literally (AC-6).
- Unpaid inventory and pass-through endpoints → counted by the registry measures, as everywhere (AC-3).

## Access

| | Exchange | Seller | Buyer |
|---|---|---|---|
| Rows | endpoints of every company, either side | own supply endpoints | own demand endpoints |
| Columns | all report metrics | impressions, clicks, ctr, sspSpend, ecpmSsp | impressions, clicks, ctr, dspSpend, ecpm |
| `companyId` filter | yes | 422 | 422 |
| Name search | both sides | `sspName` | `dspName` |

The scope comes from the actor, never from a filter. Profit, margin, `marginEcpm` and the other side's spend
never reach a seller or a buyer: not in `data`, not in `totals`, not in the export.

## Contracts

- `POST /api/v1/reports/endpoint-performance` and `/export`: the existing report request body.
- Response: the paginator envelope plus `totals` (object or null), with the same keys as a row; the name
  dimension holds `Total`, the id dimension is null. `total` stays the row count.
- `backend/api/openapi.yaml`: `endpoint-performance` in the report names, `totals` in `ReportPage`.

## Open questions

- None. The frontend screen gets its own spec.
