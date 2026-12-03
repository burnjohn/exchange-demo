---
status: accepted
date: 2026-12-02
spec: ../specs/2026-12-02-migration-to-target-architecture.md
---

# API contract (v1)

The machine-readable contract is [`backend/api/openapi.yaml`](../../backend/api/openapi.yaml); this page explains it.
If the two disagree, the YAML wins and this page is a bug. The frontend talks to the backend only through this API,
and contract tests check every response against the YAML.

Base path: `/api/v1`. There are no other routes.

## Who is asking: the actor

Every report, export, reference and company request runs on behalf of an **actor** (persona + company).

| Header | Values | Meaning |
|---|---|---|
| `X-Persona` | `exchange`, `buyer`, `seller` | The persona the request acts as |
| `X-Company-Id` | integer | The company of a buyer or seller. Ignored for `exchange` |

Rules:

- The headers are honoured only while `DEMO_PERSONA_SWITCHER=true`. When it is `false` they are ignored and the
  request gets **401**. A future sign-in replaces the switcher without changing the contract.
- No actor (no header, unknown persona, buyer or seller without a known company) gives **401**.
- For buyer and seller the server limits every query to the actor's company, whatever the filters say. Profit,
  net profit, margin, share, the other side's prices, managers, regions and endpoints are never returned, neither
  in a response nor in an export. A request that asks for them gets **422**.
- `GET /me` returns the actor and the capabilities the UI may use to hide elements. Capabilities are a
  convenience; the server enforces access on every request.

## Endpoints

| Method and path | Purpose | Personas |
|---|---|---|
| `POST /reports/{name}` | Run a named report | all (scoped) |
| `POST /reports/{name}/export` | The same report as CSV or XLSX | all (scoped) |
| `POST /reports/company-changes` | What changed vs the previous period | exchange (buyer and seller: 403) |
| `POST /reports/traffic` | Traffic charts: funnel, hour by weekday, countries and devices; concentration | all (scoped; concentration: exchange) |
| `GET /me` | Current actor, company with its sides, capabilities, whether the switcher is on | all |
| `GET /reference/{name}` | Lists for filter controls | all (company and manager lists: exchange) |
| `GET /companies/links` | Confirmed company links | exchange |
| `POST /companies/links` | Confirm a supply + demand account pair (stores author and date) | exchange |
| `GET /companies/link-suggestions` | Pairs with similar normalized names | exchange |

Report names: `financial-overview`, `profit-by`, `arpc`, `platform-statistics`, `by-company`. Reference names:
`ssp-companies`, `dsp-companies`, `ssp-integration-types`, `dsp-integration-types`, `managers`, `countries`,
`country-groups`, `company-statuses`, `company-potentials`, `device-types`. An unknown name gives **404**. The company
endpoints and `company-changes` answer **403** to buyer and seller (the one status beyond 401 and 422 that the spec did not name).
`by-company`, `company-changes` and `traffic` have their own request schema in the YAML (concrete paths; they win over `/reports/{name}`).

## Report request

One JSON body for both `/reports/{name}` and `/reports/{name}/export` (the export adds `format`: `csv` or `xlsx`).

| Field | Notes |
|---|---|
| `dateFrom`, `dateTo` | `YYYY-MM-DD`, optionally with a time |
| `dateFromComparison`, `dateToComparison`, `comparison` | Optional comparison period |
| `dimensions` | Names from the report definition (`dateMonth`, `dspCompanyName`, ...) |
| `metrics` | Names from the metric registry that the report allows (`sspSpend`, `netProfit`, ...) |
| `filters` | `[{name, operator, value}]`. `name` is an allow-listed filter of the report; this replaces the legacy free-form `field`. `value` is always bound as a parameter |
| `dateGroup` | `day`, `week`, `month`, `year`, `history` or null (`by-company`: `day`, `week`, `month` or null) |
| `orderField`, `orderDirection`, `page`, `perPage`, `cacheMinutes` | As before |

