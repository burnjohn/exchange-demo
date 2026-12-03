// The report requests the stores send. One builder per question a screen asks; the mock fixtures are generated
// from the same builders (src/mocks/generate.mjs), so a store and its fixture never drift apart.
import { DIMENSIONS as D, FILTERS, METRICS as M } from '../api/contract.js';
import { currentMonth, lastDay, lastFullMonths } from './periods.js';

/** Metrics of each cabinet side, all inside PERSONA_ALLOWED. */
export const SIDE_METRICS = Object.freeze({
    buyer: Object.freeze([M.DSP_SPEND, M.IMPRESSIONS, M.ECPM_DSP]),
    seller: Object.freeze([M.SSP_SPEND, M.IMPRESSIONS, M.ECPM_SSP]),
});

/** Metrics of the By-period switch. */
export const PERIOD_METRICS = Object.freeze([M.NET_PROFIT, M.DSP_SPEND, M.SSP_SPEND, M.NET_BOUGHT_SOLD]);

const COMPANY_METRICS = Object.freeze([M.SSP_SPEND, M.DSP_SPEND, M.NET_BOUGHT_SOLD, M.NET_PROFIT]);

const withComparison = (range) => ({
    dateFrom: range.from,
    dateTo: range.to,
    dateFromComparison: range.compFrom,
    dateToComparison: range.compTo,
    comparison: true,
});

const lastTwelve = (today) => {
    const months = lastFullMonths(today, 12);
    return { dateFrom: `${months[0]}-01`, dateTo: lastDay(months[11]) };
};

const companyFilter = (id) => ({ name: D.COMPANY_ID, operator: '=', value: id });

// Exchange ------------------------------------------------------------------------------------------------

export const exchangeTotalsRequest = (range) => ({
    ...withComparison(range),
    dimensions: [],
    metrics: [M.DSP_SPEND, M.SSP_SPEND, M.PROFIT, M.MARGIN, M.NET_PROFIT_DEDUCTION, M.NET_PROFIT],
});

export const exchangeMonthsRequest = (today) => ({
    ...lastTwelve(today),
    dimensions: [D.DATE_MONTH],
    metrics: [M.DSP_SPEND, M.SSP_SPEND, M.PROFIT, M.NET_PROFIT_DEDUCTION, M.NET_PROFIT],
    dateGroup: 'month',
});

export const exchangePartialMonthRequest = (today) => ({
    dateFrom: `${currentMonth(today)}-01`,
    dateTo: today,
    dimensions: [],
    metrics: [M.DSP_SPEND, M.SSP_SPEND, M.NET_PROFIT],
});

export function exchangeCompaniesRequest(range, filterState = {}) {
    const filters = companyFilters(filterState);
    return {
        ...withComparison(range),
        dimensions: [D.COMPANY_ID, D.COMPANY_NAME, D.COMPANY_SIDES],
        metrics: [...COMPANY_METRICS],
        ...(filters.length ? { filters } : {}),
        orderField: M.NET_PROFIT,
        orderDirection: 'desc',
    };
}

export const exchangeSparklinesRequest = (today) => ({
    ...lastTwelve(today),
    dimensions: [D.COMPANY_ID, D.DATE_MONTH],
    metrics: [M.NET_PROFIT],
    dateGroup: 'month',
});

/** The date dimension of a By period request: week has its own, month and day keep `dateMonth` + `dateGroup`. */
const periodDimension = (dateGroup) => (dateGroup === 'week' ? D.DATE_WEEK : D.DATE_MONTH);

/** The side a report type keeps: by buyer = buyer accounts only, by seller = seller accounts only. */
export const SIDE_OF_REPORT = Object.freeze({ 'by-buyer': 'buyer', 'by-seller': 'seller' });

/** Filters of the company rows: loss-making hidden (netProfit > 0) first, then the account manager, then the side. */
export function companyFilters({ showLossMaking = false, managerId = null, reportType = 'by-company' } = {}) {
    const filters = [];
    if (!showLossMaking) filters.push({ name: M.NET_PROFIT, operator: '>', value: 0 });
    if (managerId !== null) filters.push({ name: FILTERS.ACCOUNT_MANAGER_ID, operator: '=', value: managerId });
    if (SIDE_OF_REPORT[reportType]) filters.push({ name: FILTERS.SIDE, operator: '=', value: SIDE_OF_REPORT[reportType] });
    return filters;
}

export function byPeriodCompaniesRequest(range, metric, dateGroup = 'month', filterState) {
    const filters = filterState ? companyFilters(filterState) : [];
    return {
        ...withComparison(range),
        dimensions: [D.COMPANY_ID, D.COMPANY_NAME, D.COMPANY_SIDES, periodDimension(dateGroup)],
        metrics: [metric],
        dateGroup,
        ...(filters.length ? { filters } : {}),
        orderField: metric,
        orderDirection: 'desc',
    };
}

