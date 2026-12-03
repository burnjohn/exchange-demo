// Calendar helpers of the data layer: period keys → date ranges and labels. Dates are calendar days in UTC.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
    'November', 'December'];

const pad = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM' + n months. */
export function addMonths(month, n) {
    const [y, m] = month.split('-').map(Number);
    const i = y * 12 + (m - 1) + n;
    return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
}

/** Last day of 'YYYY-MM' as 'YYYY-MM-DD'. */
export function lastDay(month) {
    const [y, m] = month.split('-').map(Number);
    return `${month}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
}

/** Months from `first` to `last` inclusive, 'YYYY-MM'. */
export function monthsBetween(first, last) {
    const out = [];
    for (let m = first; m <= last; m = addMonths(m, 1)) out.push(m);
    return out;
}

/** Days from `from` to `to` inclusive, 'YYYY-MM-DD'. */
export function daysBetween(from, to) {
    const out = [];
    for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86400000) {
        out.push(new Date(t).toISOString().slice(0, 10));
    }
    return out;
}

export const monthLabel = (month) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
export const monthShort = (month) => MONTHS[Number(month.slice(5, 7)) - 1].charAt(0);
export const monthLong = (month) => MONTHS_LONG[Number(month.slice(5, 7)) - 1];
export const dayLabel = (day) => `${MONTHS[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;

/** 'Sep–Nov 2026', 'Dec 2025–Feb 2026', 'Nov 2026'. */
export function rangeLabel(first, last) {
    if (first === last) return monthLabel(first);
    const [a, b] = [MONTHS[Number(first.slice(5, 7)) - 1], MONTHS[Number(last.slice(5, 7)) - 1]];
    return first.slice(0, 4) === last.slice(0, 4) ? `${a}–${b} ${last.slice(0, 4)}` : `${monthLabel(first)}–${monthLabel(last)}`;
}

/** The current (partial) month and the last full month of `today`. */
export function currentMonth(today) {
    return today.slice(0, 7);
}

/** Last `n` full months before today's month. */
export function lastFullMonths(today, n) {
    const last = addMonths(currentMonth(today), -1);
    return monthsBetween(addMonths(last, -(n - 1)), last);
}

/** Key of the default period (last 3 full months): 'sep-nov-2026'. */
export function defaultPeriodKey(today) {
    const months = lastFullMonths(today, 3);
    const short = (m) => MONTHS[Number(m.slice(5, 7)) - 1].toLowerCase();
    return `${short(months[0])}-${short(months[2])}-${months[2].slice(0, 4)}`;
}

/** Period options of the filters, for `today`. */
export function periodOptions(today) {
    const months = lastFullMonths(today, 3);
    return [
        { value: defaultPeriodKey(today), label: rangeLabel(months[0], months[2]) },
        { value: 'last-6-months', label: 'Last 6 months' },
        { value: 'year-to-date', label: 'Year to date' },
    ];
}

/**
 * Resolves a period key into the selected range and the comparison range of the same length.
 * @returns {{ key: string, months: string[], from: string, to: string, compFrom: string, compTo: string,
 *   yearFrom: string, yearTo: string, label: string, previousLabel: string, yearLabel: string }}
 */
export function resolvePeriod(key, today) {
    let months;
    if (key === 'last-6-months') months = lastFullMonths(today, 6);
    else if (key === 'year-to-date') months = monthsBetween(`${today.slice(0, 4)}-01`, addMonths(currentMonth(today), -1));
    else if (key === defaultPeriodKey(today)) months = lastFullMonths(today, 3);
    else throw new Error(`Unknown period: ${key}`);
    const first = months[0];
    const last = months[months.length - 1];
    const prevFirst = addMonths(first, -months.length);
    const prevLast = addMonths(first, -1);
    return {
        key,
        months,
        from: `${first}-01`,
        to: lastDay(last),
        compFrom: `${prevFirst}-01`,
        compTo: lastDay(prevLast),
        yearFrom: `${addMonths(first, -12)}-01`,
        yearTo: lastDay(addMonths(last, -12)),
        label: rangeLabel(first, last),
        previousLabel: rangeLabel(prevFirst, prevLast),
        // Only the label of "Same period last year (…)" before a request; the baseline of an answer comes from the response.
        yearLabel: rangeLabel(addMonths(first, -12), addMonths(last, -12)),
    };
}
