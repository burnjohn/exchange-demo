// L0 contract of the report UI (plans docs/plans/2026-12-02-report-ui-storybook.md and
// docs/plans/2026-12-02-financial-report-redesign.md).
// The shapes mirror backend/api/openapi.yaml (OpenAPI v1). Executors never change this file; a mismatch is a
// hand-off. The names are final (redesign spec *Contracts*): `sspSpend`, `dspSpend`, `companySides`; the first
// version's `sold`, `bought`, `sides` are gone. `tests/contract/names.contract.test.js` keeps this file and the
// YAML in step.

/**
 * @typedef {'exchange' | 'buyer' | 'seller'} Persona
 *   API personas (X-Persona). A company on both sides acts as `buyer` or `seller` per request with its own
 *   company id; the UI calls that cabinet "both" (see UiPersona).
 */

/**
 * @typedef {'exchange' | 'buyer' | 'seller' | 'both'} UiPersona
 *   Who the screen is for. `both` = a company with a buyer and a seller account (BrightBid).
 */

/**
 * @typedef {object} Actor
 * @property {UiPersona} persona
 * @property {{ id: number, name: string } | null} company  null for the exchange
 */

/**
 * @typedef {object} Me  GET /me
 * @property {Persona} persona
 * @property {{ id: number, name: string, sides: Array<'buyer' | 'seller'> } | null} company
 *   null for the exchange. Both entries in `sides` = the UI's `both` cabinet (never derived from a URL).
 * @property {string[]} capabilities
 * @property {boolean} personaSwitcherEnabled
 */

/**
 * @typedef {object} ReportFilter
 * @property {string} name      filter name from the report definition
 * @property {'=' | '!=' | '<' | '<=' | '>' | '>=' | 'LIKE' | 'IN' | 'NOT IN'} operator
 * @property {*} [value]
 */

/**
 * @typedef {object} ReportRequest  body of POST /reports/{name}; `additionalProperties: false` in the YAML
 * @property {string} dateFrom                 'YYYY-MM-DD' or 'YYYY-MM-DD HH:MM:SS'
 * @property {string} dateTo
 * @property {string | null} [dateFromComparison]
 * @property {string | null} [dateToComparison]
 * @property {boolean} [comparison]
 * @property {string[]} dimensions
 * @property {string[]} metrics
 * @property {ReportFilter[]} [filters]
 * @property {'day' | 'week' | 'month' | 'year' | 'history' | null} [dateGroup]   `by-company`: day | week | month | null
 * @property {string | null} [orderField]
 * @property {'asc' | 'desc' | null} [orderDirection]
 * @property {number} [page]
 * @property {number} [perPage]
 * @property {number} [cacheMinutes]
 */

/**
 * @typedef {object} ReportPage  Laravel paginator envelope
 * @property {number} current_page
 * @property {Array<Record<string, string | number | null>>} data
 *   Rows keyed by the requested dimension and metric names. With a date dimension and several periods the
 *   metrics are pivoted as `<period>__<metric>` (e.g. `2026-09__netProfit`). Counters may be strings. With
 *   `comparison: true` the previous-period value of a metric is `<metric>Comparison`.
 * @property {number} per_page
 * @property {number} total
 */

/**
 * @typedef {object} TransportError
 * @property {number} status   401, 403, 404, 422, 500…
 * @property {*} [body]        Error or ValidationError from the YAML
 */

/**
 * @typedef {object} Transport
 * @property {(name: ReportName, request: ReportRequest | CompanyChangesRequest | TrafficRequest, actor: Actor)
 *   => Promise<ReportPage | CompanyChanges | Traffic>} run
 *   Rejects with a TransportError. The mock transport (stories, tests) and the HTTP transport (after R4–R6)
 *   both implement it; nothing above the data layer knows which one is in use.
 */

/** Report names the UI uses: `by-company` (ReportName enum) and `company-changes` (its own concrete path). */
export const REPORTS = Object.freeze({
    BY_COMPANY: 'by-company',
    COMPANY_CHANGES: 'company-changes',
    TRAFFIC: 'traffic',                     // its own concrete path and shapes, like `company-changes`
});

/** `dateGroup` values of `by-company`. `week` periods are `YYYY-Www`, month `YYYY-MM`, day `YYYY-MM-DD`. */
export const DATE_GROUPS = Object.freeze({
    DAY: 'day',
    WEEK: 'week',
    MONTH: 'month',
});

