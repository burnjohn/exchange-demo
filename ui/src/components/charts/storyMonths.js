// View-model pieces for kit stories and tests (MonthPoint[] of viewModels.js), copied from the canvas data
// (docs/design/canvas/*.dc.html). Not API mocks: the screens get theirs from src/mocks through the store.

const LABELS = [
    'Dec 2025', 'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026', 'May 2026',
    'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026',
];
const KEYS = [
    '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05',
    '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11',
];
const K = 1000;

/** Build MonthPoint[] from per-month series in $K (null = no account on that side). */
export function monthPoints({ bought, sold, gross, netProfit, impressions }, selectedFrom = 9) {
    const at = (a, i) => (a ? (a[i] === null ? null : Math.round(a[i] * K)) : undefined);
    return KEYS.map((month, i) => {
        const p = {
            month,
            label: LABELS[i],
            short: LABELS[i].charAt(0),
            selected: i >= selectedFrom,
            bought: bought ? at(bought, i) : null,
            sold: sold ? at(sold, i) : null,
        };
        if (gross) p.gross = at(gross, i);
        if (netProfit) p.netProfit = at(netProfit, i);
        if (impressions) p.impressions = Math.round(impressions[i] * 1e6);
        return p;
    });
}

// Exchange (Main canvas).
const EXB = [362, 338, 349, 371, 385, 398, 410, 418, 420, 428.6, 437.1, 447.2];
const EXS = [262, 246, 252, 266, 276, 285, 294.1, 299.6, 301.2, 306.9, 312.4, 319.4];
const EXG = EXB.map((b, i) => Math.round((b - EXS[i]) * 10) / 10); // printed gross, as a response would hold it
const EXP = [74.0, 68.5, 70.9, 75.6, 78.8, 81.2, 82.1, 84.0, 85.2, 84.9, 89.0, 94.5];
export const exchangeMonths = monthPoints({ bought: EXB, sold: EXS, gross: EXG, netProfit: EXP });

// Buyer cabinet: Apex Demand.
export const apexMonths = monthPoints({
    bought: [61.2, 58.9, 60.4, 63.1, 65.0, 67.2, 71.0, 72.9, 74.2, 74.3, 77.3, 79.8],
    impressions: [26.9, 25.6, 26.0, 27.1, 27.8, 28.6, 30.2, 30.9, 31.3, 32.2, 32.4, 33.6],
});

// Seller cabinet: StreamNest TV, new in Oct 2026 (empty months hold 0).
export const streamNestMonths = monthPoints({
    sold: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 18.2, 29.8],
    impressions: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9.1, 14.6],
});

// Both sides: BrightBid.
export const brightBidMonths = monthPoints({
    bought: [55.2, 52.4, 54.0, 57.6, 60.9, 64.3, 68.4, 70.6, 72.7, 73.9, 76.0, 78.5],
    sold: [15.1, 14.6, 15.4, 16.3, 17.2, 18.1, 19.2, 19.6, 20.0, 19.9, 20.4, 20.9],
});
