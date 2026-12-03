// ExchangeByPeriod pieces for kit stories and tests (Jun–Nov 2026, by month), built from the Period canvas
// series (docs/design/canvas/Period.dc.html). Not API mocks; the arithmetic here only makes sample data.
import { companyRows, series } from '../CompanyTable/storyRows.js';

const COLS = [6, 7, 8, 9, 10, 11];
const LABELS = ['Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026'];
export const periods = LABELS.map((label, i) => ({ key: `2026-${String(i + 6).padStart(2, '0')}`, label, partial: false }));

const TREND = { 1: 0.3, 2: 0.25, 3: 0.12, 4: -0.04, 5: 0.08, 6: 0.18, 7: -0.14, 8: 0.05, 9: -0.24, 10: 0.1, 11: -0.6 };
const START = { 10: 10 };

function monthly(c, i) {
    const t = TREND[c.id] ?? 0.1;
    const start = START[c.id] ?? 0;
    return {
        S: c.sold === null ? null : series(c.sold, t, start, i),
        B: c.bought === null ? null : series(c.bought, t, start, i + 2),
        P: c.sparkline,
    };
}

const sum = (a, idx) => idx.reduce((s, m) => s + a[m], 0);
const PREV = [0, 1, 2, 3, 4, 5];

function delta(cur, prev) {
    if (cur === null) return { kind: 'none', percent: null, previous: null };
    if (!prev && cur) return { kind: 'new', percent: null, previous: 0 };
    if (prev && !cur) return { kind: 'lost', percent: null, previous: prev };
    const p = Math.round(((cur - prev) / Math.abs(prev)) * 1000) / 10;
    return { kind: p > 0 ? 'up' : p < 0 ? 'down' : 'flat', percent: p, previous: prev };
}

const pick = {
    netProfit: (d) => d.P,
    dspSpend: (d) => d.B,
    sspSpend: (d) => d.S,
    netBoughtSold: (d) => (d.B && d.S ? d.B.map((b, m) => b - d.S[m]) : null),
};

/** ExchangeByPeriod for a metric (rows, totalRow, guard), as the store would give it. */
export function byPeriod(metric) {
    const rows = companyRows.map((c, i) => {
        const arr = pick[metric](monthly(c, i));
        const start = START[c.id] ?? 0;
        // Before the company's first month there is no value at all ("—"), as on the Period canvas.
        const values = COLS.map((m) => (arr && m >= start ? arr[m] : null));
        const total = arr ? sum(arr, COLS) : null;
        return {
            id: c.id,
            name: c.name,
            sides: c.sides,
            values,
            total,
            delta: metric === 'netBoughtSold' ? { kind: 'none', percent: null, previous: null } : delta(total, arr ? sum(arr, PREV) : null),
        };
    });
    const EX = {
        netProfit: [82100, 84000, 85200, 84900, 89000, 94500],
        dspSpend: [410000, 418000, 420000, 428600, 437100, 447200],
        sspSpend: [294100, 299600, 301200, 306900, 312400, 319400],
    }[metric];
    const totalRow = EX
        ? { values: EX, total: EX.reduce((a, b) => a + b, 0), delta: { kind: 'up', percent: 15.7, previous: 449000 } }
        : { values: COLS.map(() => null), total: null, delta: { kind: 'none', percent: null, previous: null } };
    return { metric, periods, rows, totalRow, guard: { tooMany: false, columns: 6 } };
}

export const TITLES = {
    netProfit: 'Net profit by company and month',
    dspSpend: 'Bought from us, by company and month',
    sspSpend: 'Sold to us, by company and month',
    netBoughtSold: 'Net (bought − sold), by company and month',
};

export const METRIC_OPTIONS = [
    { value: 'netProfit', label: 'Net profit' },
    { value: 'dspSpend', label: 'Bought from us' },
    { value: 'sspSpend', label: 'Sold to us' },
    { value: 'netBoughtSold', label: 'Net (bought − sold)' },
];