/** Filter names of `by-company` (exchange only). */
export const FILTERS = Object.freeze({
    NET_PROFIT: 'netProfit',                // `> 0` hides loss-making companies
    ACCOUNT_MANAGER_ID: 'accountManagerId',
    COMPANY_ID: 'companyId',
    SIDE: 'side',                           // 'buyer' | 'seller'
});

/** Dimensions of `by-company` used by the screens. */
export const DIMENSIONS = Object.freeze({
    DATE_MONTH: 'dateMonth',
    DATE_WEEK: 'dateWeek',
    DATE: 'date',                           // one column per day
    COMPANY_ID: 'companyId',
    COMPANY_NAME: 'companyName',
    COMPANY_SIDES: 'companySides',          // 'buyer' | 'seller' | 'buyer,seller'
    SIDE: 'side',                           // 'buyer' | 'seller'
    ENDPOINT_ID: 'endpointId',
    ENDPOINT_SIDE: 'endpointSide',
    ENDPOINT_REGION: 'endpointRegion',
    ENDPOINT_PROTOCOL: 'endpointProtocol',
    COUNTERPART_COMPANY_ID: 'counterpartCompanyId',
    COUNTERPART_COMPANY_NAME: 'counterpartCompanyName',
});

/** Metrics of `by-company` used by the screens (existing registry metrics or compositions of them). */
export const METRICS = Object.freeze({
    DSP_SPEND: 'dspSpend',                  // Bought from us / You bought
    SSP_SPEND: 'sspSpend',                  // Sold to us / You sold
    PROFIT: 'profit',                       // Gross profit
    NET_PROFIT: 'netProfit',
    NET_PROFIT_DEDUCTION: 'netProfitDeduction', // Revenue share and SWYM deals
    MARGIN: 'margin',
    NET_BOUGHT_SOLD: 'netBoughtSold',       // Net (bought − sold)
    IMPRESSIONS: 'impressions',
    ECPM_DSP: 'ecpmDsp',                    // Average CPM you paid
    ECPM_SSP: 'ecpmSsp',                    // Average CPM you earned
});

/** Suffix of the previous-period value in a `comparison: true` response. */
export const COMPARISON_SUFFIX = 'Comparison';

/** Separator of pivoted period keys: `<period>__<metric>`. */
export const PERIOD_SEPARATOR = '__';

/**
 * What each API persona may request from `by-company` (redesign spec *Contracts* and *Access*). Anything else
 * is a 422 for buyer and seller; that is how the server enforces AC-31. Exchange may request everything.
 * Buyer and seller send no filter: the company comes from the actor, never from the request.
 */
export const PERSONA_ALLOWED = Object.freeze({
    buyer: Object.freeze({
        metrics: Object.freeze([METRICS.DSP_SPEND, METRICS.IMPRESSIONS, METRICS.ECPM_DSP]),
        dimensions: Object.freeze([DIMENSIONS.DATE_MONTH]),
        filters: Object.freeze([]),
    }),
    seller: Object.freeze({
        metrics: Object.freeze([METRICS.SSP_SPEND, METRICS.IMPRESSIONS, METRICS.ECPM_SSP]),
        dimensions: Object.freeze([DIMENSIONS.DATE_MONTH]),
        filters: Object.freeze([]),
    }),
});

/**
 * What a company with both sides (`Me.company.sides` has `buyer` and `seller`) may request on top of its
 * persona's list, as buyer or as seller: its own sold − bought (redesign A2, AC-25).
 */
export const BOTH_SIDED_EXTRA = Object.freeze({
    metrics: Object.freeze([METRICS.NET_BOUGHT_SOLD]),
});

/**
 * The allow-list of an actor.
 * @param {Persona} persona
 * @param {Array<'buyer' | 'seller'>} [sides]  `Me.company.sides`; both entries add `netBoughtSold`
 * @returns {{ metrics: readonly string[], dimensions: readonly string[], filters: readonly string[] } | null}
 *   null for the exchange (everything)
 */
export function allowedFor(persona, sides = []) {
    const base = PERSONA_ALLOWED[persona];
    if (!base) return null;
    const bothSided = sides.includes('buyer') && sides.includes('seller');
    return bothSided ? { ...base, metrics: [...base.metrics, ...BOTH_SIDED_EXTRA.metrics] } : base;
}

/**
 * Keys that must never appear in any response or fixture for a buyer or seller (spec AC-11; ACC-03):
 * exchange-only metrics and dimensions, plus the other side's metrics per persona.
 */