/** The Total row ignores the loss-making filter (the server answers it the same); only the manager applies. */
export function byPeriodTotalsRequest(range, metric, dateGroup = 'month', { managerId = null } = {}) {
    return {
        ...withComparison(range),
        dimensions: [periodDimension(dateGroup)],
        metrics: [metric],
        dateGroup,
        ...(managerId !== null ? { filters: [{ name: FILTERS.ACCOUNT_MANAGER_ID, operator: '=', value: managerId }] } : {}),
    };
}

// Company panel and drill-down (exchange only) ------------------------------------------------------------

export const companyRequest = (range, id) => ({
    dateFrom: range.from,
    dateTo: range.to,
    dimensions: [D.COMPANY_ID, D.COMPANY_NAME, D.COMPANY_SIDES],
    metrics: [...COMPANY_METRICS],
    filters: [companyFilter(id)],
});

export const companySidesRequest = (range, id) => ({
    dateFrom: range.from,
    dateTo: range.to,
    dimensions: [D.SIDE],
    metrics: [M.NET_PROFIT],
    filters: [companyFilter(id)],
});

export const companyMonthsRequest = (today, id) => ({
    ...lastTwelve(today),
    dimensions: [D.DATE_MONTH],
    metrics: [...COMPANY_METRICS],
    filters: [companyFilter(id)],
    dateGroup: 'month',
});

/** Counterparts of one side of a company: what it bought from sellers (buyer) or sold to buyers (seller). */
export function counterpartsRequest(range, id, side) {
    const metric = side === 'buyer' ? M.DSP_SPEND : M.SSP_SPEND;
    return {
        dateFrom: range.from,
        dateTo: range.to,
        dimensions: [D.COUNTERPART_COMPANY_ID, D.COUNTERPART_COMPANY_NAME],
        metrics: [metric],
        filters: [companyFilter(id), { name: D.SIDE, operator: '=', value: side }],
        orderField: metric,
        orderDirection: 'desc',
    };
}

/** Endpoints × months of one company: the 12 monthly net profit values of each endpoint row (its sparkline). */
export const endpointMonthsRequest = (today, id) => ({
    ...companyMonthsRequest(today, id),
    dimensions: [D.ENDPOINT_ID, D.DATE_MONTH],
    metrics: [M.NET_PROFIT],
});

export const endpointsRequest = (range, id) => ({
    ...withComparison(range),
    dimensions: [D.ENDPOINT_ID, D.ENDPOINT_SIDE, D.ENDPOINT_REGION, D.ENDPOINT_PROTOCOL],
    metrics: [...COMPANY_METRICS],
    filters: [companyFilter(id)],
    orderField: M.NET_PROFIT,
    orderDirection: 'desc',
});

// Cabinets (buyer / seller; the both-sided cabinet runs the seller and buyer ones) ---------------------------

export const sideTotalsRequest = (range, side) => ({
    ...withComparison(range),
    dimensions: [],
    metrics: [...SIDE_METRICS[side]],
});

export const sideMonthsRequest = (today, side) => ({
    ...lastTwelve(today),
    dimensions: [D.DATE_MONTH],
    metrics: [...SIDE_METRICS[side]],
    dateGroup: 'month',
});

export const sidePartialMonthRequest = (today, side) => ({
    dateFrom: `${currentMonth(today)}-01`,
    dateTo: today,
    dimensions: [],
    metrics: [...SIDE_METRICS[side]],
});

/**
 * A both-sided company's own sold − bought: `netBoughtSold` alone (no ratio beside it), run as buyer or seller.
 * Totals of the period and 12 months.
 */
export const bothNetTotalsRequest = (range) => ({ ...sideTotalsRequest(range, 'buyer'), metrics: [M.NET_BOUGHT_SOLD] });
export const bothNetMonthsRequest = (today) => ({ ...sideMonthsRequest(today, 'buyer'), metrics: [M.NET_BOUGHT_SOLD] });

// Traffic charts (spec 2026-12-03-traffic-charts-v2) -------------------------------------------------------------

/**
 * Body of `POST /reports/traffic`. The scope comes from the actor: the exchange may add a company's side
 * (`companyId` and `side` always together) and an account manager; a buyer or seller sends only the period and the
 * measure; a company on both sides also sends the `side` it reads (it must say so: no `side` is the seller side).
 * @param {{ from: string, to: string }} range
 * @param {{ measure?: 'money' | 'impressions', companyId?: number | null, side?: 'buyer' | 'seller' | null, managerId?: number | null }} [scope]
 */
export function trafficRequest(range, { measure = 'money', companyId = null, side = null, managerId = null } = {}) {
    return {
        period: { from: range.from, to: range.to },
        measure,
        ...(companyId !== null ? { companyId } : {}),
        ...(side !== null ? { side } : {}),
        ...(managerId !== null ? { managerId } : {}),
    };
}
