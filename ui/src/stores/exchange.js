// Exchange loaders: requests → ReportPage → view models (viewModels.js). Pure async functions of a report
// client; the composables add Vue state on top.
import { DIMENSIONS as D, METRICS as M } from '../api/contract.js';
import { compactMoney } from './format.js';
import { at, delta, firstActiveMonth, monthPoint, num, periodsOf, pointsDelta, previous } from './mapping.js';
import { currentMonth, dayLabel, lastFullMonths, monthLabel, monthLong, periodOptions, resolvePeriod } from './periods.js';
import * as R from './requests.js';

const REPORT = 'by-company';

/** Account managers of the seed (users 1–4), for the manager filter. */
export const MANAGERS = Object.freeze([
    { id: 1, name: 'Olivia Carter' }, { id: 2, name: 'Liam Brooks' }, { id: 3, name: 'Sofia Martinez' }, { id: 4, name: 'Noah Bennett' },
]);

const REGION_LABEL = { EU: 'Europe', US_EAST: 'US East', US_WEST: 'US West', APAC: 'Asia-Pacific' };

/** @returns {import('./viewModels.js').Filters} */
export function exchangeFilters(today, overrides = {}) {
    const [first] = periodOptions(today);
    return {
        reportType: 'by-company', period: first.value, groupBy: 'month', managerId: null,
        // Loss-making rows hidden by default, as today (redesign *Numbers*; RPT-04 waits for a PDR).
        showLossMaking: false,
        ...overrides,
        options: { periods: periodOptions(today), managers: MANAGERS },
    };
}

const year12 = (today) => lastFullMonths(today, 12);
const sides = (row) => String(row[D.COMPANY_SIDES] || '').split(',').filter(Boolean);

/** Skeleton of ExchangeTotals for a state without data (loading, empty, no-data, error, forbidden). */
export function exchangeTotalsSkeleton(today, filters, status) {
    const range = resolvePeriod(filters.period, today);
    return {
        status: { periodLabel: range.label, ...status },
        periodLabel: range.label,
        previousPeriodLabel: range.previousLabel,
        hero: null, calculation: null, months: [], partialMonth: null, rows: [], total: null,
        filters,
    };
}

/** @returns {Promise<import('./viewModels.js').ExchangeTotals>} */
export async function loadExchangeTotals(client, { today, filters }) {
    const range = resolvePeriod(filters.period, today);
    const skeleton = (status) => exchangeTotalsSkeleton(today, filters, status);
    const [totalsPage, monthsPage, partialPage, companiesPage, sparkPage] = await Promise.all([
        client.run(REPORT, R.exchangeTotalsRequest(range)),
        client.run(REPORT, R.exchangeMonthsRequest(today)),
        client.run(REPORT, R.exchangePartialMonthRequest(today)),
        client.run(REPORT, R.exchangeCompaniesRequest(range, filters)),
        client.run(REPORT, R.exchangeSparklinesRequest(today)),
    ]);
    const monthsRow = monthsPage.data[0];
    if (!monthsRow) return skeleton({ state: 'no-data' });
    const t = totalsPage.data[0];
    if (!t || !companiesPage.data.length) {
        // Activity only starts after the period: "no data yet", with the month it starts (read from the 12 months).
        const starts = firstActiveMonth(monthsRow, year12(today), M.NET_PROFIT);
        if (starts && starts > range.months[range.months.length - 1]) return skeleton({ state: 'no-data', dataStartsLabel: monthLabel(starts) });
        return skeleton({ state: 'empty', lossMakingShown: filters.showLossMaking });
    }

    const prevLabel = range.previousLabel;
    const heroDelta = delta(num(t.netProfit), previous(t, M.NET_PROFIT), prevLabel);
    const year = lastFullMonths(today, 12);
    const months = year.map((m) => monthPoint(m, range.months, {
        bought: at(monthsRow, m, M.DSP_SPEND), sold: at(monthsRow, m, M.SSP_SPEND),
        gross: at(monthsRow, m, M.PROFIT), netProfit: at(monthsRow, m, M.NET_PROFIT),
    }));
    const partial = partialPage.data[0];
    const spark = new Map(sparkPage.data.map((r) => [r[D.COMPANY_ID], year.map((m) => at(r, m, M.NET_PROFIT) || 0)]));
    const rows = companiesPage.data.map((r) => ({
        id: r[D.COMPANY_ID],
        name: r[D.COMPANY_NAME],
        sides: sides(r),
        sold: num(r[M.SSP_SPEND]),
        bought: num(r[M.DSP_SPEND]),
        // Previous-period amounts of the response: the share card compares each company's share with its share then.
        soldPrevious: previous(r, M.SSP_SPEND),
        boughtPrevious: previous(r, M.DSP_SPEND),
        net: num(r[M.NET_BOUGHT_SOLD]),
        netProfit: num(r[M.NET_PROFIT]),
        delta: delta(num(r[M.NET_PROFIT]), previous(r, M.NET_PROFIT), prevLabel),
        sparkline: spark.get(r[D.COMPANY_ID]) || year.map(() => 0),
        endpoints: null,
    }));
    return {
        status: { state: 'ready', periodLabel: range.label },
        periodLabel: range.label,
        previousPeriodLabel: prevLabel,
        hero: { netProfit: num(t.netProfit), delta: heroDelta },
        calculation: {
            bought: num(t.dspSpend), boughtDelta: delta(num(t.dspSpend), previous(t, M.DSP_SPEND), prevLabel),
            sold: num(t.sspSpend), soldDelta: delta(num(t.sspSpend), previous(t, M.SSP_SPEND), prevLabel),
            gross: num(t.profit),
            margin: num(t.margin), marginDelta: pointsDelta(num(t.margin), previous(t, M.MARGIN), prevLabel),
            deduction: num(t.netProfitDeduction),
            netProfit: num(t.netProfit),
        },
        months,
        partialMonth: partial ? { label: monthLong(currentMonth(today)), value: num(partial.netProfit) } : null,
        rows,
        total: { companies: rows.length, sold: num(t.sspSpend), bought: num(t.dspSpend), netProfit: num(t.netProfit), delta: heroDelta },
        filters,
    };
}