export const WITHHELD_FROM = Object.freeze({
    common: Object.freeze([
        METRICS.PROFIT, METRICS.NET_PROFIT, METRICS.NET_PROFIT_DEDUCTION, METRICS.MARGIN, METRICS.NET_BOUGHT_SOLD,
        'share', 'revenueShare', 'accountManager', 'accountManagerId', 'region',
        DIMENSIONS.COMPANY_ID, DIMENSIONS.COMPANY_NAME, DIMENSIONS.COMPANY_SIDES,
        DIMENSIONS.ENDPOINT_ID, DIMENSIONS.ENDPOINT_SIDE, DIMENSIONS.ENDPOINT_REGION, DIMENSIONS.ENDPOINT_PROTOCOL,
        DIMENSIONS.COUNTERPART_COMPANY_ID, DIMENSIONS.COUNTERPART_COMPANY_NAME,
    ]),
    buyer: Object.freeze([METRICS.SSP_SPEND, METRICS.ECPM_SSP]),
    seller: Object.freeze([METRICS.DSP_SPEND, METRICS.ECPM_DSP]),
});

/**
 * The keys withheld from an actor: `common` + the other side's, minus what a both-sided company may read.
 * @param {Persona} persona
 * @param {Array<'buyer' | 'seller'>} [sides]
 * @returns {string[]}
 */
export function withheldFor(persona, sides = []) {
    const extra = allowedFor(persona, sides)?.metrics ?? [];
    return [...WITHHELD_FROM.common, ...WITHHELD_FROM[persona]].filter((key) => !extra.includes(key));
}

// What changed (spec 2026-12-03-what-changed): `POST /reports/company-changes`, exchange only (403 otherwise).

/** Kinds of a change, in the order of the list (loss, stopped, dropped, new, grew). */
export const CHANGE_KINDS = Object.freeze({
    LOSS: 'loss',               // Turned loss-making
    STOPPED: 'stopped',         // Stopped trading
    DROPPED: 'dropped',
    NEW: 'new',
    GREW: 'grew',
});

/** The kinds in list order; `counts` has exactly these keys. */
export const CHANGE_KIND_ORDER = Object.freeze([
    CHANGE_KINDS.LOSS, CHANGE_KINDS.STOPPED, CHANGE_KINDS.DROPPED, CHANGE_KINDS.NEW, CHANGE_KINDS.GREW,
]);

/** The only `compare` value for now: the previous period of the same length. */
export const CHANGES_COMPARE_PREVIOUS = 'previous';

/**
 * @typedef {'loss' | 'stopped' | 'dropped' | 'new' | 'grew'} ChangeKind
 */

/**
 * @typedef {object} CompanyChangesRequest  body of POST /reports/company-changes; `additionalProperties: false`
 * @property {{ from: string, to: string }} period   'YYYY-MM-DD'
 * @property {'previous'} [compare]
 * @property {number} [manager]                      account manager id; limits items and counts
 * @property {ChangeKind} [kind]                     limits items, not counts
 */

/**
 * @typedef {object} CompanyChangeItem
 * @property {number} companyId
 * @property {string} name
 * @property {Array<'buyer' | 'seller'>} sides
 * @property {ChangeKind} kind
 * @property {number} netProfit              dollars, this period
 * @property {number} netProfitPrevious      0 for `new`
 * @property {number | null} bought          null when the company has no buyer side
 * @property {number | null} boughtPrevious
 * @property {number | null} sold            null when the company has no seller side
 * @property {number | null} soldPrevious
 * @property {string} [firstDealOn]          'YYYY-MM-DD', `new` only
 * @property {string} [lastDealOn]           'YYYY-MM-DD', `stopped` only
 */

/**
 * @typedef {object} CompanyChanges  response of POST /reports/company-changes (not a paginator envelope)
 * @property {{ from: string, to: string, hasData: boolean }} previousPeriod   cut to the same days when the period ends today
 * @property {Record<ChangeKind, number>} counts
 * @property {CompanyChangeItem[]} items     ordered by the server; the sentence of each is built in the UI from these fields
 */

// View-model gaps closed here (the typedefs live in src/stores/viewModels.js, which this lane does not own;
// the screens' stores adopt these rules):
//  - `MonthPoint.net` (number | null): sold − bought of the month, read from `netBoughtSold`, never computed.
//  - `EndpointRow.sparkline` (number[]): 12 monthly net profit values of the endpoint, from a request with the
//    dimensions `endpointId` + `dateMonth` and the metric `netProfit`, exactly as `CompanyRow.sparkline`.
//  - `StateInfo.dataStartsLabel`: the first month with activity in the 12-month series (e.g. 'Oct 2025'),
//    never a constant.

