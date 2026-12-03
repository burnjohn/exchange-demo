// Cabinet loaders (buyer, seller, both-sided): requests → ReportPage → view models (viewModels.js).
import { METRICS as M } from '../api/contract.js';
import { compactMoney } from './format.js';
import { CABINET_LABEL, PERSONA_LABEL, at, delta, monthPoint, num, previous } from './mapping.js';
import { currentMonth, lastFullMonths, monthLabel, monthLong, resolvePeriod } from './periods.js';
import * as R from './requests.js';

const REPORT = 'by-company';
const SIDE = {
    buyer: { spend: M.DSP_SPEND, cpm: M.ECPM_DSP, point: 'bought' },
    seller: { spend: M.SSP_SPEND, cpm: M.ECPM_SSP, point: 'sold' },
};

export const CABINET_ROUTES = Object.freeze({ buyer: '/cabinet/purchases', seller: '/cabinet/sales', both: '/cabinet' });

/**
 * @param {string} [page] the cabinet page shown: 'buyer', 'seller' or 'both'; defaults to the actor's own one.
 * @returns {import('./viewModels.js').CabinetHeader}
 */
export function cabinetHeader(actor, page = actor.persona) {
    const pages = actor.persona === 'both' ? ['both', 'seller', 'buyer'] : [actor.persona];
    return {
        persona: actor.persona,
        personaLabel: PERSONA_LABEL[actor.persona],
        company: actor.company.name,
        nav: pages.map((p) => ({ label: CABINET_LABEL[p], to: CABINET_ROUTES[p], current: p === page })),
    };
}

export function cabinetSkeleton(actor, today, period, status, page) {
    const range = resolvePeriod(period, today);
    return {
        status: { periodLabel: range.label, ...status },
        header: cabinetHeader(actor, page),
        periodLabel: range.label,
        hero: null, supporting: null, sold: null, bought: null, months: [], partialMonth: null, table: [], tableTotal: null,
    };
}

/** Totals, 12 months and the month so far of one side. */
async function fetchSide(client, side, today, range, as) {
    const options = as ? { as } : undefined;
    const [totals, months, partial] = await Promise.all([
        client.run(REPORT, R.sideTotalsRequest(range, side), options),
        client.run(REPORT, R.sideMonthsRequest(today, side), options),
        client.run(REPORT, R.sidePartialMonthRequest(today, side), options),
    ]);
    return { t: totals.data[0], m: months.data[0], p: partial.data[0] };
}

const firstActive = (m, months, metric) => months.find((mo) => (at(m, mo, metric) || 0) > 0);

/** Buyer (My purchases) or seller (My sales) cabinet. @returns {Promise<import('./viewModels.js').SideCabinet>} */
export async function loadSideCabinet(client, { actor, today, period, side }) {
    const range = resolvePeriod(period, today);
    const { spend, cpm, point } = SIDE[side];
    // `both` is a UI persona: the API runs a both-sided company's own purchases as buyer, its sales as seller.
    const { t, m, p } = await fetchSide(client, side, today, range, actor.persona === 'both' ? side : undefined);
    const skeleton = (status) => cabinetSkeleton(actor, today, period, status, side);
    if (!m) return skeleton({ state: 'no-data' });
    if (!t || !num(t[spend])) return skeleton({ state: 'empty' });
    const year = lastFullMonths(today, 12);
    const first = firstActive(m, year, spend);
    const heroDelta = delta(num(t[spend]), previous(t, spend), range.previousLabel);
    if (heroDelta.kind === 'new' && first) heroDelta.firstMonthLabel = monthLabel(first);
    const newestFirst = [...range.months].reverse();
    return {
        status: { state: 'ready', periodLabel: range.label },
        header: cabinetHeader(actor, side),
        periodLabel: range.label,
        hero: { value: num(t[spend]), delta: heroDelta },
        supporting: {
            impressions: num(t[M.IMPRESSIONS]),
            impressionsDelta: delta(num(t[M.IMPRESSIONS]), previous(t, M.IMPRESSIONS), range.previousLabel),
            cpm: num(t[cpm]),
            cpmDelta: delta(num(t[cpm]), previous(t, cpm), range.previousLabel),
        },
        months: year.map((mo) => monthPoint(mo, range.months, {
            [point]: at(m, mo, spend) || 0, impressions: at(m, mo, M.IMPRESSIONS) || 0, cpm: at(m, mo, cpm),
        })),
        partialMonth: p ? { label: monthLong(currentMonth(today)), value: num(p[spend]) } : null,
        table: newestFirst.map((mo, i) => {
            const before = i + 1 < newestFirst.length ? newestFirst[i + 1] : year[year.indexOf(mo) - 1];
            return {
                label: monthLabel(mo),
                value: at(m, mo, spend) || 0,
                impressions: at(m, mo, M.IMPRESSIONS) || 0,
                cpm: at(m, mo, cpm),
                change: delta(at(m, mo, spend), before ? at(m, before, spend) : null),
            };
        }),
        tableTotal: { value: num(t[spend]), impressions: num(t[M.IMPRESSIONS]), cpm: num(t[cpm]) },
    };
}

