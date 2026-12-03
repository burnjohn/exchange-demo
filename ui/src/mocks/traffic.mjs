// Traffic fixtures (spec 2026-12-03-traffic-charts-v2): `POST /reports/traffic` and `GET /reference/device-types`.
// Called by generate.mjs with its series and helpers; writes into the same `files` map. The numbers come from the
// design artboards (docs/design/canvas/Traffic.dc.html, TrafficBuyer.dc.html, TrafficBoth.dc.html): funnel counts,
// step rates and their changes in pp, country and device shares and their changes in pp, the 12-month top-5 shares.
// Where the canvas contradicts the rest of the fixtures, the rest wins (src/mocks/README.md lists each choice).
//
// Response conventions (backend/api/openapi.yaml `Traffic`): whole numbers, no copy; the heatmap holds SUMS over the
// period (the client divides by `daysPerWeekday`); `concentration` only for the exchange.
import { REPORTS } from '../api/contract.js';

const DEVICE_TYPES = [
    { code: 1, name: 'Mobile / tablet' },
    { code: 2, name: 'Desktop' },
    { code: 3, name: 'Connected TV' },
    { code: 4, name: 'Phone' },
    { code: 5, name: 'Tablet' },
    { code: 6, name: 'Connected device' },
    { code: 7, name: 'Set-top box' },
];
const CTV = 3;
const PHONE = 4;
const DESKTOP = 2;
const MOBILE_TABLET = 1;

// Shares in percent and their change in pp against the previous period; `null` = no previous value ("New").
const G_EXCHANGE = [['USA', 41.2, 0.6], ['GBR', 14.8, -0.4], ['DEU', 11.3, 0.2], ['FRA', 8.1, -0.3], ['UKR', 6.4, 1.1],
    ['SGP', 5.9, -0.5], ['CAN', 4.2, 0.1], ['NLD', 3.1, -0.2]];
const OTHER_EXCHANGE = { count: 6, share: 5.0, delta: -0.6 };
const D_EXCHANGE = [[CTV, 38.4, 2.3], [PHONE, 27.9, -0.8], [DESKTOP, 21.6, -1.1], [MOBILE_TABLET, 12.1, -0.4]];
// The canvas lists 7 countries and "Other (4 countries)" for a buyer, which the spec's 8 rows do not allow: Netherlands
// is split from the canvas "Other" (2.2 % = 1.4 + 0.8, -0.7 pp = -0.3 + -0.4).
const G_BUYER = [['USA', 46.0, 1.2], ['GBR', 16.1, -0.3], ['DEU', 12.4, 0.4], ['FRA', 9.0, -0.6], ['UKR', 6.2, 0.8],
    ['SGP', 5.1, -0.9], ['CAN', 3.0, 0.1], ['NLD', 1.4, -0.3]];
const OTHER_BUYER = { count: 3, share: 0.8, delta: -0.4 };
const D_BUYER = [[CTV, 41.9, 3.1], [PHONE, 26.0, -1.2], [DESKTOP, 20.4, -1.3], [MOBILE_TABLET, 11.7, -0.6]];
const G_SELLER = [['GBR', 62.3, 1.4], ['USA', 19.5, -0.8], ['IRL', 9.7, 0.2], ['DEU', 8.5, -0.8]];
const D_SELLER = [[DESKTOP, 44.0, -2.0], [PHONE, 31.2, 1.1], [MOBILE_TABLET, 24.8, 0.9]];
const G_STREAM = [['GBR', 58.4, null], ['USA', 21.7, null], ['DEU', 9.8, null], ['IRL', 6.2, null], ['NLD', 3.9, null]];
const D_STREAM = [[CTV, 71.5, null], [DESKTOP, 16.2, null], [PHONE, 8.9, null], [MOBILE_TABLET, 3.4, null]];
const G_NORTH = [['USA', 54.0, 1.0], ['GBR', 28.0, -0.6], ['CAN', 18.0, -0.4]];
const D_NORTH = [[DESKTOP, 48.0, -1.5], [PHONE, 33.0, 1.0], [MOBILE_TABLET, 19.0, 0.5]];
const G_MANY = [['USA', 36.0, 0.9], ['GBR', 12.5, -0.4], ['DEU', 9.8, 0.2], ['FRA', 7.2, -0.5], ['CAN', 5.6, 0.3],
    ['AUS', 4.9, 0.1], ['SGP', 4.3, 0.4], ['NLD', 3.7, -0.2]];
