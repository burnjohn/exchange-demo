// Generates src/mocks/fixtures/*.json from the canvas numbers (docs/design/canvas/*.dc.html, financial-report-views
// §4–§6) and the seed's company names (database/seed/ReferenceDataSeeder.php). Requests come from the stores'
// own builders (src/stores/requests.js), so the mock transport matches exactly what a store sends.
//
//   docker compose exec -T ui npx vite-node src/mocks/generate.mjs
//
// Numbers are kept in whole dollars and written as decimal strings ("231400.00"), as legacy returns counters.
// Where the canvas shows no number, it is derived so the invariants of tests/fixtures/invariants.test.js hold;
// every such choice is listed in src/mocks/README.md.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANGES_COMPARE_PREVIOUS, CHANGES_COMPARE_YEAR, CHANGE_KIND_ORDER, DIMENSIONS as D, FILTERS, METRICS as M, REPORTS } from '../api/contract.js';
import { FIXTURE_CASES } from './catalog.js';
import { daysBetween, lastDay, lastFullMonths, resolvePeriod } from '../stores/periods.js';
import * as R from '../stores/requests.js';

export const TODAY = '2026-12-02';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

const K = 1000; // $1K
const k = (v) => Math.round(v * K);
const MONTHS = lastFullMonths(TODAY, 12); // 2025-12 … 2026-11
const SEL = [9, 10, 11]; // Sep–Nov 2026
const PREV = [6, 7, 8]; // Jun–Aug 2026
const sum = (a, idx = a.map((_, i) => i)) => idx.reduce((s, i) => s + (a[i] || 0), 0);
const money = (c) => (c === null ? null : c.toFixed(2));
const count = (n) => (n === null ? null : String(n));
const ratio = (v) => (v === null ? null : v.toFixed(4));

/** Splits `total` (integer) over `weights` into integers that add up exactly (largest remainder). */
function distribute(total, weights) {
    const w = sum(weights);
    if (w === 0) {
        if (total !== 0) throw new Error(`distribute: ${total} over zero weights`);
        return weights.map(() => 0);
    }
    const raw = weights.map((x) => (total * x) / w);
    const out = raw.map(Math.floor);
    let rest = total - sum(out);
    const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
    for (let j = 0; rest > 0; j = (j + 1) % order.length, rest--) out[order[j][1]] += 1;
    return out;
}

/** Canvas shape: trend `t`, first active month `start`, wobble phase `ph` (Main.dc.html `series`). */
function shape(t, start, ph) {
    return MONTHS.map((_, m) => (m < start ? 0 : Math.max(0.05, 1 + (t * (m - 11)) / 11) * (1 + 0.045 * Math.sin(m * 1.9 + ph))));
}

/** Monthly dollars with Sep–Nov adding up to `cur` and, if given, Jun–Aug to `prev`. */
function fit(weights, cur, prev) {
    const out = MONTHS.map(() => 0);
    distribute(cur, SEL.map((m) => weights[m])).forEach((v, j) => { out[SEL[j]] = v; });
    const anchor = prev === undefined ? SEL : PREV;
    const target = prev === undefined ? cur : prev;
    const f = sum(anchor.map((m) => weights[m])) ? target / sum(anchor.map((m) => weights[m])) : 0;
    if (prev !== undefined) distribute(prev, PREV.map((m) => weights[m])).forEach((v, j) => { out[PREV[j]] = v; });
    for (let m = 0; m < 9; m++) if (!PREV.includes(m) || prev === undefined) out[m] = Math.round(weights[m] * f);
    return out;
}

// Exchange totals by month (Main.dc.html EXB / EXS / EXP, $K)
const EXB = [362, 338, 349, 371, 385, 398, 410, 418, 420, 428.6, 437.1, 447.2].map(k);
const EXS = [262, 246, 252, 266, 276, 285, 294.1, 299.6, 301.2, 306.9, 312.4, 319.4].map(k);
const EXP = [74.0, 68.5, 70.9, 75.6, 78.8, 81.2, 82.1, 84.0, 85.2, 84.9, 89.0, 94.5].map(k);

// Companies of the canvas (Main.dc.html CO; BrightBid's months from Both.dc.html, Apex's from Buyer.dc.html).
// Ids: buyers keep their dsp_companies id; seller-only companies get 100 + their ssp_companies id (see README).
const CANVAS = [
    { id: 2, name: 'BrightBid', S: [15.1, 14.6, 15.4, 16.3, 17.2, 18.1, 19.2, 19.6, 20.0, 19.9, 20.4, 20.9],
        B: [55.2, 52.4, 54.0, 57.6, 60.9, 64.3, 68.4, 70.6, 72.7, 73.9, 76.0, 78.5], profit: 69.8, d: 9.4, t: 0.3, pB: 50.3, pS: 19.5 },
    { id: 1, name: 'Apex Demand', B: [61.2, 58.9, 60.4, 63.1, 65.0, 67.2, 71.0, 72.9, 74.2, 74.3, 77.3, 79.8], profit: 52.9, d: 6.1, t: 0.25 },
    { id: 3, name: 'Falcon Programmatic', bought: 219.0, profit: 49.1, d: 3.0, t: 0.12 },
    { id: 101, name: 'BlueOrbit Media', sold: 190.6, profit: 47.6, d: -1.2, t: -0.04 },
    { id: 102, name: 'Pixelwave Publishing', sold: 164.0, bought: 38.0, profit: 41.0, d: 2.2, t: 0.08, pB: 8.9, pS: 32.1 },
    { id: 4, name: 'Kinetic Video Ads', bought: 172.5, profit: 38.4, d: 4.7, t: 0.18 },
    { id: 103, name: 'Vertex Sports', sold: 142.8, profit: 34.9, d: -3.6, t: -0.14 },
    { id: 5, name: 'Cobalt DSP', bought: 156.1, profit: 33.2, d: 1.1, t: 0.05 },
    { id: 106, name: 'NorthPeak News', sold: 98.3, profit: 23.6, d: -6.4, t: -0.24 },
    { id: 104, name: 'StreamNest TV', S: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 18.2, 29.8], profit: 11.9, start: 10 },
    { id: 108, name: 'Lumen Apps', sold: 14.1, t: -0.6, P: [2.1, 1.9, 1.7, 1.5, 1.2, 1.0, 0.8, 0.6, 0.4, 0.2, -0.3, -0.5] },
];