/**
 * Both-sided cabinet (My numbers): the seller side runs as seller, the buyer side as buyer, with the company's
 * own id. The hero and the table's last column read `netBoughtSold` (a both-sided company may ask it for itself,
 * redesign A2): no subtraction of the two sides here. The screen says "Sold − bought" and the metric is bought −
 * sold, so the sign is turned for display, nothing else.
 * @returns {Promise<import('./viewModels.js').BothCabinet>}
 */
export async function loadBothCabinet(client, { actor, today, period }) {
    const range = resolvePeriod(period, today);
    const [sold, bought, netTotals, netMonths] = await Promise.all([
        fetchSide(client, 'seller', today, range, 'seller'),
        fetchSide(client, 'buyer', today, range, 'buyer'),
        client.run(REPORT, R.bothNetTotalsRequest(range), { as: 'buyer' }),
        client.run(REPORT, R.bothNetMonthsRequest(today), { as: 'buyer' }),
    ]);
    const nt = netTotals.data[0];
    const nm = netMonths.data[0];
    const soldMinusBought = (value) => (value === null || value === undefined ? null : 0 - value);
    const skeleton = (status) => ({ ...cabinetSkeleton(actor, today, period, status), links: { sales: CABINET_ROUTES.seller, purchases: CABINET_ROUTES.buyer } });
    if (!sold.m && !bought.m) return skeleton({ state: 'no-data' });
    const s = num(sold.t && sold.t[M.SSP_SPEND]) || 0;
    const b = num(bought.t && bought.t[M.DSP_SPEND]) || 0;
    if (!s && !b) return skeleton({ state: 'empty' });
    const value = soldMinusBought(num(nt && nt[M.NET_BOUGHT_SOLD])) ?? 0;
    const sentence = value < 0
        ? `You bought ${compactMoney(-value)} more than you sold.`
        : value > 0 ? `You sold ${compactMoney(value)} more than you bought.` : 'You sold as much as you bought.';
    const year = lastFullMonths(today, 12);
    const monthSold = (mo) => at(sold.m, mo, M.SSP_SPEND) || 0;
    const monthBought = (mo) => at(bought.m, mo, M.DSP_SPEND) || 0;
    const sPrev = previous(sold.t, M.SSP_SPEND);
    const bPrev = previous(bought.t, M.DSP_SPEND);
    const netPrev = soldMinusBought(previous(nt, M.NET_BOUGHT_SOLD));
    return {
        status: { state: 'ready', periodLabel: range.label },
        header: cabinetHeader(actor),
        periodLabel: range.label,
        hero: { value, sentence, previous: netPrev, previousLabel: range.previousLabel },
        sold: { value: s, delta: delta(s, sPrev, range.previousLabel) },
        bought: { value: b, delta: delta(b, bPrev, range.previousLabel) },
        months: year.map((mo) => monthPoint(mo, range.months, { sold: monthSold(mo), bought: monthBought(mo), net: soldMinusBought(at(nm, mo, M.NET_BOUGHT_SOLD)) })),
        // "December so far": no `netBoughtSold` fixture for the partial month (gap, see hand-off): still sold − bought of the two answers.
        partialMonth: sold.p || bought.p
            ? { label: monthLong(currentMonth(today)), value: (num(sold.p && sold.p[M.SSP_SPEND]) || 0) - (num(bought.p && bought.p[M.DSP_SPEND]) || 0) }
            : null,
        table: [...range.months].reverse().map((mo) => ({ label: monthLabel(mo), sold: monthSold(mo), bought: monthBought(mo), net: soldMinusBought(at(nm, mo, M.NET_BOUGHT_SOLD)) ?? 0 })),
        links: { sales: CABINET_ROUTES.seller, purchases: CABINET_ROUTES.buyer },
    };
}