/** Endpoint rows of one company (drill-down) and the note under them. */
export async function loadEndpoints(client, { today, filters, companyId }) {
    const range = resolvePeriod(filters.period, today);
    const [page, monthsPage] = await Promise.all([
        client.run(REPORT, R.endpointsRequest(range, companyId)),
        client.run(REPORT, R.endpointMonthsRequest(today, companyId)),
    ]);
    const year = year12(today);
    const series = new Map(monthsPage.data.map((r) => [r[D.ENDPOINT_ID], year.map((m) => at(r, m, M.NET_PROFIT) || 0)]));
    const endpoints = page.data.map((r) => ({
        id: r[D.ENDPOINT_ID],
        name: `${REGION_LABEL[r[D.ENDPOINT_REGION]] || r[D.ENDPOINT_REGION]} · ${r[D.ENDPOINT_PROTOCOL]}`,
        meta: r[D.ENDPOINT_SIDE] === 'buyer' ? 'Buyer endpoint' : 'Seller endpoint',
        side: r[D.ENDPOINT_SIDE],
        sold: num(r[M.SSP_SPEND]),
        bought: num(r[M.DSP_SPEND]),
        net: num(r[M.NET_BOUGHT_SOLD]),
        netProfit: num(r[M.NET_PROFIT]),
        delta: delta(num(r[M.NET_PROFIT]), previous(r, M.NET_PROFIT), range.previousLabel),
        sparkline: series.get(r[D.ENDPOINT_ID]) || year.map(() => 0),
    }));
    const nb = endpoints.filter((e) => e.side === 'buyer').length;
    const parts = [nb && `${nb} buyer`, endpoints.length - nb && `${endpoints.length - nb} seller`].filter(Boolean).join(', ');
    const subNote = endpoints.length === 1
        ? 'One endpoint: same as the company row.'
        : `${endpoints.length} endpoints (${parts}), they add up to the company row.`;
    return { endpoints, subNote };
}

/** Periods (columns) above which the grid gives way to "Switch to Month" (redesign AC-18). */
export const MAX_PERIODS = 13;

/** 'Sep 2026' (month), 'W36' (ISO week) or 'Sep 1' (day) of a pivoted period key. */
const periodLabel = (key, groupBy) => {
    if (groupBy === 'week') return `W${key.slice(5)}`;
    return key.length === 7 ? monthLabel(key) : dayLabel(key);
};

/** @returns {Promise<import('./viewModels.js').ExchangeByPeriod>} */
export async function loadExchangeByPeriod(client, { today, filters, metric }) {
    const range = resolvePeriod(filters.period, today);
    const base = { metric, periods: [], rows: [], totalRow: null, guard: { tooMany: false, columns: 0 }, filters };
    const status = (s) => ({ periodLabel: range.label, ...s });
    const group = filters.groupBy;
    const hasTotals = metric !== M.NET_BOUGHT_SOLD;
    const totalsPage = hasTotals ? await client.run(REPORT, R.byPeriodTotalsRequest(range, metric, group, filters)) : null;
    const totalsRow = totalsPage && totalsPage.data[0];
    if (hasTotals && !totalsRow) return { ...base, status: status({ state: 'no-data' }) };
    if (totalsRow) {
        const columns = periodsOf(totalsRow, metric).length;
        if (columns > MAX_PERIODS) {
            return {
                ...base,
                status: status({ state: 'ready' }),
                guard: { tooMany: true, columns },
                totalRow: { values: [], total: num(totalsRow[metric]), delta: delta(num(totalsRow[metric]), previous(totalsRow, metric), range.previousLabel) },
            };
        }
    }
    const page = await client.run(REPORT, R.byPeriodCompaniesRequest(range, metric, group, filters));
    if (!page.data.length) return { ...base, status: status({ state: 'empty', lossMakingShown: filters.showLossMaking }) };
    const keys = periodsOf(totalsRow || page.data[0], metric);
    if (keys.length > MAX_PERIODS) return { ...base, status: status({ state: 'ready' }), guard: { tooMany: true, columns: keys.length } };
    const current = currentMonth(today);
    return {
        ...base,
        status: status({ state: 'ready' }),
        periods: keys.map((key) => ({ key, label: periodLabel(key, group), partial: group !== 'week' && key.startsWith(current) })),
        rows: page.data.map((r) => ({
            id: r[D.COMPANY_ID],
            name: r[D.COMPANY_NAME],
            sides: sides(r),
            values: keys.map((key) => at(r, key, metric)),
            total: num(r[metric]),
            delta: delta(num(r[metric]), previous(r, metric), range.previousLabel),
        })),
        totalRow: totalsRow
            ? { values: keys.map((key) => at(totalsRow, key, metric)), total: num(totalsRow[metric]),
                delta: delta(num(totalsRow[metric]), previous(totalsRow, metric), range.previousLabel) }
            : { values: keys.map(() => null), total: null, delta: { kind: 'none', percent: null, previous: null } },
        guard: { tooMany: false, columns: keys.length },
    };
}

