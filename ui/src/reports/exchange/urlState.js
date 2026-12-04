// Report parameters of the exchange screens in the URL (redesign AC-13, what-changed AC-9): a link reproduces the
// report. Pure: query object <-> screen state, no router. A value equal to nothing chosen is left out; a broken or
// unknown value is ignored (the screen opens on its defaults). Period keys depend on "today", so the screen
// checks them against its options (`validPeriod`).
import { MANAGERS } from '../../stores/exchange.js';
import { periodOptions } from '../../stores/periods.js';
import { PERIOD_METRICS } from '../../stores/requests.js';
import { CHANGE_KIND_ORDER } from '../../api/contract.js';
import { companyKey, parseCompanyKey } from '../../stores/traffic.js';

export const EXCHANGE_PATH = '/finance/financialreport/by-company';
export const CHANGES_PATH = '/finance/financialreport/what-changed';
export const TRAFFIC_PATH = '/finance/financialreport/traffic';

const MODES = ['totals', 'by-period'];
const GROUPS = ['month', 'week', 'day'];
const REPORT_TYPES = ['by-company', 'by-buyer', 'by-seller', 'by-region'];
const one = (value) => (Array.isArray(value) ? value[0] : value);
const whole = (value) => (/^\d+$/.test(String(one(value) ?? '')) ? Number(one(value)) : null);
const managerOf = (value) => {
    const id = whole(value);
    return MANAGERS.some((m) => m.id === id) ? id : null;
};

/** @returns {{ mode: 'totals' | 'by-period', selected: number | null, query: object }} props of ExchangeReport */
export function parseExchangeQuery(raw = {}) {
    const query = {};
    const period = one(raw.period);
    if (typeof period === 'string' && period) query.period = period;
    if (GROUPS.includes(one(raw.groupBy))) query.groupBy = one(raw.groupBy);
    if (PERIOD_METRICS.includes(one(raw.metric))) query.metric = one(raw.metric);
    const managerId = managerOf(raw.manager);
    if (managerId !== null) query.managerId = managerId;
    if (one(raw.lossMaking) === 'true') query.showLossMaking = true;
    if (REPORT_TYPES.includes(one(raw.type))) query.reportType = one(raw.type);
    return { mode: MODES.includes(one(raw.view)) ? one(raw.view) : 'totals', selected: whole(raw.company), query };
}

/** Query object of a screen state (`mode`, `selected` and the explicit filters); defaults are left out. */
export function exchangeStateToQuery({ mode = 'totals', selected = null, ...state } = {}) {
    const out = {};
    if (mode !== 'totals') out.view = mode;
    if (state.reportType && state.reportType !== 'by-company') out.type = state.reportType;
    if (state.period) out.period = state.period;
    if (state.groupBy && state.groupBy !== 'month') out.groupBy = state.groupBy;
    if (state.metric && state.metric !== 'netProfit') out.metric = state.metric;
    if (state.managerId !== undefined && state.managerId !== null) out.manager = String(state.managerId);
    if (state.showLossMaking) out.lossMaking = 'true';
    if (selected !== null && selected !== undefined) out.company = String(selected);
    return out;
}

/** Keeps a period key only when the screen offers it for `today`. */
export const validPeriod = (period, today) => (period && periodOptions(today).some((o) => o.value === period) ? period : undefined);

/** @returns {{ kind: string, query: { period?: string, managerId?: number } }} props of WhatChanged */
export function parseChangesQuery(raw = {}) {
    const query = {};
    const period = one(raw.period);
    if (typeof period === 'string' && period) query.period = period;
    const managerId = managerOf(raw.manager);
    if (managerId !== null) query.managerId = managerId;
    return { kind: CHANGE_KIND_ORDER.includes(one(raw.kind)) ? one(raw.kind) : 'all', query };
}

export function changesStateToQuery({ kind = 'all', period, managerId } = {}) {
    const out = {};
    if (kind !== 'all') out.kind = kind;
    if (period) out.period = period;
    if (managerId !== undefined && managerId !== null) out.manager = String(managerId);
    return out;
}

/**
 * Traffic (traffic spec AC-23): period, company + side, account manager, measure. The company and its side go together:
 * one of them alone, or an unknown side, is ignored. Defaults (the money measure, no company) stay out of the URL.
 * @returns {{ query: { period?: string, company?: string, managerId?: number, measure?: string } }} props of Traffic
 */
export function parseTrafficQuery(raw = {}) {
    const query = {};
    const period = one(raw.period);
    if (typeof period === 'string' && period) query.period = period;
    const id = whole(raw.company);
    const side = one(raw.side);
    const picked = id !== null && id > 0 ? parseCompanyKey(`${id}:${side}`) : null;
    if (picked) query.company = companyKey(picked.companyId, picked.side);
    const managerId = managerOf(raw.manager);
    if (managerId !== null) query.managerId = managerId;
    if (one(raw.measure) === 'impressions') query.measure = 'impressions';
    return { query };
}

export function trafficStateToQuery({ period, company = '', managerId, measure = 'money' } = {}) {
    const out = {};
    if (period) out.period = period;
    const picked = parseCompanyKey(company);
    if (picked) {
        out.company = String(picked.companyId);
        out.side = picked.side;
    }
    if (managerId !== undefined && managerId !== null) out.manager = String(managerId);
    if (measure === 'impressions') out.measure = 'impressions';
    return out;
}

/** '/path?a=1&b=2' of a path and a query object. */
export function withQuery(path, query) {
    const pairs = Object.entries(query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
    return pairs.length ? `${path}?${pairs.join('&')}` : path;
}

/** The Totals screen with one company selected, for the same period (What changed → "Open in the report"). */
export const exchangeLink = ({ company, period, managerId }) => withQuery(EXCHANGE_PATH, exchangeStateToQuery({ selected: company, period, managerId }));

/** The Traffic screen with one company's side selected, for the same period (the company panel → "Traffic"). */
export const trafficLink = ({ companyId, side, period }) => withQuery(TRAFFIC_PATH, trafficStateToQuery({ company: companyKey(companyId, side), period }));

/** Copies the address of the open report (the URL carries its parameters) to the clipboard. */
export function copyCurrentLink() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) navigator.clipboard.writeText(window.location.href).catch(() => {});
}