const OTHER_MANY = { count: 23, share: 16.0, delta: -0.8 };

// Heatmap shape of the canvas: evening peak at 20:00 UTC, weekends about 20 % lower, a little noise.
const SHAPES = {
    exchange: { off: 0, day: 3, boost: 0.05, a: 7.3, b: 1.7, c: 0 },
    manager: { off: 0, day: 3, boost: 0.05, a: 6.1, b: 2.9, c: 0 },
    buyer: { off: 0, day: 2, boost: 0.04, a: 5.1, b: 2.3, c: 0 },
    seller: { off: 1, day: 2, boost: 0.04, a: 5.1, b: 2.3, c: 1 },
};
const shapeOf = (v, d, h) => {
    const hour = 0.3 + (0.7 * (1 + Math.cos(((h - 20 - v.off) / 24) * 2 * Math.PI))) / 2;
    const week = d >= 5 ? 0.8 : 1 + (d === v.day ? v.boost : 0);
    const noise = 0.92 + 0.16 * ((Math.sin(d * v.a + h * v.b + v.c) + 1) / 2);
    return hour * week * noise;
};

// The margin of a month is (bought - sold) / bought of the exchange months, the by-company number (AC-21), not the
// canvas's line; the top-5 shares are the canvas's.
const BUY5 = [68.2, 68.9, 69.4, 70.1, 70.0, 70.8, 71.6, 72.0, 72.5, 73.1, 73.6, 74.0]; // Dec 2025 … Nov 2026 (Traffic.dc.html)
const SELL5 = [49.8, 50.3, 50.1, 50.6, 51.0, 50.7, 51.2, 51.4, 51.0, 51.3, 51.9, 51.6];

const round = (v) => Math.round(v);
const pad = (n) => String(n).padStart(2, '0');

/** Counts of a funnel: `first`, then each step is the previous one times its rate (percent). */
function chain(first, rates) {
    const out = [round(first)];
    rates.forEach((rate, i) => out.push(round((out[i] * rate) / 100)));
    return out;
}

/** How many Mondays … Sundays a closed range of days has (Monday first). */
function daysPerWeekday(from, to) {
    const out = [0, 0, 0, 0, 0, 0, 0];
    for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86400000) {
        out[(new Date(t).getUTCDay() + 6) % 7] += 1;
    }
    return out;
}

/**
 * @param {object} ctx  series and helpers of generate.mjs
 */