The client never sends a column expression. The legacy `columns` list is split into `dimensions` and `metrics`.
`profit > 0` stays a normal filter that the frontend sends (`{name: "profit", operator: ">", value: 0}`).

## Report response

The body has the **same shape as the legacy endpoints** (Laravel paginator envelope: `current_page`, `data`,
`first_page_url`, `from`, `last_page`, `last_page_url`, `links`, `next_page_url`, `path`, `per_page`, `prev_page_url`,
`to`, `total`). It is the shape pinned by `tests/Golden/snapshots/*.json`, so a named report on equivalent
parameters returns the same bytes as before. Rows in `data` are objects keyed by dimension and metric name; with
several periods the metrics are pivoted as `<period>__<metric>` (for example `2026-36__sspSpend`). Some counters are
strings, as in legacy. Totals are weighted: percentages are computed from sums.

## Errors

| Status | When | Body |
|---|---|---|
| 401 | No actor, or the switcher is off | `{"message": "..."}` |
| 403 | Buyer or seller calls an exchange-only company endpoint or `company-changes` | `{"message": "..."}` |
| 404 | Unknown report or reference name | `{"message": "..."}` |
| 422 | Unknown or forbidden dimension, metric, filter, date group, value; or a metric no table can produce | `{"message": "...", "errors": {"metrics.2": ["..."]}}` |

The error keys are request field paths. A request is never answered with 500 because a metric does not fit the
chosen statistics table.

## The `by-company` report

One row per company, from per-account sums (a company is its accounts linked by id). Request schema:
`ByCompanyRequest` in the YAML; the lists below are the whole allow-list, anything else is **422** (never stripped).

| Part | Names |
|---|---|
| `dimensions` | `dateMonth`, `dateWeek`, `date`, `companyId`, `companyName`, `companySides` (`buyer`, `seller` or `buyer,seller`), `side`, `endpointId`, `endpointSide`, `endpointRegion`, `endpointProtocol`, `counterpartCompanyId`, `counterpartCompanyName` |
| `metrics` | `sspSpend` (sold), `dspSpend` (bought), `profit` (gross), `netProfit`, `netProfitDeduction` (= `profit` − `netProfit`), `margin`, `netBoughtSold` (= `dspSpend` − `sspSpend`), `impressions`, `ecpmDsp`, `ecpmSsp` |
| `filters` | `netProfit` (`> 0` hides loss-making companies), `accountManagerId`, `companyId`, `side` |
| `dateGroup` | `day`, `week`, `month` or null |
| `comparison` | With the previous period of the same length every row also has `<metric>Comparison` |

The names `sold`, `bought` and `sides` of the first version are gone; they now give 422.

- **No dimension** = the Total over all deals. It ignores the loss-making filter; margin and every ratio in it come
  from sums.
- **A side the company does not have** is `null`, never 0.
- **Periods:** with a date dimension the metrics are pivoted as `<period>__<metric>`; `week` periods are ISO weeks `YYYY-WW` (`2026-36`).
- **Cabinets (buyer, seller):** the company comes from the actor, never from the request. A buyer may ask only
  `dspSpend`, `impressions`, `ecpmDsp`, a seller only `sspSpend`, `impressions`, `ecpmSsp`, with no dimension or
  `dateMonth` and no filters. Everything else is 422, and none of it is ever in a response or an export. A
  both-sided company (`/me` → `company.sides` has both) may also ask its own `netBoughtSold`.
- **Exports** call `/reports/by-company/export` with the same request and give the same rows and columns.

## The `company-changes` report

`POST /reports/company-changes`, exchange only (buyer and seller get **403**). It compares every company's net
profit with its own value in the previous period and lists what moved. No formula of its own: both windows come from
the `by-company` per-account sums.

| Request field | Notes |
|---|---|
| `period` | `{from, to}`, `YYYY-MM-DD` |
| `compare` | `previous` (the only value): the previous period of the same length; cut to the same number of days when the period ends today |
| `manager` | Optional account manager id; limits the list and the counts |
| `kind` | Optional: `loss`, `stopped`, `dropped`, `new`, `grew`; limits `items`, not `counts` |

