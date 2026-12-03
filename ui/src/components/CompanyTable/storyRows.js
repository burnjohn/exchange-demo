// View-model pieces for kit stories and tests (CompanyRow[], EndpointRow[], ExchangeTotals.total of
// viewModels.js), copied from the Main canvas (docs/design/canvas/Main.dc.html). Not API mocks.

export const SPARK_MONTHS = [
    'Dec 2025', 'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026', 'May 2026',
    'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026',
];

// The canvas's monthly shape: a trend `t`, a little wobble, months before `start` empty; the last three months
// add up to `total`. Rounded to whole dollars, as a response holds them.
export function series(total, t = 0.1, start = 0, phase = 0) {
    const w = [];
    for (let m = 0; m < 12; m++) w.push(m < start ? 0 : Math.max(0.05, 1 + (t * (m - 11)) / 11) * (1 + 0.045 * Math.sin(m * 1.9 + phase)));
    const s = w[9] + w[10] + w[11];
    return w.map((x) => Math.round((total * x) / s));
}

const up = (percent, previous) => ({ kind: 'up', percent, previous });
const down = (percent, previous) => ({ kind: 'down', percent, previous });

const ep = (id, name, meta, side, value, netProfit, delta) => ({
    id,
    name,
    meta,
    side,
    sold: side === 'seller' ? value : null,
    bought: side === 'buyer' ? value : null,
    net: null, // one side only: no net (viewModels.js)
    netProfit,
    delta,
});

export const companyRows = [
    {
        id: 1, name: 'BrightBid', sides: ['buyer', 'seller'], sold: 61200, bought: 228400, net: 167200,
        netProfit: 69800, delta: up(9.4, 63800), sparkline: series(69800, 0.3, 0, 1),
        endpoints: [
            ep(11, 'Europe', 'Buyer endpoint, OpenRTB 2.6', 'buyer', 141600, 31200, up(11.2, 28100)),
            ep(12, 'US East', 'Buyer endpoint, OpenRTB 2.5', 'buyer', 86800, 19100, up(6.3, 18000)),
            ep(13, 'Europe', 'Seller endpoint, Prebid Server', 'seller', 61200, 19500, up(4.1, 18700)),
        ],
        subNote: '3 endpoints (2 buyer, 1 seller), they add up to the company row. Main counterparts are in the side panel.',
    },
    { id: 2, name: 'Apex Demand', sides: ['buyer'], sold: null, bought: 231400, net: null, netProfit: 52900, delta: up(6.1, 49900), sparkline: series(52900, 0.25, 0, 2) },
    { id: 3, name: 'Falcon Programmatic', sides: ['buyer'], sold: null, bought: 219000, net: null, netProfit: 49100, delta: up(3.0, 47700), sparkline: series(49100, 0.12, 0, 3) },
    { id: 4, name: 'BlueOrbit Media', sides: ['seller'], sold: 190600, bought: null, net: null, netProfit: 47600, delta: down(-1.2, 48200), sparkline: series(47600, -0.04, 0, 4) },
    { id: 5, name: 'Pixelwave Publishing', sides: ['buyer', 'seller'], sold: 164000, bought: 38000, net: -126000, netProfit: 41000, delta: up(2.2, 40100), sparkline: series(41000, 0.08, 0, 5) },
    { id: 6, name: 'Kinetic Video Ads', sides: ['buyer'], sold: null, bought: 172500, net: null, netProfit: 38400, delta: up(4.7, 36700), sparkline: series(38400, 0.18, 0, 6) },
    { id: 7, name: 'Vertex Sports', sides: ['seller'], sold: 142800, bought: null, net: null, netProfit: 34900, delta: down(-3.6, 36200), sparkline: series(34900, -0.14, 0, 7) },
    { id: 8, name: 'Cobalt DSP', sides: ['buyer'], sold: null, bought: 156100, net: null, netProfit: 33200, delta: up(1.1, 32800), sparkline: series(33200, 0.05, 0, 8) },
    { id: 9, name: 'NorthPeak News', sides: ['seller'], sold: 98300, bought: null, net: null, netProfit: 23600, delta: down(-6.4, 25200), sparkline: series(23600, -0.24, 0, 9) },
    {
        id: 10, name: 'StreamNest TV', sides: ['seller'], sold: 48000, bought: null, net: null, netProfit: 11900,
        delta: { kind: 'new', percent: null, previous: 0 }, sparkline: series(11900, 0.1, 10, 10),
        endpoints: [ep(101, 'Europe', 'Seller endpoint, Prebid Server', 'seller', 48000, 11900, { kind: 'new', percent: null, previous: 0 })],
    },
    {
        id: 11, name: 'Lumen Apps', sides: ['seller'], sold: 14100, bought: null, net: null, netProfit: -600,
        delta: down(-140.0, 1500), sparkline: [2100, 1900, 1700, 1500, 1200, 1000, 800, 600, 400, 200, -300, -500],
        endpoints: [
            ep(111, 'US', 'Seller endpoint, OpenRTB 2.5', 'seller', 7800, 400, down(-61.0, 1000)),
            ep(112, 'Asia-Pacific', 'Seller endpoint, OpenRTB 2.5', 'seller', 6300, -1000, down(-300.0, 500)),
        ],
        subNote: '2 endpoints (2 seller), they add up to the company row. Main counterparts are in the side panel.',
    },
];

// A company that traded before and not in this period (Δ "Lost").
export const lostRow = {
    id: 12, name: 'Orbit Native', sides: ['seller'], sold: 0, bought: null, net: null, netProfit: 0,
    delta: { kind: 'lost', percent: null, previous: 5200 }, sparkline: [1800, 1700, 1900, 1600, 1500, 1700, 1800, 1700, 1700, 0, 0, 0],
};

export const companyTotal = { companies: 24, sold: 938700, bought: 1312900, netProfit: 268400, delta: up(6.8, 251300) };