export function addTrafficFixtures(ctx) {
    const { files, actorOf, actorIds, distribute, sum, byName, ofManager, MONTHS, EXB, EXS, EXP, SEL, PREV, range, six } = ctx;

    const periodOf = (rng) => ({ from: rng.from, to: rng.to });
    const previousOf = (rng) => ({ from: rng.compFrom, to: rng.compTo });

    /** The 12 months that end with `last`, as {month, margin, top5BuyerShare, top5SellerShare}. */
    function concentration(last) {
        // Dec 2026 (one month after the series) is the partial month, from `exchange-partial-month` (bought 29,810, sold 21,290).
        const series = [...MONTHS, '2026-12'];
        const bought = [...EXB, 29810];
        const sold = [...EXS, 21290];
        const buy5 = [...BUY5, 74.2];
        const sell5 = [...SELL5, 51.8];
        const end = series.indexOf(last);
        const months = series.slice(end - 11, end + 1).map((month, i) => {
            const idx = end - 11 + i;
            return { month, margin: +(((bought[idx] - sold[idx]) / bought[idx]) * 100).toFixed(2), top5BuyerShare: buy5[idx], top5SellerShare: sell5[idx] };
        });
        // The 5 largest buyers of the last full month (Nov 2026), ties by the lower company id.
        const fullMonth = MONTHS.length - 1;
        const buyers = ctx.COMPANIES.filter((c) => c.sides.includes('buyer') && c.B[fullMonth] > 0)
            .sort((a, b) => b.B[fullMonth] - a.B[fullMonth] || a.id - b.id).slice(0, 5)
            .map((c) => ({ companyId: c.id, name: c.name }));
        return { months, top5BuyersMonth: MONTHS[fullMonth], top5Buyers: buyers };
    }

    /** Bars of one list: current and previous values that add up to the totals exactly. */
    function bars(list, total, prevTotal, hasPrevious) {
        const values = distribute(total, list.map((x) => x[1] * 1000));
        const prevShares = list.map((x) => (hasPrevious && x[2] !== null ? Math.max(x[1] - x[2], 0) : 0));
        const previous = hasPrevious && sum(prevShares) > 0 ? distribute(prevTotal, prevShares.map((s) => s * 1000)) : list.map(() => 0);
        return list.map((x, i) => ({ code: x[0], value: values[i], previous: previous[i] }));
    }

    /**
     * Countries (+ other) and devices of the measure: shares of the canvas, values distributed over the totals.
     */
    function lists(G, OTHER, D, total, prevTotal, hasPrevious) {
        const rows = OTHER ? [...G, ['__other', OTHER.share, OTHER.delta]] : G;
        const all = bars(rows, total, prevTotal, hasPrevious);
        const countries = OTHER ? all.slice(0, -1) : all;
        const last = all[all.length - 1];
        return {
            countries,
            other: OTHER ? { count: OTHER.count, value: last.value, previous: last.previous } : null,
            devices: bars(D, total, prevTotal, hasPrevious),
        };
    }

    /** 7 x 24 sums over the period that add up to `total`; `negative` forces one cell below zero. */
    function heatmap(total, shape, days, negative) {
        const weights = [];
        for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) weights.push(days[d] ? shapeOf(SHAPES[shape], d, h) * days[d] : 0);
        let values;
        if (negative) {
            const at = negative.day * 24 + negative.hour;
            weights[at] = 0;
            const rest = distribute(total - negative.value, weights);
            rest[at] = negative.value;
            values = rest;
        } else {
            values = total === 0 ? weights.map(() => 0) : distribute(total, weights);
        }
        return { values: Array.from({ length: 7 }, (_, d) => values.slice(d * 24, d * 24 + 24)), daysPerWeekday: days };
    }

    /**
     * One response.
     * @param {object} s
     * @param {string} s.side  response side
     * @param {string[]} s.steps  step names
     * @param {number[]} s.counts  current counts per step
     * @param {number[]} s.previous  previous counts per step
     * @param {object} s.measure money: [total, previousTotal]; impressions are the funnel's
     */
    function response(s, measure) {
        const impressionsAt = s.steps.indexOf('impressions');
        const money = measure === 'money';
        const total = money ? s.money[0] : s.counts[impressionsAt];
        const previousTotal = money ? s.money[1] : s.previous[impressionsAt];
        const hasData = s.previous.some((v) => v > 0);
        const body = {
            side: s.side,
            period: s.period,
            previousPeriod: { ...s.previousPeriod, hasData },
            partial: s.partial || null,
            funnel: s.steps.map((step, i) => ({ step, count: s.counts[i], previous: s.previous[i] })),
            heatmap: heatmap(total, s.shape, s.days, money ? s.negative : undefined),
            ...lists(s.G, s.OTHER, s.D, total, previousTotal, hasData),
            total,
            previousTotal,
        };
        if (s.concentration) body.concentration = s.concentration;
        return body;
    }

    const put = (id, n, measure, rawRequest, s) => {
        const base = actorOf(id);
        const actor = base.company ? { ...base, company: { id: actorIds[base.company.name], name: base.company.name } } : base;
        const request = { period: s.period, measure, ...rawRequest };
        const file = n === undefined ? `${id}.json` : `${id}.${n}.json`;
        files.set(file, { report: REPORTS.TRAFFIC, actor, request, response: response(s, measure) });
    };
    /** A case in both measures: `<id>.1.json` money, `<id>.2.json` impressions. */
    const putBoth = (id, rawRequest, s) => {
        put(id, 1, 'money', rawRequest, s);
        put(id, 2, 'impressions', rawRequest, s);
    };

    const FIVE = ['requests', 'bids', 'wins', 'impressions', 'clicks'];
    const FOUR = ['requests', 'bids', 'impressions', 'clicks'];
    const days = (rng) => daysPerWeekday(rng.from, rng.to);
    const exConc = concentration(MONTHS[MONTHS.length - 1]);

    // Exchange, Sep–Nov 2026 (Traffic.dc.html "all"): $268.4K net profit, 547M impressions ------------------------
    const exchange = {
        side: 'exchange', steps: FIVE, period: periodOf(range), previousPeriod: previousOf(range), shape: 'exchange', days: days(range),
        counts: [7.12e9, 1.21e9, 582e6, 547e6, 1.37e6],
        previous: chain(6.78e9, [16.6, 49.3, 93.7, 0.24]), // the canvas changes: +0.4, -1.2, +0.3, +0.01 pp
        money: [sum(EXP, SEL), sum(EXP, PREV)],
        G: G_EXCHANGE, OTHER: OTHER_EXCHANGE, D: D_EXCHANGE, concentration: exConc,
    };
    putBoth('traffic-exchange', {}, exchange);

    // Exchange, Apex Demand as a buyer: its net profit (the by-company row), the canvas funnel of "Apex Demand" -------
    const apex = byName('Apex Demand');
    const apexFunnel = {
        steps: FIVE, counts: [1.31e9, 221e6, 104.4e6, 98.2e6, 246e3],
        previous: chain(1.25e9, [16.1, 49.3, 93.9, 0.25]), // +0.8, -2.1, +0.2, 0.0 pp
    };
    putBoth('traffic-exchange-company', { companyId: apex.id, side: 'buyer' }, {
        ...apexFunnel, side: 'buyer', period: periodOf(range), previousPeriod: previousOf(range), shape: 'buyer', days: days(range),
        money: [apex.profit, apex.profitPrev], G: G_BUYER, OTHER: OTHER_BUYER, D: D_BUYER, concentration: exConc,
    });

    // Exchange, account manager 1: that manager's companies, a share of the exchange funnel -----------------------
    {
        const mine = ofManager(1);
        const profit = sum(mine.map((c) => c.profit));
        const profitPrev = sum(mine.map((c) => c.profitPrev));
        const now = profit / sum(EXP, SEL);
        const before = profitPrev / sum(EXP, PREV);
        putBoth('traffic-exchange-manager', { managerId: 1 }, {
            side: 'exchange', steps: FIVE, period: periodOf(range), previousPeriod: previousOf(range), shape: 'manager', days: days(range),
            counts: chain(7.12e9 * now, [17.3, 47.5, 94.2, 0.25]),
            previous: chain(6.78e9 * before, [16.9, 48.6, 93.8, 0.24]),
            money: [profit, profitPrev], G: G_EXCHANGE, OTHER: OTHER_EXCHANGE, D: D_EXCHANGE, concentration: exConc,
        });
    }

    // Buyer · Apex Demand: its own spend (dspSpend); the same funnel and shares as the exchange sees ----------------
    putBoth('traffic-buyer-apex', {}, {
        ...apexFunnel, side: 'buyer', period: periodOf(range), previousPeriod: previousOf(range), shape: 'buyer', days: days(range),
        money: [apex.bought, apex.boughtPrev], G: G_BUYER, OTHER: OTHER_BUYER, D: D_BUYER,
    });

    // Seller · StreamNest TV: a new seller (first deals in Oct 2026), previous period empty -----------------------
    const stream = byName('StreamNest TV');
    putBoth('traffic-seller-streamnest', {}, {
        side: 'seller', steps: FOUR, period: periodOf(range), previousPeriod: previousOf(range), shape: 'seller', days: days(range),
        counts: [308e6, 53.3e6, 23.7e6, 59e3], // 23.7M impressions = the cabinet's months (9.1M + 14.6M); fill rate 7.7 %
        previous: [0, 0, 0, 0],
        money: [stream.sold, 0], G: G_STREAM, OTHER: null, D: D_STREAM,
    });

    // Both · BrightBid, one side at a time ---------------------------------------------------------------------------
    const bb = byName('BrightBid');
    putBoth('traffic-both-brightbid-seller', { side: 'seller' }, {
        side: 'seller', steps: FOUR, period: periodOf(range), previousPeriod: previousOf(range), shape: 'seller', days: days(range),
        counts: [388e6, 64.1e6, 29.4e6, 71e3],
        previous: chain(372e6, [16.9, 44.8, 0.24]), // the canvas changes: -0.4, +1.1, 0.0 pp
        money: [bb.sold, bb.soldPrev], G: G_SELLER, OTHER: null, D: D_SELLER,
    });
    putBoth('traffic-both-brightbid-buyer', { side: 'buyer' }, {
        side: 'buyer', steps: FIVE, period: periodOf(range), previousPeriod: previousOf(range), shape: 'buyer', days: days(range),
        counts: [1.22e9, 214e6, 103.9e6, 96.6e6, 232e3],
        previous: chain(1.19e9, [16.9, 47.7, 93.4, 0.24]), // +0.6, +0.9, -0.4, 0.0 pp
        money: [bb.bought, bb.boughtPrev], G: G_BUYER, OTHER: OTHER_BUYER, D: D_BUYER,
    });

    // Empty: Kiwi Local (seller 114, never activated) has no traffic in the period ----------------------------------
    put('traffic-empty', undefined, 'money', { companyId: 114, side: 'seller' }, {
        side: 'seller', steps: FOUR, period: periodOf(range), previousPeriod: previousOf(range), shape: 'seller', days: days(range),
        counts: [0, 0, 0, 0], previous: [0, 0, 0, 0], money: [0, 0], G: [], OTHER: null, D: [], concentration: exConc,
    });

    // Partial: December so far, 1–3 (the canvas) and 1–2 (the stories' clock is 2026-12-02) --------------------------
    for (const [n, last] of [[1, 3], [2, 2]]) {
        const to = `2026-12-${pad(last)}`;
        const rng = { from: '2026-12-01', to };
        const perDay = 3145; // Dec 1–2 is $6,290 in `exchange-partial-month`
        const first = (7.12e9 / 91) * last;
        put('traffic-partial', n, 'money', {}, {
            side: 'exchange', steps: FIVE, period: rng, previousPeriod: { from: '2026-11-01', to: `2026-11-${pad(last)}` },
            partial: { from: '2026-12-01', to, days: last }, shape: 'exchange', days: daysPerWeekday(rng.from, rng.to),
            counts: chain(first * 1.04, [17.0, 48.1, 94.0, 0.25]),
            previous: chain(first, [16.6, 49.3, 93.7, 0.24]),
            money: [perDay * last, round((EXP[EXP.length - 1] / 30) * last)],
            G: G_EXCHANGE, OTHER: OTHER_EXCHANGE, D: D_EXCHANGE, concentration: concentration('2026-12'),
        });
    }

    // Loss-making hour: NorthPeak News as a seller, Sep–Nov 2026; Sunday 05:00 UTC lost money. (Lumen Apps, the loss-making
    // company, has a negative total in Sep–Nov, and the 12-month card needs months before the series starts for Jun–Aug.)
    {
        const north = byName('NorthPeak News');
        const impressions = (idx) => round((sum(north.S, idx) / 2.1) * 1000); // an assumed CPM of $2.10, as BrightBid's
        put('traffic-loss-hour', undefined, 'money', { companyId: north.id, side: 'seller' }, {
            side: 'seller', steps: FOUR, period: periodOf(range), previousPeriod: previousOf(range), shape: 'seller', days: days(range),
            counts: chain(impressions(SEL) / (0.168 * 0.45), [16.8, 45.0, 0.25]),
            previous: chain(impressions(PREV) / (0.17 * 0.44), [17.0, 44.0, 0.25]),
            money: [north.profit, north.profitPrev], negative: { day: 6, hour: 5, value: -1560 }, // -$120 a Sunday, 13 Sundays
            G: G_NORTH, OTHER: null, D: D_NORTH, concentration: exConc,
        });
    }

    // Many countries: Jun–Nov 2026, 23 countries beyond the 8 largest -----------------------------------------------------
    {
        const nets = [sum(EXP, [6, 7, 8, 9, 10, 11]), sum(EXP, [0, 1, 2, 3, 4, 5])];
        put('traffic-many-countries', undefined, 'money', {}, {
            side: 'exchange', steps: FIVE, period: periodOf(six), previousPeriod: previousOf(six), shape: 'exchange', days: days(six),
            counts: chain(7.12e9 * 2.0, [17.0, 48.1, 94.0, 0.25]), previous: chain(6.78e9 * 1.9, [16.6, 49.3, 93.7, 0.24]),
            money: nets, G: G_MANY, OTHER: OTHER_MANY, D: D_EXCHANGE, concentration: exConc,
        });
    }

    // Reference list ---------------------------------------------------------------------------------------------------------
    files.set('reference-device-types.json', {
        report: 'reference/device-types', actor: actorOf('reference-device-types'), request: {}, response: DEVICE_TYPES,
    });
}