| Response field | Notes |
|---|---|
| `previousPeriod` | `{from, to, hasData}`; `hasData` is false when the previous period has no deals (then only `new` and `loss` appear) |
| `counts` | Items per kind: `loss`, `stopped`, `dropped`, `new`, `grew` |
| `items` | `companyId`, `name`, `sides`, `kind`, `netProfit`, `netProfitPrevious`, `bought`, `boughtPrevious`, `sold`, `soldPrevious`, and `firstDealOn` (`new`) or `lastDealOn` (`stopped`) |

`dropped` and `grew` need a change of at least 3 % **and** $1,000. Order: kind (`loss`, `stopped`, `dropped`, `new`,
`grew`), then the absolute change in dollars, largest first, then company name. The response carries no copy: the
sentence of an item is built by the client from its fields.

## The `traffic` report

`POST /reports/traffic`, for every persona, scoped by the actor. It returns the numbers behind four charts for one
side of the exchange and for the previous period of the same length. It carries sums and counts only: the client
divides them into rates, shares, per-day averages and changes for display and builds every sentence (the API returns
no copy). A buyer or seller that sends `companyId`, `managerId` or a `side` it does not own gets **422**.

| Request field | Notes |
|---|---|
| `period` | `{from, to}`, `YYYY-MM-DD` |
| `measure` | `money` (net profit for the exchange, own spend `dspSpend` for a buyer, own revenue `sspSpend` for a seller) or `impressions` |
| `companyId` + `side` | Exchange only, together: one company's side (`buyer` or `seller`) |
| `managerId` | Exchange only: only that manager's accounts count |
| `side` | A company on both sides only: the side of its own traffic. A one-sided buyer or seller sends none |

| Response field | Notes |
|---|---|
| `side` | The side whose funnel this is: `exchange` (whole exchange or a manager), else `buyer` or `seller` (for the exchange: the selected company's side) |
| `period`, `previousPeriod` | `{from, to}`; `previousPeriod` also has `hasData`, false when the side has no traffic then (the client shows "New") |
| `partial` | `{from, to, days}` when the period ends today, else null; `previousPeriod` is cut to the same days |
| `funnel` | The side's steps in order, each `{step, count, previous}`. Exchange and buyer: `requests`, `bids`, `wins`, `impressions`, `clicks`. Seller: no `wins` |
| `heatmap` | `values`: 7 weekdays (Monday first) of 24 hours (UTC), each the **sum** of the measure over the period; `daysPerWeekday`: how many of each weekday the period has. The client divides |
| `countries`, `other` | The 8 largest, each `{code, value, previous}` (ISO-3); `other` is `{count, value, previous}` or null |
| `devices` | Every type with traffic, `{code, value, previous}`; `code` is an OpenRTB 2.5 device type, labelled from `GET /reference/device-types` |
| `total`, `previousTotal` | The measure; the heatmap, `countries` + `other` and `devices` each add up to `total` |
| `concentration` | **Exchange only; the key is absent (not null) for a buyer or seller.** Always the whole exchange. `months`: 12 months ending with the period's last month, each `{month, margin, top5BuyerShare, top5SellerShare}` (percent; `margin` is the registry metric); `top5BuyersMonth` and `top5Buyers` (`{companyId, name}`) name the 5 largest buyers of the last full month, ties by the lower company id |

A buyer or seller response has no net profit, margin, concentration, other companies or other-side money in any
field, and a seller's funnel has no `wins` step. A seller sees bids as a count only, a buyer sees requests as a count
only. `GET /reference/device-types` is a list of `{code, name}` (1 Mobile / tablet, 2 Desktop, 3 Connected TV,
4 Phone, 5 Tablet, 6 Connected device, 7 Set-top box); a code missing from it reads "Other device (<code>)".
