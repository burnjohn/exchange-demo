// Mapping helpers of the stores: pick values from a ReportPage, label months, build Δ and screen states.
// No metric formula lives here (spec *Numbers*): the one arithmetic is a percent change (or, for margin, a
// point change) between two values the response returned.
import { COMPARISON_SUFFIX, PERIOD_SEPARATOR } from '../api/contract.js';
import { monthLabel, monthShort } from './periods.js';

/** Counter → number; missing → null. Counters may be strings, as in legacy. */
export const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/** Value of `metric` for `period` in a pivoted row. */
export const at = (row, period, metric) => num(row && row[`${period}${PERIOD_SEPARATOR}${metric}`]);

/** Previous-period value of `metric` in a comparison row. */
export const previous = (row, metric) => num(row && row[`${metric}${COMPARISON_SUFFIX}`]);

/** Periods of a pivoted row, in the order the response has them. */
export const periodsOf = (row, metric) => Object.keys(row || {})
    .filter((key) => key.endsWith(`${PERIOD_SEPARATOR}${metric}`))
    .map((key) => key.slice(0, -(PERIOD_SEPARATOR.length + metric.length)));

/** First of `months` ('YYYY-MM') in which `metric` is above 0 in a pivoted row; null when none. */
export function firstActiveMonth(row, months, metric) {
    return months.find((month) => (at(row, month, metric) || 0) > 0) ?? null;
}

/**
 * Δ between two returned values. New: nothing before; lost: nothing now.
 * @returns {import('./viewModels.js').Delta}
 */
export function delta(current, prev, previousLabel) {
    const cur = current || 0;
    const before = prev || 0;
    const base = { previous: prev, ...(previousLabel ? { previousLabel } : {}) };
    if (before === 0 && cur === 0) return { kind: 'none', percent: null, ...base };
    if (before === 0) return { kind: 'new', percent: null, ...base };
    if (cur === 0) return { kind: 'lost', percent: null, ...base };
    const percent = Math.round(((cur - before) / Math.abs(before)) * 1000) / 10;
    return { kind: percent > 0 ? 'up' : percent < 0 ? 'down' : 'flat', percent, ...base };
}

/** Δ of a ratio in percentage points (margin). */
export function pointsDelta(current, prev, previousLabel) {
    if (current === null || prev === null) return { kind: 'none', percent: null, points: null, previous: prev };
    const points = Math.round((current - prev) * 10) / 10;
    return { kind: points > 0 ? 'up' : points < 0 ? 'down' : 'flat', percent: null, points, previous: prev, ...(previousLabel ? { previousLabel } : {}) };
}

/** MonthPoint skeleton for 'YYYY-MM'. */
export const monthPoint = (month, selectedMonths, values) => ({
    month,
    label: monthLabel(month),
    short: monthShort(month),
    selected: selectedMonths.includes(month),
    bought: null,
    sold: null,
    ...values,
});

export const PERSONA_LABEL = Object.freeze({ exchange: 'Exchange', buyer: 'Buyer', seller: 'Seller', both: 'Company' });
export const CABINET_LABEL = Object.freeze({ buyer: 'My purchases', seller: 'My sales', both: 'My numbers' });

/**
 * State of a screen after a transport error. An exchange screen asked by buyer or seller is refused by the
 * server (403 exchange-only report, 422 field the persona may not see): that is "forbidden", not an error.
 */
export function stateFromError(error, actor) {
    const status = error && error.status;
    const refused = status === 403 || (status === 422 && actor.persona !== 'exchange');
    if (refused && actor.company) {
        return {
            state: 'forbidden',
            forbidden: { persona: PERSONA_LABEL[actor.persona], company: actor.company.name, cabinetLabel: CABINET_LABEL[actor.persona] },
        };
    }
    return { state: 'error' };
}
