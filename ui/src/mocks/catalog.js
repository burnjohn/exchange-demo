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
    { id: 'panel-brightbid', actor: EXCHANGE, purpose: 'panel: both sides, split, months, counterparts top 5 + Other' },
    { id: 'panel-lumen-apps', actor: EXCHANGE, purpose: 'panel: loss-making company' },
    { id: 'endpoints-brightbid', actor: EXCHANGE, purpose: 'drill-down: several endpoints adding up to the company' },
    { id: 'endpoints-one', actor: EXCHANGE, purpose: 'drill-down: a company with one endpoint' },
    { id: 'counterparts-few', actor: EXCHANGE, purpose: 'counterparts: fewer than 5, no Other' },
    // Cabinets (canvas Buyer, Seller, Both)
    { id: 'buyer-apex-totals', actor: { persona: 'buyer', company: { id: 0, name: 'Apex Demand' } }, purpose: 'You bought + impressions + CPM with comparison' },
    { id: 'buyer-apex-months', actor: { persona: 'buyer', company: { id: 0, name: 'Apex Demand' } }, purpose: '12 months + Dec so far' },
    { id: 'seller-streamnest-totals', actor: { persona: 'seller', company: { id: 0, name: 'StreamNest TV' } }, purpose: 'new seller: no previous period' },
    { id: 'seller-streamnest-months', actor: { persona: 'seller', company: { id: 0, name: 'StreamNest TV' } }, purpose: 'first month Oct 2026, empty months before' },
    { id: 'both-brightbid-sold', actor: { persona: 'both', company: { id: 0, name: 'BrightBid' } }, purpose: 'sold side totals + months (run as seller)' },
    { id: 'both-brightbid-bought', actor: { persona: 'both', company: { id: 0, name: 'BrightBid' } }, purpose: 'bought side totals + months (run as buyer)' },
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