// The rest of the seed (unactivated Kiwi Local and Lattice Retail Media have no traffic and are left out):
// they share what the canvas companies leave of the exchange's monthly bought and sold, inside their seed
// activity window [from, to] (integrated / lost N months before 2026-12-02).
const REST = [
    { id: 105, name: 'Appetite Games', side: 'seller', from: 0, to: 11, w: 3, rate: 0.245 },
    { id: 107, name: 'Granite Finance Daily', side: 'seller', from: 5, to: 11, w: 2, rate: 0.23 },
    { id: 109, name: 'Harbor Mobile', side: 'seller', from: 0, to: 9, w: 2, rate: 0.21 },
    { id: 110, name: 'CloudCast Radio', side: 'seller', from: 3, to: 11, w: 1.5, rate: 0.25 },
    { id: 111, name: 'Bytewise Studio', side: 'seller', from: 11, to: 11, w: 0.6, rate: 0.2 },
    { id: 112, name: 'Echo Podcasts', side: 'seller', from: 0, to: 11, w: 1, rate: 0.18 },
    { id: 113, name: 'Sunbeam Lifestyle', side: 'seller', from: 0, to: 7, w: 1.5, rate: 0.22 },
    { id: 6, name: 'Delta Reach', side: 'buyer', from: 9, to: 11, w: 2, rate: 0.22 },
    { id: 7, name: 'Ion Performance', side: 'buyer', from: 10, to: 11, w: 1.5, rate: 0.21 },
    { id: 8, name: 'Glide Media Buying', side: 'buyer', from: 0, to: 8, w: 2, rate: 0.2 },
    { id: 9, name: 'Evergreen Ads', side: 'buyer', from: 0, to: 11, w: 2.5, rate: 0.23 },
    { id: 10, name: 'Jade Audience', side: 'buyer', from: 3, to: 11, w: 1.5, rate: 0.22 },
    { id: 11, name: 'Horizon Bidder', side: 'buyer', from: 0, to: 11, w: 1, rate: 0.19 },
];

function buildCompanies() {
    const zero = MONTHS.map(() => 0);
    const canvas = CANVAS.map((c, i) => {
        const start = c.start || 0;
        const S = c.S ? c.S.map(k) : c.sold ? fit(shape(c.t || 0, start, i), k(c.sold)) : [...zero];
        const B = c.B ? c.B.map(k) : c.bought ? fit(shape(c.t || 0, start, i + 2), k(c.bought)) : [...zero];
        let P;
        if (c.P) P = c.P.map(k);
        else if (c.start) P = [...zero];
        else P = fit(shape(c.t || 0.1, start, i + 1), k(c.profit), Math.round(k(c.profit) / (1 + c.d / 100)));
        if (c.start) distribute(k(c.profit), SEL.map((m) => S[m] + B[m])).forEach((v, j) => { P[SEL[j]] = v; });
        const sides = [...(sum(B) ? ['buyer'] : []), ...(sum(S) ? ['seller'] : [])];
        return { id: c.id, name: c.name, sides, S, B, P, pB: c.pB, pS: c.pS };
    });
    const rest = REST.map((r) => ({ ...r, sides: [r.side], S: [...zero], B: [...zero], P: [...zero] }));
    MONTHS.forEach((_, m) => {
        for (const [key, ex, side] of [['S', EXS, 'seller'], ['B', EXB, 'buyer']]) {
            const left = ex[m] - sum(canvas.map((c) => c[key][m]));
            if (left < 0) throw new Error(`canvas companies exceed the exchange ${key} in ${MONTHS[m]}`);
            const takers = rest.filter((r) => r.side === side);
            const weights = takers.map((r, j) => (m >= r.from && m <= r.to ? r.w * (1 + 0.05 * Math.sin(m + j)) : 0));
            distribute(left, weights).forEach((v, j) => { takers[j][key][m] = v; });
        }
    });
    for (const r of rest) r.P = MONTHS.map((_, m) => Math.round(r.rate * (r.S[m] + r.B[m])));
    return [...canvas, ...rest].map((c) => ({
        ...c,
        sold: c.sides.includes('seller') ? sum(c.S, SEL) : null,
        bought: c.sides.includes('buyer') ? sum(c.B, SEL) : null,
        soldPrev: c.sides.includes('seller') ? sum(c.S, PREV) : null,
        boughtPrev: c.sides.includes('buyer') ? sum(c.B, PREV) : null,
        profit: sum(c.P, SEL),
        profitPrev: sum(c.P, PREV),
    }));
}

const COMPANIES = buildCompanies();
const byName = (name) => COMPANIES.find((c) => c.name === name);
const sidesOf = (c) => c.sides.join(',');
const net = (bought, sold) => (bought ?? 0) - (sold ?? 0);