// Traffic charts (spec 2026-12-03-traffic-charts-v2): `POST /reports/traffic` for every persona, scoped by the actor,
// and the reference list `device-types`.

/** Reference lists the UI reads (`GET /reference/{name}`); `device-types` is `[{ code: number, name: string }]`. */
export const REFERENCES = Object.freeze({
    COUNTRIES: 'countries',                 // [{ code: 'USA', name: 'United States' }]
    DEVICE_TYPES: 'device-types',           // OpenRTB 2.5 names; a code without a name reads "Other device (<code>)"
});

/** `measure` of a traffic request: net profit / own spend / own revenue by persona, or the impression count. */
export const TRAFFIC_MEASURES = Object.freeze({
    MONEY: 'money',
    IMPRESSIONS: 'impressions',
});

/** `side` of a traffic request and response (the response also says `exchange`). */
export const TRAFFIC_SIDES = Object.freeze({
    BUYER: 'buyer',
    SELLER: 'seller',
    EXCHANGE: 'exchange',
});

/** Funnel steps in order; a seller's funnel has no `wins`. */
export const FUNNEL_STEPS = Object.freeze({
    exchange: Object.freeze(['requests', 'bids', 'wins', 'impressions', 'clicks']),
    buyer: Object.freeze(['requests', 'bids', 'wins', 'impressions', 'clicks']),
    seller: Object.freeze(['requests', 'bids', 'impressions', 'clicks']),
});

/** Number of countries listed before "Other". */
export const TRAFFIC_COUNTRY_ROWS = 8;

/**
 * Request fields a persona may send to `traffic`. Anything else from a buyer or seller is 422 and no data: the
 * company comes from the actor. The exchange picks a company's side (`companyId` + `side` together) or a manager.
 */
export const TRAFFIC_FIELDS = Object.freeze({
    exchange: Object.freeze(['period', 'measure', 'companyId', 'side', 'managerId']),
    buyer: Object.freeze(['period', 'measure']),
    seller: Object.freeze(['period', 'measure']),
});

/**
 * The traffic request fields of an actor.
 * @param {Persona} persona
 * @param {Array<'buyer' | 'seller'>} [sides]  `Me.company.sides`; both entries add `side` (the side shown)
 * @returns {readonly string[]}
 */
export function trafficFieldsFor(persona, sides = []) {
    const base = TRAFFIC_FIELDS[persona];
    const bothSided = sides.includes('buyer') && sides.includes('seller');
    return persona !== 'exchange' && bothSided ? [...base, 'side'] : base;
}

/**
 * @typedef {object} TrafficRequest  body of POST /reports/traffic; `additionalProperties: false`
 * @property {{ from: string, to: string }} period    'YYYY-MM-DD'
 * @property {'money' | 'impressions'} measure
 * @property {number} [companyId]                     exchange only, with `side`
 * @property {'buyer' | 'seller'} [side]              exchange (with companyId) or a both-sided company
 * @property {number} [managerId]                     exchange only
 */

/**
 * @typedef {object} TrafficFunnelStep
 * @property {'requests' | 'bids' | 'wins' | 'impressions' | 'clicks'} step
 * @property {number} count
 * @property {number} previous
 */

/**
 * @typedef {object} TrafficBar
 * @property {string | number} code   ISO-3 country, or OpenRTB device type
 * @property {number} value           the measure
 * @property {number} previous
 */

/**
 * @typedef {object} Traffic  response of POST /reports/traffic (not a paginator envelope; no copy)
 * @property {'exchange' | 'buyer' | 'seller'} side
 * @property {{ from: string, to: string }} period
 * @property {{ from: string, to: string, hasData: boolean }} previousPeriod   `hasData` false: show "New"
 * @property {{ from: string, to: string, days: number } | null} partial
 * @property {TrafficFunnelStep[]} funnel
 * @property {{ values: number[][], daysPerWeekday: number[] }} heatmap
 *   `values`: 7 (Monday first) x 24 (UTC hours), the SUM over the period; the client divides by `daysPerWeekday`
 * @property {TrafficBar[]} countries                 the 8 largest
 * @property {{ count: number, value: number, previous: number } | null} other
 * @property {TrafficBar[]} devices
 * @property {number} total
 * @property {number} previousTotal
 * @property {{ months: Array<{ month: string, margin: number, top5BuyerShare: number, top5SellerShare: number }>,
 *   top5BuyersMonth: string, top5Buyers: Array<{ companyId: number, name: string }> }} [concentration]
 *   exchange only; the key is absent for a buyer or seller
 */
