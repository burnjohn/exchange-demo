// L0 contract of the report UI (plan docs/plans/2026-12-02-report-ui-storybook.md).
// The shapes mirror backend/api/openapi.yaml (OpenAPI v1). Executors never change this file; a mismatch is a
// hand-off. Dimension and metric names follow the redesign spec's *Contracts* table; R4 fixes the final names
// and they are renamed here (and in the fixtures) in one edit.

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
 * @property {'day' | 'month' | 'year' | 'history' | null} [dateGroup]   no 'week' in v1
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
 * @property {(name: ReportName, request: ReportRequest, actor: Actor) => Promise<ReportPage>} run
 *   Rejects with a TransportError. The mock transport (stories, tests) and the HTTP transport (after R4–R6)
 *   both implement it; nothing above the data layer knows which one is in use.
 */

/** Report names of the `ReportName` enum that the UI uses. */
export const REPORTS = Object.freeze({
    BY_COMPANY: 'by-company',
});

/** Dimensions of `by-company` used by the screens. */
export const DIMENSIONS = Object.freeze({
    DATE_MONTH: 'dateMonth',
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
 */
export const PERSONA_ALLOWED = Object.freeze({
    buyer: Object.freeze({
        metrics: Object.freeze([METRICS.DSP_SPEND, METRICS.IMPRESSIONS, METRICS.ECPM_DSP]),
        dimensions: Object.freeze([DIMENSIONS.DATE_MONTH]),
    }),
    seller: Object.freeze({
        metrics: Object.freeze([METRICS.SSP_SPEND, METRICS.IMPRESSIONS, METRICS.ECPM_SSP]),
        dimensions: Object.freeze([DIMENSIONS.DATE_MONTH]),
    }),
});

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
