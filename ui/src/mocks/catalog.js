// L0 contract: the fixtures the mock data layer must provide (plan docs/plans/2026-12-02-report-ui-storybook.md).
// Each id is a file `src/mocks/fixtures/<id>.json` shaped as
//   { "report": ReportName, "actor": Actor, "request": ReportRequest, "response": ReportPage }
// L2 writes the files and the requests (stores build the same requests); this list fixes which exist.
// The mock transport picks a fixture whose report, actor and request match the call.
// Executors never change this list; a missing case is a hand-off.

const EXCHANGE = { persona: 'exchange', company: null };

/** @type {Array<{ id: string, actor: import('../api/contract.js').Actor, purpose: string }>} */
export const FIXTURE_CASES = Object.freeze([
    // Exchange, by company, Sep–Nov 2026 (canvas Main)
    { id: 'exchange-totals', actor: EXCHANGE, purpose: 'hero + calculation: totals with comparison' },
    { id: 'exchange-months', actor: EXCHANGE, purpose: '12-month bought / sold / gross / net, Dec 2025–Nov 2026' },
    { id: 'exchange-partial-month', actor: EXCHANGE, purpose: 'current month to date (Dec 2026)' },
    { id: 'exchange-companies', actor: EXCHANGE, purpose: 'company table with comparison, loss-making shown, ≥ 24 companies' },
    { id: 'exchange-sparklines', actor: EXCHANGE, purpose: 'net profit by company and month, 12 months' },
    { id: 'exchange-by-period-month', actor: EXCHANGE, purpose: 'by period, month, each of the 4 metrics, ≤ 13 columns' },
    { id: 'exchange-by-period-too-many', actor: EXCHANGE, purpose: 'by period with > 13 periods (day over a quarter)' },
    { id: 'exchange-by-period-week', actor: EXCHANGE, purpose: 'by period, week: net profit totals over 14 and 27 weeks (> 13, so the guard)' },
    { id: 'exchange-by-period-filtered', actor: EXCHANGE, purpose: 'by period, Jun–Nov: loss-making hidden, and manager 1 with it shown and hidden' },
    { id: 'panel-brightbid', actor: EXCHANGE, purpose: 'panel: both sides, split, months, counterparts top 5 + Other' },
    { id: 'panel-lumen-apps', actor: EXCHANGE, purpose: 'panel: loss-making company' },
    { id: 'endpoints-brightbid', actor: EXCHANGE, purpose: 'drill-down: several endpoints adding up to the company' },
    { id: 'endpoints-one', actor: EXCHANGE, purpose: 'drill-down: a company with one endpoint' },
    { id: 'endpoints-brightbid-months', actor: EXCHANGE, purpose: 'drill-down sparklines: net profit by endpoint and month, 12 months' },
    { id: 'endpoints-one-months', actor: EXCHANGE, purpose: 'drill-down sparklines of a company with one endpoint' },
    { id: 'counterparts-few', actor: EXCHANGE, purpose: 'counterparts: fewer than 5, no Other' },
    // What changed (spec 2026-12-03-what-changed): `company-changes`, exchange only
    { id: 'changes-all', actor: EXCHANGE, purpose: 'Sep–Nov vs Jun–Aug: every kind (loss, stopped, dropped, new, grew); `kind` is derived from it' },
    { id: 'changes-manager', actor: EXCHANGE, purpose: 'the same period for account manager 1' },
    { id: 'changes-empty', actor: EXCHANGE, purpose: 'account manager 4: nothing moved by 3 % and $1,000' },
    { id: 'changes-no-previous', actor: EXCHANGE, purpose: 'Dec 2025–Feb 2026: no data in the previous period, only New (and loss) are listed' },
    // Cabinets (canvas Buyer, Seller, Both)
    { id: 'buyer-apex-totals', actor: { persona: 'buyer', company: { id: 0, name: 'Apex Demand' } }, purpose: 'You bought + impressions + CPM with comparison' },
    { id: 'buyer-apex-months', actor: { persona: 'buyer', company: { id: 0, name: 'Apex Demand' } }, purpose: '12 months + Dec so far' },
    { id: 'seller-streamnest-totals', actor: { persona: 'seller', company: { id: 0, name: 'StreamNest TV' } }, purpose: 'new seller: no previous period' },
    { id: 'seller-streamnest-months', actor: { persona: 'seller', company: { id: 0, name: 'StreamNest TV' } }, purpose: 'first month Oct 2026, empty months before' },
    { id: 'both-brightbid-sold', actor: { persona: 'both', company: { id: 0, name: 'BrightBid' } }, purpose: 'sold side totals + months (run as seller)' },
    { id: 'both-brightbid-net', actor: { persona: 'both', company: { id: 0, name: 'BrightBid' } }, purpose: 'sold − bought (netBoughtSold): totals with comparison + 12 months (run as buyer or seller)' },
    { id: 'both-brightbid-bought', actor: { persona: 'both', company: { id: 0, name: 'BrightBid' } }, purpose: 'bought side totals + months (run as buyer)' },
    // Traffic charts (spec 2026-12-03-traffic-charts-v2): `POST /reports/traffic`, every persona.
    // Cases with two requests are `<id>.1.json` (measure money) and `<id>.2.json` (measure impressions).
    { id: 'traffic-exchange', actor: EXCHANGE, purpose: 'whole exchange, Sep–Nov 2026: five steps, $268.4K net profit, 547M impressions, concentration (12 months)' },
    { id: 'traffic-exchange-company', actor: EXCHANGE, purpose: 'Apex Demand as a buyer (companyId + side): its net profit, buyer funnel, concentration stays exchange-wide' },
    { id: 'traffic-exchange-manager', actor: EXCHANGE, purpose: 'account manager 1 (managerId): the manager\'s companies, side exchange' },
    { id: 'traffic-buyer-apex', actor: { persona: 'buyer', company: { id: 0, name: 'Apex Demand' } }, purpose: 'buyer cabinet: own spend, Wins step, no concentration key' },
    { id: 'traffic-seller-streamnest', actor: { persona: 'seller', company: { id: 0, name: 'StreamNest TV' } }, purpose: 'seller cabinet, new seller: no Wins step, previous period empty ("New")' },
    { id: 'traffic-both-brightbid-seller', actor: { persona: 'both', company: { id: 0, name: 'BrightBid' } }, purpose: 'both-sided cabinet as a seller (request side: seller)' },
    { id: 'traffic-both-brightbid-buyer', actor: { persona: 'both', company: { id: 0, name: 'BrightBid' } }, purpose: 'both-sided cabinet as a buyer (request side: buyer)' },
    { id: 'traffic-empty', actor: EXCHANGE, purpose: 'Kiwi Local as a seller: no traffic, every count 0' },
    { id: 'traffic-partial', actor: EXCHANGE, purpose: 'December so far: .1 is Dec 1–3 (the canvas), .2 is Dec 1–2 (the stories\' clock); weekdays outside it have 0 days' },
    { id: 'traffic-loss-hour', actor: EXCHANGE, purpose: 'NorthPeak News as a seller, Sep–Nov 2026: one net-profit cell (Sunday 05:00) below 0' },
    { id: 'traffic-many-countries', actor: EXCHANGE, purpose: 'Jun–Nov 2026: 8 countries and "Other" of 23' },
    // Reference list: `GET /reference/device-types` (report `reference/device-types`, request `{}`)
    { id: 'reference-device-types', actor: EXCHANGE, purpose: 'OpenRTB 2.5 device type names' },
]);
// Company ids above are 0: L2 replaces them with the seed's ids in the fixture files and in the Storybook
// persona toolbar; the catalog matches cases by name. Several requests per case are allowed (e.g. one per
// metric for by-period), stored as `<id>.<n>.json`.

/** Names that must appear among the companies (spec AC-12). */
export const REQUIRED_COMPANIES = Object.freeze({
    bothSides: 'BrightBid',
    lossMaking: 'Lumen Apps',
    newCompany: 'StreamNest TV',
    buyerCabinet: 'Apex Demand',
});