// Envelope -------------------------------------------------------------------------------------------------

function page(name, data) {
    const path = `/api/v1/reports/${name}`;
    return {
        current_page: 1,
        data,
        first_page_url: `${path}?page=1`,
        from: data.length ? 1 : null,
        last_page: 1,
        last_page_url: `${path}?page=1`,
        next_page_url: null,
        path,
        per_page: 300000,
        prev_page_url: null,
        to: data.length ? data.length : null,
        total: data.length,
    };
}

const files = new Map();
const actorOf = (id) => {
    const found = FIXTURE_CASES.find((c) => c.id === id);
    if (!found) throw new Error(`Not in catalog.js: ${id}`);
    return found.actor;
};
const ACTOR_IDS = { 'Apex Demand': 1, 'StreamNest TV': 4, BrightBid: 2 }; // seed ids (dsp 1, ssp 4, dsp 2)

/** Adds `<id>.json`, or `<id>.<n>.json` when a case has several requests. */
function add(id, request, data, n) {
    const base = actorOf(id);
    const actor = base.company ? { ...base, company: { id: ACTOR_IDS[base.company.name], name: base.company.name } } : base;
    const file = n === undefined ? `${id}.json` : `${id}.${n}.json`;
    files.set(file, { report: REPORTS.BY_COMPANY, actor, request, response: page(REPORTS.BY_COMPANY, data) });
}

const pivot = (row, months, metric, values, fmt = money) => {
    months.forEach((month, i) => { row[`${month}__${metric}`] = fmt(values[i]); });
    return row;
};

// Exchange ------------------------------------------------------------------------------------------------

const range = resolvePeriod('sep-nov-2026', TODAY);
const six = resolvePeriod('last-6-months', TODAY);

const tot = {
    bought: sum(EXB, SEL), sold: sum(EXS, SEL), net: sum(EXP, SEL),
    boughtPrev: sum(EXB, PREV), soldPrev: sum(EXS, PREV), netPrev: sum(EXP, PREV),
};
const gross = tot.bought - tot.sold;
const grossPrev = tot.boughtPrev - tot.soldPrev;
add('exchange-totals', R.exchangeTotalsRequest(range), [{
    dspSpend: money(tot.bought), sspSpend: money(tot.sold), profit: money(gross),
    margin: ratio((gross / tot.bought) * 100), netProfitDeduction: money(gross - tot.net), netProfit: money(tot.net),
    dspSpendComparison: money(tot.boughtPrev), sspSpendComparison: money(tot.soldPrev), profitComparison: money(grossPrev),
    marginComparison: ratio((grossPrev / tot.boughtPrev) * 100), netProfitDeductionComparison: money(grossPrev - tot.netPrev),
    netProfitComparison: money(tot.netPrev),
}]);

{
    const row = {};
    pivot(row, MONTHS, 'dspSpend', EXB);
    pivot(row, MONTHS, 'sspSpend', EXS);
    pivot(row, MONTHS, 'profit', EXB.map((b, m) => b - EXS[m]));
    pivot(row, MONTHS, 'netProfitDeduction', EXB.map((b, m) => b - EXS[m] - EXP[m]));
    pivot(row, MONTHS, 'netProfit', EXP);
    add('exchange-months', R.exchangeMonthsRequest(TODAY), [row]);
}

add('exchange-partial-month', R.exchangePartialMonthRequest(TODAY), [{
    dspSpend: money(29810), sspSpend: money(21290), netProfit: money(6290),
}]);

const ranked = [...COMPANIES].sort((a, b) => b.profit - a.profit || a.name.localeCompare(b.name));
// Loss-making companies are in the response: the toggle is a request filter the mock transport applies.
add('exchange-companies', R.exchangeCompaniesRequest(range, { showLossMaking: true }), ranked.map((c) => ({
    companyId: c.id, companyName: c.name, companySides: sidesOf(c),
    sspSpend: money(c.sold), dspSpend: money(c.bought), netBoughtSold: money(net(c.bought, c.sold)), netProfit: money(c.profit),
    sspSpendComparison: money(c.soldPrev), dspSpendComparison: money(c.boughtPrev),
    netBoughtSoldComparison: money(net(c.boughtPrev, c.soldPrev)), netProfitComparison: money(c.profitPrev),
})));

add('exchange-sparklines', R.exchangeSparklinesRequest(TODAY),
    ranked.map((c) => pivot({ companyId: c.id }, MONTHS, 'netProfit', c.P)));

// By period: Jun–Nov 2026 (canvas Period), compared with Dec 2025–May 2026; one metric per request.
{
    const cur = [6, 7, 8, 9, 10, 11];
    const before = [0, 1, 2, 3, 4, 5];
    const series = {
        netProfit: (c) => c.P,
        dspSpend: (c) => (c.bought === null ? null : c.B),
        sspSpend: (c) => (c.sold === null ? null : c.S),
        netBoughtSold: (c) => c.B.map((b, m) => b - c.S[m]),
    };
    const exSeries = { netProfit: EXP, dspSpend: EXB, sspSpend: EXS };
    let n = 1;
    for (const metric of R.PERIOD_METRICS) {
        const rows = COMPANIES.map((c) => {
            const s = series[metric](c);
            const row = { companyId: c.id, companyName: c.name, companySides: sidesOf(c) };
            pivot(row, six.months, metric, s ? cur.map((m) => s[m]) : cur.map(() => null));
            row[metric] = money(s ? sum(s, cur) : null);
            row[`${metric}Comparison`] = money(s ? sum(s, before) : null);
            return row;
        }).sort((a, b) => Number(b[metric] ?? -Infinity) - Number(a[metric] ?? -Infinity) || a.companyName.localeCompare(b.companyName));
        add('exchange-by-period-month', R.byPeriodCompaniesRequest(six, metric), rows, n++);
        if (exSeries[metric]) {
            const ex = exSeries[metric];
            const row = pivot({}, six.months, metric, cur.map((m) => ex[m]));
            row[metric] = money(sum(ex, cur));
            row[`${metric}Comparison`] = money(sum(ex, before));
            add('exchange-by-period-month', R.byPeriodTotalsRequest(six, metric), [row], n++);
        }
    }
}