const COUNTERPART_TITLE = { buyer: 'Sellers it bought from', seller: 'Buyers of its traffic' };
const TOP = 5;

function accountsSentence(name, s) {
    if (s.length === 2) return `Buyer and seller accounts of ${name}, shown together.`;
    return s[0] === 'buyer' ? `Buyer account “${name}”. No seller account.` : `Seller account “${name}”. No buyer account.`;
}

/**
 * Company panel. Counterparts: the response lists every counterpart; the first 5 are shown and the rest are
 * folded into "Other (n)"; share = amount ÷ the company's own side, both from the response.
 * @returns {Promise<import('./viewModels.js').CompanyPanel>}
 */
export async function loadCompanyPanel(client, { today, filters, companyId }) {
    const range = resolvePeriod(filters.period, today);
    const [companyPage, monthsPage] = await Promise.all([
        client.run(REPORT, R.companyRequest(range, companyId)),
        client.run(REPORT, R.companyMonthsRequest(today, companyId)),
    ]);
    const c = companyPage.data[0];
    if (!monthsPage.data.length) return { status: { state: 'no-data', periodLabel: range.label }, id: companyId };
    if (!c) return { status: { state: 'empty', periodLabel: range.label }, id: companyId };
    const s = sides(c);
    const [sidesPage, ...counterpartPages] = await Promise.all([
        client.run(REPORT, R.companySidesRequest(range, companyId)),
        ...s.map((side) => client.run(REPORT, R.counterpartsRequest(range, companyId, side))),
    ]);
    const netProfit = num(c[M.NET_PROFIT]);
    const lossMaking = netProfit < 0;
    const bySide = Object.fromEntries(sidesPage.data.map((r) => [r[D.SIDE], num(r[M.NET_PROFIT])]));
    const m = monthsPage.data[0];
    const counterparts = s.map((side, i) => {
        const metric = side === 'buyer' ? M.DSP_SPEND : M.SSP_SPEND;
        const sideTotal = num(c[metric]);
        const list = counterpartPages[i].data.map((r) => ({ id: r[D.COUNTERPART_COMPANY_ID], name: r[D.COUNTERPART_COMPANY_NAME], amount: num(r[metric]) }));
        const rest = list.slice(TOP);
        const items = list.slice(0, TOP);
        if (rest.length) items.push({ id: null, name: `Other (${rest.length})`, amount: rest.reduce((a, x) => a + x.amount, 0) });
        return {
            title: `${COUNTERPART_TITLE[side]}, of ${compactMoney(sideTotal)}`,
            side,
            items: items.map((x) => ({ ...x, share: sideTotal ? Math.round((x.amount / sideTotal) * 1000) / 10 : 0 })),
        };
    });
    return {
        status: { state: 'ready', periodLabel: range.label },
        id: c[D.COMPANY_ID],
        name: c[D.COMPANY_NAME],
        sides: s,
        accounts: accountsSentence(c[D.COMPANY_NAME], s),
        sold: num(c[M.SSP_SPEND]),
        bought: num(c[M.DSP_SPEND]),
        net: num(c[M.NET_BOUGHT_SOLD]),
        netProfit,
        split: lossMaking ? null : { onPurchases: bySide.buyer || 0, onSales: bySide.seller || 0 },
        lossMaking,
        months: lastFullMonths(today, 12).map((mo) => monthPoint(mo, range.months, {
            bought: s.includes('buyer') ? at(m, mo, M.DSP_SPEND) : null,
            sold: s.includes('seller') ? at(m, mo, M.SSP_SPEND) : null,
            netProfit: at(m, mo, M.NET_PROFIT),
        })),
        counterparts,
    };
}