// > 13 periods: net profit by day over Sep–Nov 2026 (91 columns).
{
    const days = daysBetween(range.from, range.to);
    const values = [];
    for (const m of SEL) {
        const inMonth = days.filter((d) => d.startsWith(MONTHS[m]));
        values.push(...distribute(EXP[m], inMonth.map((_, j) => 1 + 0.08 * Math.sin(j * 0.9))));
    }
    const row = pivot({}, days, 'netProfit', values);
    row.netProfit = money(tot.net);
    row.netProfitComparison = money(tot.netPrev);
    add('exchange-by-period-too-many', R.byPeriodTotalsRequest(range, 'netProfit', 'day'), [row]);
}

// By period, week and the filters ---------------------------------------------------------------------------

/** ISO 8601 week of a day as the API pivots it: 'YYYY-WW' (Monday first; 2026-09-01 is in 2026-36). */
function weekOf(day) {
    const d = new Date(`${day}T00:00:00Z`);
    const dow = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dow); // the Thursday of this week decides the ISO year
    const first = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((d - first) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}-${String(week).padStart(2, '0')}`;
}

/** Daily dollars of a monthly series over `days` (every month's total spread over its days, adding up exactly). */
function dailyOf(series, days) {
    return MONTHS.flatMap((month, m) => {
        const inMonth = days.filter((d) => d.startsWith(month));
        return inMonth.length ? distribute(series[m], inMonth.map((_, j) => 1 + 0.08 * Math.sin(j * 0.9))) : [];
    });
}

const byPeriodWeekRequest = (rng, metric) => ({ ...R.byPeriodTotalsRequest(rng, metric, 'week'), dimensions: [D.DATE_WEEK] });

// Week columns: always more than 13 for the periods the filter offers (Sep–Nov = 14 weeks, Jun–Nov = 27), so
// the screen shows the guard and the store asks for the totals only.
{
    let n = 1;
    for (const [rng, idx, before] of [[range, SEL, PREV], [six, [6, 7, 8, 9, 10, 11], [0, 1, 2, 3, 4, 5]]]) {
        const days = daysBetween(rng.from, rng.to);
        const daily = dailyOf(EXP.map((v, m) => (idx.includes(m) ? v : 0)), days);
        const weeks = [...new Set(days.map(weekOf))];
        const values = weeks.map(() => 0);
        days.forEach((day, i) => { values[weeks.indexOf(weekOf(day))] += daily[i]; });
        const row = pivot({}, weeks, M.NET_PROFIT, values);
        row[M.NET_PROFIT] = money(sum(EXP, idx));
        row[`${M.NET_PROFIT}Comparison`] = money(sum(EXP, before));
        add('exchange-by-period-week', byPeriodWeekRequest(rng, M.NET_PROFIT), [row], n++);
    }
}

// What changed (spec 2026-12-03-what-changed): the kinds, from the monthly series of the companies ----------------

const THRESHOLD = { percent: 0.03, dollars: 1000 };
const idxOf = (months, window) => window.map((m) => months.indexOf(m)).filter((i) => i >= 0);
const dealIn = (c, idx) => sum(c.S, idx) + sum(c.B, idx) > 0;

/** Kind of a company's change between two windows of month indexes, or null when it did not move. */
function kindOf(c, cur, prev) {
    const now = sum(c.P, cur);
    const before = prev ? sum(c.P, prev) : 0;
    const hadDeals = prev ? dealIn(c, prev) : false;
    const hasDeals = dealIn(c, cur);
    if (!hasDeals && !hadDeals) return null;
    if (now < 0 && before >= 0) return 'loss';
    if (hadDeals && !hasDeals) return 'stopped';
    if (hasDeals && !hadDeals) return 'new';
    const change = now - before;
    const pct = before !== 0 ? change / Math.abs(before) : null;
    if (change <= -THRESHOLD.dollars && pct !== null && pct <= -THRESHOLD.percent) return 'dropped';
    if (change >= THRESHOLD.dollars && (pct === null || pct >= THRESHOLD.percent)) return 'grew';
    return null;
}

const pad2 = (n) => String(n).padStart(2, '0');

function changeItem(c, kind, cur, prev) {
    const side = (arr, idx, has) => (has ? sum(arr, idx) : null);
    const hasS = c.sides.includes('seller');
    const hasB = c.sides.includes('buyer');
    const item = {
        companyId: c.id, name: c.name, sides: [...c.sides], kind,
        netProfit: sum(c.P, cur), netProfitPrevious: prev ? sum(c.P, prev) : 0,
        bought: side(c.B, cur, hasB), boughtPrevious: prev ? side(c.B, prev, hasB) : (hasB ? 0 : null),
        sold: side(c.S, cur, hasS), soldPrevious: prev ? side(c.S, prev, hasS) : (hasS ? 0 : null),
    };
    if (kind === 'new') {
        const first = cur.find((i) => c.S[i] + c.B[i] > 0);
        item.firstDealOn = `${MONTHS[first]}-${pad2(3 + (c.id % 20))}`;
    }
    if (kind === 'stopped') {
        const last = [...prev].reverse().find((i) => c.S[i] + c.B[i] > 0);
        item.lastDealOn = lastDay(MONTHS[last]);
    }
    return item;
}

/** Items in the list order of the spec: kind, then the absolute change in dollars (largest first), then name. */
function changesOf(companies, cur, prev) {
    return companies
        .map((c) => ({ c, kind: kindOf(c, cur, prev) }))
        .filter((x) => x.kind)
        .map((x) => changeItem(x.c, x.kind, cur, prev))
        .sort((a, b) => CHANGE_KIND_ORDER.indexOf(a.kind) - CHANGE_KIND_ORDER.indexOf(b.kind)
            || Math.abs(b.netProfit - b.netProfitPrevious) - Math.abs(a.netProfit - a.netProfitPrevious)
            || a.name.localeCompare(b.name));
}

const countsOf = (items) => Object.fromEntries(CHANGE_KIND_ORDER.map((kind) => [kind, items.filter((i) => i.kind === kind).length]));

// Account managers of the seed (users 1–4; the stores' MANAGERS). The canvas names none, so the fixtures assign
// them: manager 4 owns the companies that did not move in Sep–Nov (so "nothing moved" has a request), the
// others share the rest in the order of the table.
const MOVED = new Set(changesOf(COMPANIES, SEL, PREV).map((i) => i.companyId));
const managerOf = new Map();
{
    let next = 0;
    for (const c of ranked) managerOf.set(c.id, MOVED.has(c.id) ? 1 + (next++ % 3) : 4);
}
const ofManager = (id) => COMPANIES.filter((c) => managerOf.get(c.id) === id);

const changesRequest = (rng, extra = {}) => ({
    period: { from: rng.from, to: rng.to }, compare: CHANGES_COMPARE_PREVIOUS, ...extra,
});

function addChanges(id, request, companies, cur, prev, previous) {
    const items = changesOf(companies, cur, prev);
    const response = { previousPeriod: { ...previous, hasData: prev !== null }, compare: request.compare, counts: countsOf(items), items };
    files.set(`${id}.json`, { report: REPORTS.COMPANY_CHANGES, actor: actorOf(id), request, response });
}

const previousOf = (rng) => ({ from: rng.compFrom, to: rng.compTo });
addChanges('changes-all', changesRequest(range), COMPANIES, SEL, PREV, previousOf(range));
addChanges('changes-manager', changesRequest(range, { manager: 1 }), ofManager(1), SEL, PREV, previousOf(range));
addChanges('changes-empty', changesRequest(range, { manager: 4 }), ofManager(4), SEL, PREV, previousOf(range));
{
    // Dec 2025–Feb 2026: the series starts in Dec 2025, so Sep–Nov 2025 has nothing to compare with.
    const early = { from: `${MONTHS[0]}-01`, to: lastDay(MONTHS[2]), compFrom: '2025-09-01', compTo: '2025-11-30' };
    addChanges('changes-no-previous', changesRequest(early), COMPANIES, [0, 1, 2], null, previousOf(early));
}

// What changed against the same period last year (spec 2026-12-03-what-changed-year-ago). The monthly series has no
// 2025 month before December, so the year-ago figures are derived from `changes-all` with fixed ratios, and the
// two windows are cut to the covered days (AC-7): the seed has data from 2025-10-01, so Oct–Nov 2026 is compared
// with Oct–Nov 2025. The ratios are hand-set; the kind rules of the spec still hold (asserted below).
{
    const fixed = (v) => (v === null ? null : Math.round(v));
    const scaled = (v, f) => (v === null ? null : fixed(v * f));
    const CURRENT = 0.68;
    const source = files.get('changes-all.json');
    const items = source.response.items.map((it) => {
        const n = { ...it };
        for (const key of ['netProfit', 'bought', 'sold']) n[key] = scaled(it[key], CURRENT);
        if (it.kind === 'stopped') {
            n.lastDealOn = it.name.startsWith('Glide') ? '2025-10-31' : '2025-11-30';
            n.netProfitPrevious = scaled(it.netProfitPrevious, 0.7);
            n.boughtPrevious = scaled(it.boughtPrevious, 0.7);
            n.soldPrevious = scaled(it.soldPrevious, 0.7);
        } else if (it.kind === 'new') {
            n.firstDealOn = it.firstDealOn.replace('2026-09', '2026-10');
        } else if (it.kind === 'loss') {
            n.netProfitPrevious = 900;
            n.boughtPrevious = null;
            n.soldPrevious = scaled(it.soldPrevious, 0.7);
        } else {
            for (const [key, before] of [['netProfit', 'netProfitPrevious'], ['bought', 'boughtPrevious'], ['sold', 'soldPrevious']]) {
                if (it[key] === null) { n[before] = null; continue; }
                const ratio = (it[key] ? it[before] / it[key] : 1) * (it.kind === 'grew' ? 0.97 : 1.04);
                n[before] = fixed(n[key] * ratio);
            }
            n.netProfitPrevious = it.kind === 'grew'
                ? Math.min(fixed(n.netProfit * 0.78), n.netProfit - 1100)
                : Math.max(fixed(n.netProfit * 1.25), n.netProfit + 1100);
        }
        return n;
    });
    const change = (i) => i.netProfit - i.netProfitPrevious;
    for (const i of items) {
        if (i.kind === 'dropped' && !(change(i) <= -THRESHOLD.dollars && change(i) / i.netProfitPrevious <= -THRESHOLD.percent)) throw new Error(`year fixture: ${i.name} did not drop`);
        if (i.kind === 'grew' && !(change(i) >= THRESHOLD.dollars && change(i) / i.netProfitPrevious >= THRESHOLD.percent)) throw new Error(`year fixture: ${i.name} did not grow`);
    }
    items.sort((a, b) => CHANGE_KIND_ORDER.indexOf(a.kind) - CHANGE_KIND_ORDER.indexOf(b.kind) || Math.abs(change(b)) - Math.abs(change(a)) || a.name.localeCompare(b.name));
    files.set('changes-year.json', {
        report: REPORTS.COMPANY_CHANGES, actor: actorOf('changes-year'),
        request: { period: { from: range.from, to: range.to }, compare: CHANGES_COMPARE_YEAR },
        response: {
            previousPeriod: { from: '2025-10-01', to: '2025-11-30', hasData: true },
            compare: CHANGES_COMPARE_YEAR, coveredFrom: '2025-10-01', counts: countsOf(items), items,
        },
    });
    // Dec 2025–Feb 2026 against Dec 2024–Feb 2025: nothing a year earlier, so the same list as `changes-no-previous`.
    const early = files.get('changes-no-previous.json');
    files.set('changes-year-no-data.json', {
        report: REPORTS.COMPANY_CHANGES, actor: actorOf('changes-year-no-data'),
        request: { period: early.request.period, compare: CHANGES_COMPARE_YEAR },
        response: {
            previousPeriod: { from: '2024-12-01', to: '2025-02-28', hasData: false },
            compare: CHANGES_COMPARE_YEAR, counts: early.response.counts, items: early.response.items,
        },
    });
}

// By period with the toggle and the manager filter (redesign AC-39). The Total ignores the loss-making filter,
// so its requests carry the manager filter only. Filter order: netProfit first, then the manager.
{
    const cur = [6, 7, 8, 9, 10, 11];
    const before = [0, 1, 2, 3, 4, 5];
    const series = {
        netProfit: (c) => c.P,
        dspSpend: (c) => (c.bought === null ? null : c.B),
        sspSpend: (c) => (c.sold === null ? null : c.S),
        netBoughtSold: (c) => c.B.map((b, m) => b - c.S[m]),
    };
    const totalSeries = {
        netProfit: (cs) => MONTHS.map((_, m) => sum(cs.map((c) => c.P[m]))),
        dspSpend: (cs) => MONTHS.map((_, m) => sum(cs.map((c) => c.B[m]))),
        sspSpend: (cs) => MONTHS.map((_, m) => sum(cs.map((c) => c.S[m]))),
    };
    const withFilters = (request, { showLossMaking, managerId }) => {
        const filters = [];
        if (!showLossMaking) filters.push({ name: M.NET_PROFIT, operator: '>', value: 0 });
        if (managerId !== null) filters.push({ name: FILTERS.ACCOUNT_MANAGER_ID, operator: '=', value: managerId });
        return filters.length ? { ...request, filters } : request;
    };
    let n = 1;
    for (const { showLossMaking, managerId } of [{ showLossMaking: false, managerId: null }, { showLossMaking: true, managerId: 1 }, { showLossMaking: false, managerId: 1 }]) {
        const group = managerId === null ? COMPANIES : ofManager(managerId);
        for (const metric of R.PERIOD_METRICS) {
            const rows = group
                .filter((c) => showLossMaking || sum(c.P, cur) > 0)
                .map((c) => {
                    const s = series[metric](c);
                    const row = { companyId: c.id, companyName: c.name, companySides: sidesOf(c) };
                    pivot(row, six.months, metric, s ? cur.map((m) => s[m]) : cur.map(() => null));
                    row[metric] = money(s ? sum(s, cur) : null);
                    row[`${metric}Comparison`] = money(s ? sum(s, before) : null);
                    return row;
                })
                .sort((a, b) => Number(b[metric] ?? -Infinity) - Number(a[metric] ?? -Infinity) || a.companyName.localeCompare(b.companyName));
            add('exchange-by-period-filtered', withFilters(R.byPeriodCompaniesRequest(six, metric), { showLossMaking, managerId }), rows, n++);
        }
        if (managerId !== null && showLossMaking) {
            for (const metric of [M.NET_PROFIT, M.DSP_SPEND, M.SSP_SPEND]) {
                const ex = totalSeries[metric](group);
                const row = pivot({}, six.months, metric, cur.map((m) => ex[m]));
                row[metric] = money(sum(ex, cur));
                row[`${metric}Comparison`] = money(sum(ex, before));
                add('exchange-by-period-filtered', withFilters(R.byPeriodTotalsRequest(six, metric), { showLossMaking: true, managerId }), [row], n++);
            }
        }
    }
}

// Company panel ---------------------------------------------------------------------------------------------

/** Counterparts per side ($): top 5 (Main.dc.html shares 26/18/16/10/5 %) and the rest that folds into "Other". */
const COUNTERPARTS = {
    BrightBid: {
        buyer: [['BlueOrbit Media', 59384], ['Pixelwave Publishing', 41112], ['Vertex Sports', 36544], ['NorthPeak News', 22840],
            ['StreamNest TV', 11420], ['Appetite Games', 11000], ['Granite Finance Daily', 10000], ['Echo Podcasts', 9500],
            ['Harbor Mobile', 9000], ['CloudCast Radio', 8000], ['Lumen Apps', 6500], ['Bytewise Studio', 3100]],
        seller: [['Apex Demand', 15600], ['Falcon Programmatic', 11000], ['Kinetic Video Ads', 9800], ['Cobalt DSP', 6100],
            ['Pixelwave Publishing', 3700], ['Evergreen Ads', 3500], ['Jade Audience', 3300], ['Delta Reach', 3000],
            ['Horizon Bidder', 2900], ['Ion Performance', 2300]],
    },
    'Lumen Apps': {
        seller: [['Apex Demand', 4100], ['Falcon Programmatic', 3200], ['Kinetic Video Ads', 2600], ['Cobalt DSP', 1900],
            ['BrightBid', 1300], ['Evergreen Ads', 1000]],
    },
    'StreamNest TV': {
        seller: [['Apex Demand', 21500], ['Kinetic Video Ads', 16200], ['BrightBid', 10300]],
    },
};

function panel(caseId, name) {
    const c = byName(name);
    add(caseId, R.companyRequest(range, c.id), [{
        companyId: c.id, companyName: c.name, companySides: sidesOf(c),
        sspSpend: money(c.sold), dspSpend: money(c.bought), netBoughtSold: money(net(c.bought, c.sold)), netProfit: money(c.profit),
    }], 1);
    const split = c.sides.length === 2 ? { buyer: k(c.pB), seller: k(c.pS) } : { [c.sides[0]]: c.profit };
    add(caseId, R.companySidesRequest(range, c.id), c.sides.map((side) => ({ side, netProfit: money(split[side]) })), 2);
    const row = {};
    pivot(row, MONTHS, 'sspSpend', c.sold === null ? MONTHS.map(() => null) : c.S);
    pivot(row, MONTHS, 'dspSpend', c.bought === null ? MONTHS.map(() => null) : c.B);
    pivot(row, MONTHS, 'netBoughtSold', c.B.map((b, m) => b - c.S[m]));
    pivot(row, MONTHS, 'netProfit', c.P);
    add(caseId, R.companyMonthsRequest(TODAY, c.id), [row], 3);
    let n = 4;
    for (const side of c.sides) {
        const metric = side === 'buyer' ? 'dspSpend' : 'sspSpend';
        add(caseId, R.counterpartsRequest(range, c.id, side), COUNTERPARTS[name][side].map(([other, usd]) => ({
            counterpartCompanyId: byName(other).id, counterpartCompanyName: other, [metric]: money(usd),
        })), n++);
    }
}
panel('panel-brightbid', 'BrightBid');
panel('panel-lumen-apps', 'Lumen Apps');
panel('counterparts-few', 'StreamNest TV');

// Endpoints (Main.dc.html EPS: share of the side and Δ offset from the company's Δ) ---------------------------

function endpoints(caseId, name, list) {
    const c = byName(name);
    const parts = {};
    for (const side of ['buyer', 'seller']) {
        const mine = list.filter((e) => e.side === side);
        if (!mine.length) continue;
        const w = mine.map((e) => e.share);
        const cur = side === 'buyer' ? c.bought : c.sold;
        const prev = side === 'buyer' ? c.boughtPrev : c.soldPrev;
        const profit = c.sides.length === 2 ? k(side === 'buyer' ? c.pB : c.pS) : c.profit;
        parts[side] = { cur: distribute(cur, w), prev: distribute(prev, w), profit: distribute(profit, w) };
    }
    const seen = { buyer: 0, seller: 0 };
    const at = list.map((e) => seen[e.side]++);
    // The company's previous net profit, split by each endpoint's canvas Δ, so endpoints still add up to it.
    const prevProfit = distribute(c.profitPrev, list.map((e, i) => (e.d === null ? 0 : parts[e.side].profit[at[i]] / (1 + e.d / 100))));
    const rows = list.map((e, i) => {
        const j = at[i];
        const p = parts[e.side];
        const isBuyer = e.side === 'buyer';
        const profitPrev = prevProfit[i];
        return {
            endpointId: e.id, endpointSide: e.side, endpointRegion: e.region, endpointProtocol: e.protocol,
            sspSpend: money(isBuyer ? null : p.cur[j]), dspSpend: money(isBuyer ? p.cur[j] : null),
            netBoughtSold: money(isBuyer ? p.cur[j] : -p.cur[j]), netProfit: money(p.profit[j]),
            sspSpendComparison: money(isBuyer ? null : (e.d === null ? 0 : p.prev[j])),
            dspSpendComparison: money(isBuyer ? (e.d === null ? 0 : p.prev[j]) : null),
            netBoughtSoldComparison: money(e.d === null ? 0 : (isBuyer ? p.prev[j] : -p.prev[j])),
            netProfitComparison: money(profitPrev),
        };
    });
    rows.sort((a, b) => Number(b.netProfit) - Number(a.netProfit));
    add(caseId, R.endpointsRequest(range, c.id), rows);
    // Sparklines of the rows: monthly net profit per endpoint on the company's shape; Sep–Nov and Jun–Aug add up
    // to the row's netProfit and netProfitComparison.
    const series = rows.map((r) => pivot({ endpointId: r.endpointId }, MONTHS, M.NET_PROFIT,
        fit(c.P, Math.round(Number(r.netProfit)), Math.round(Number(r.netProfitComparison)))));
    add(`${caseId}-months`, endpointMonthsRequest(c.id), series);
}

/** Endpoints × months of one company, for the row sparklines (view-model gap `EndpointRow.sparkline`). */
const endpointMonthsRequest = (id) => ({
    ...R.companyMonthsRequest(TODAY, id),
    dimensions: [D.ENDPOINT_ID, D.DATE_MONTH],
    metrics: [M.NET_PROFIT],
});
endpoints('endpoints-brightbid', 'BrightBid', [
    { id: 21, side: 'buyer', region: 'EU', protocol: 'OpenRTB 2.6', share: 62, d: 9.4 + 1.8 },
    { id: 22, side: 'buyer', region: 'US_EAST', protocol: 'OpenRTB 2.5', share: 38, d: 9.4 - 3.1 },
    { id: 23, side: 'seller', region: 'EU', protocol: 'Prebid Server', share: 100, d: 9.4 - 5.3 },
]);
endpoints('endpoints-one', 'StreamNest TV', [
    { id: 41, side: 'seller', region: 'EU', protocol: 'Prebid Server', share: 100, d: null },
]);

// Cabinets --------------------------------------------------------------------------------------------------

/** One side of a cabinet: 12 months of spend ($K) and impressions (millions), plus "December so far". */
function cabinet(prefix, side, spendK, impM, partial, nStart = 1) {
    const spend = spendK.map(k);
    const imp = impM.map((v) => Math.round(v * 1e6));
    const [metric, cpm] = side === 'buyer' ? ['dspSpend', 'ecpmDsp'] : ['sspSpend', 'ecpmSsp'];
    const ecpm = (c, i) => (i ? (c / i) * 1000 : null);
    const totals = (idx) => [sum(spend, idx), sum(imp, idx)];
    const [s, i] = totals(SEL);
    const [sp, ip] = totals(PREV);
    const rows = {
        totals: [{ [metric]: money(s), impressions: count(i), [cpm]: ratio(ecpm(s, i)),
            [`${metric}Comparison`]: money(sp), impressionsComparison: count(ip), [`${cpm}Comparison`]: ratio(ecpm(sp, ip)) }],
        months: [(() => {
            const row = {};
            pivot(row, MONTHS, metric, spend);
            pivot(row, MONTHS, 'impressions', imp, count);
            pivot(row, MONTHS, cpm, spend.map((c, m) => ecpm(c, imp[m])), ratio);
            return row;
        })()],
        partial: [{ [metric]: money(partial[0]), impressions: count(partial[1]), [cpm]: ratio(ecpm(partial[0], partial[1])) }],
    };
    if (nStart === null) {
        add(`${prefix}-totals`, R.sideTotalsRequest(range, side), rows.totals);
        add(`${prefix}-months`, R.sideMonthsRequest(TODAY, side), rows.months, 1);
        add(`${prefix}-months`, R.sidePartialMonthRequest(TODAY, side), rows.partial, 2);
    } else {
        add(prefix, R.sideTotalsRequest(range, side), rows.totals, 1);
        add(prefix, R.sideMonthsRequest(TODAY, side), rows.months, 2);
        add(prefix, R.sidePartialMonthRequest(TODAY, side), rows.partial, 3);
    }
}
// Buyer · Apex Demand (Buyer.dc.html B, IMP; "December so far: $5,100")
cabinet('buyer-apex', 'buyer', CANVAS[1].B, [26.9, 25.6, 26.0, 27.1, 27.8, 28.6, 30.2, 30.9, 31.3, 32.2, 32.4, 33.6], [5100, 2150000], null);
// Seller · StreamNest TV (Seller.dc.html S, IMP; "December so far: $2,300")
cabinet('seller-streamnest', 'seller', CANVAS[9].S, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9.1, 14.6], [2300, 1120000], null);
// Both · BrightBid (Both.dc.html S and B); impressions at an assumed CPM of $2.10 sold / $2.40 bought
const bb = CANVAS[0];
cabinet('both-brightbid-sold', 'seller', bb.S, bb.S.map((v) => +(v / 2.1).toFixed(2)), [1400, 660000]);
// Both · sold − bought (`netBoughtSold`, allowed for a both-sided company): the hero and `MonthPoint.net`.
{
    const bbc = byName('BrightBid');
    const only = (request) => ({ ...request, metrics: [M.NET_BOUGHT_SOLD] });
    add('both-brightbid-net', only(R.sideTotalsRequest(range, 'buyer')), [{
        netBoughtSold: money(net(bbc.bought, bbc.sold)), netBoughtSoldComparison: money(net(bbc.boughtPrev, bbc.soldPrev)),
    }], 1);
    add('both-brightbid-net', only(R.sideMonthsRequest(TODAY, 'buyer')), [pivot({}, MONTHS, M.NET_BOUGHT_SOLD, bbc.B.map((b, m) => b - bbc.S[m]))], 2);
}
cabinet('both-brightbid-bought', 'buyer', bb.B, bb.B.map((v) => +(v / 2.4).toFixed(2)), [5200, 2170000]);

// Write -----------------------------------------------------------------------------------------------------

const missing = FIXTURE_CASES.filter((c) => ![...files.keys()].some((f) => f === `${c.id}.json` || f.startsWith(`${c.id}.`)));
if (missing.length) throw new Error(`No fixture for: ${missing.map((c) => c.id).join(', ')}`);
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.json')) rmSync(join(OUT, f));
for (const [file, body] of files) writeFileSync(join(OUT, file), `${JSON.stringify(body, null, 2)}\n`);
console.log(`fixtures: ${files.size} files in src/mocks/fixtures (${COMPANIES.length} companies)`);
