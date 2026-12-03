// What changed (spec 2026-12-03-what-changed): request → `company-changes` response → cards. The sentence on each
// card is built here from the item's fields (the API returns no copy); every number in it is a field of the
// response, the one arithmetic is a difference and a percent change between two returned values.
import { CHANGE_KIND_ORDER, CHANGES_COMPARE_PREVIOUS, CHANGES_COMPARE_YEAR, REPORTS } from '../api/contract.js';
import { compactMoney } from './format.js';
import { delta, num } from './mapping.js';
import { addMonths, currentMonth, monthLabel, periodOptions, rangeLabel, resolvePeriod } from './periods.js';
import { MANAGERS } from './exchange.js';

const MINUS = '−';
const KIND = Object.freeze({
    loss: { label: 'Loss-making', title: '▼ Turned loss-making', bad: true },
    stopped: { label: 'Stopped', title: 'Stopped trading', bad: true },
    dropped: { label: 'Dropped', title: '▼ Net profit dropped', bad: true },
    new: { label: 'New', title: 'New company', bad: false },
    grew: { label: 'Grew', title: '▲ Net profit grew', bad: false },
});

/** Filters of the screen: the period key, the baseline, the account manager and the kind shown ('all' or a kind). */
export function changesFilters(today, overrides = {}) {
    const [first] = periodOptions(today);
    const set = Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined));
    return { period: first.value, compare: CHANGES_COMPARE_PREVIOUS, managerId: null, kind: 'all', ...set, options: { periods: periodOptions(today), managers: MANAGERS } };
}

/** @returns {import('../api/contract.js').CompanyChangesRequest} */
export function changesRequest(range, { managerId = null, kind = 'all', compare = CHANGES_COMPARE_PREVIOUS } = {}) {
    return {
        period: { from: range.from, to: range.to },
        compare: compare === CHANGES_COMPARE_YEAR ? CHANGES_COMPARE_YEAR : CHANGES_COMPARE_PREVIOUS,
        ...(managerId !== null ? { manager: managerId } : {}),
        ...(kind !== 'all' ? { kind } : {}),
    };
}

const signed = (v) => `${v < 0 ? MINUS : '+'}${compactMoney(Math.abs(v))}`;
const dayLabel = (iso) => `${Number(iso.slice(8, 10))} ${monthLabel(iso.slice(0, 7))}`;
const arrow = (d) => (d.kind === 'up' ? '▲' : d.kind === 'down' ? '▼' : '');

/** "bought $228.4K and sold us $61.2K", with the change of each side when it has one. */
function volume(item, withChange) {
    const part = (verb, now, before) => {
        const d = delta(now, before);
        const change = withChange && (d.kind === 'up' || d.kind === 'down') ? `, ${arrow(d)} ${Math.abs(d.percent)}%` : '';
        return `${verb} ${compactMoney(now)}${change}`;
    };
    const parts = [];
    if (item.bought !== null) parts.push(part('bought', item.bought, item.boughtPrevious));
    if (item.sold !== null) parts.push(part('sold us', item.sold, item.soldPrevious));
    return parts.join(' and ');
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** One sentence per kind, from the item's fields. */
export function sentenceOf(item, previousLabel) {
    const prevVolume = () => {
        const parts = [];
        if (item.boughtPrevious !== null) parts.push(`bought ${compactMoney(item.boughtPrevious)}`);
        if (item.soldPrevious !== null) parts.push(`sold us ${compactMoney(item.soldPrevious)}`);
        return parts.join(' and ');
    };
    switch (item.kind) {
        case 'loss':
            return `Net profit is ${compactMoney(item.netProfit)}; it was ${compactMoney(item.netProfitPrevious)} in ${previousLabel}. ${capital(volume(item, true))}.`;
        case 'stopped':
            return `${item.lastDealOn ? `No deals since ${dayLabel(item.lastDealOn)}.` : 'No deals in this period.'} ${capital(prevVolume())} in ${previousLabel}.`;
        case 'new':
            return `${item.firstDealOn ? `First deals in ${monthLabel(item.firstDealOn.slice(0, 7))}.` : 'First deals in this period.'} ${capital(volume(item, false))} so far.`;
        case 'dropped':
        case 'grew':
        default:
            return `${capital(volume(item, true))}. Net profit went from ${compactMoney(item.netProfitPrevious)} to ${compactMoney(item.netProfit)}.`;
    }
}

/** The card of one item: numbers as the card prints them, bars on one scale. */
export function cardOf(raw, previousLabel) {
    const item = { bought: null, boughtPrevious: null, sold: null, soldPrevious: null, ...raw };
    const k = KIND[item.kind];
    const now = num(item.netProfit);
    const before = num(item.netProfitPrevious);
    const scale = Math.max(Math.abs(now), Math.abs(before), 0.001);
    const change = now - before;
    const d = delta(now, before);
    let deltaText;
    if (item.kind === 'new') deltaText = 'New: nothing to compare with';
    else if (item.kind === 'stopped' || d.percent === null) deltaText = `${signed(change)} vs ${previousLabel}`;
    else deltaText = `${signed(change)} (${arrow(d)} ${Math.abs(d.percent)}%) vs ${previousLabel}`;
    return {
        companyId: item.companyId,
        name: item.name,
        sides: item.sides,
        kind: item.kind,
        kindLabel: k.title,
        sentence: sentenceOf(item, previousLabel),
        previousValue: item.kind === 'new' ? '—' : compactMoney(before),
        currentValue: item.kind === 'stopped' ? 'No deals' : compactMoney(now),
        previousWidth: Math.round((Math.abs(before) / scale) * 1000) / 10,
        currentWidth: Math.round((Math.abs(now) / scale) * 1000) / 10,
        loss: now < 0,
        deltaText,
        bad: k.bad,
    };
}

const isYear = (compare) => compare === CHANGES_COMPARE_YEAR;
const monthsOf = (period) => rangeLabel(period.from.slice(0, 7), period.to.slice(0, 7));

/** The label of the baseline before any answer: the client only formats dates here. */
const clientLabel = (range, compare) => (isYear(compare) ? range.yearLabel : range.previousLabel);

/** Options of "Compare with"; the chosen one is named by the answer when there is one (`active`). */
export function compareOptions(range, compare, active = null) {
    const label = (value) => (active && value === compare ? active : clientLabel(range, value));
    return [
        { value: CHANGES_COMPARE_PREVIOUS, label: `Previous period (${label(CHANGES_COMPARE_PREVIOUS)})` },
        { value: CHANGES_COMPARE_YEAR, label: `Same period last year (${label(CHANGES_COMPARE_YEAR)})` },
    ];
}

const dayBefore = (iso) => new Date(Date.parse(`${iso}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

/** "Data from 1 Oct 2025: Sep 2025 is not compared" (year-ago spec AC-7), or null. */
function partialNotice(range, coveredFrom) {
    if (!coveredFrom || coveredFrom <= range.yearFrom) return null;
    const missing = coveredFrom.endsWith('-01')
        ? rangeLabel(range.yearFrom.slice(0, 7), addMonths(coveredFrom.slice(0, 7), -1))
        : `${dayLabel(range.yearFrom)} – ${dayLabel(dayBefore(coveredFrom))}`;
    return `Data from ${dayLabel(coveredFrom)}: ${missing} is not compared`;
}

export function changesSkeleton(today, filters, status) {
    const range = resolvePeriod(filters.period, today);
    return {
        status: { periodLabel: range.label, ...status },
        periodLabel: range.label,
        previousLabel: clientLabel(range, filters.compare),
        compare: isYear(filters.compare) ? CHANGES_COMPARE_YEAR : CHANGES_COMPARE_PREVIOUS,
        compareOptions: compareOptions(range, filters.compare),
        hasPrevious: true,
        partialNotice: null,
        kinds: [], cards: [], nothingMoved: false, filters,
    };
}

/** @returns {Promise<object>} the view model of the screen */
export async function loadCompanyChanges(client, { today, filters }) {
    const range = resolvePeriod(filters.period, today);
    const page = await client.run(REPORTS.COMPANY_CHANGES, changesRequest(range, filters));
    const counts = page.counts || {};
    const all = CHANGE_KIND_ORDER.reduce((sum, kind) => sum + (counts[kind] || 0), 0);
    const kinds = [
        { value: 'all', label: 'All', count: all },
        ...CHANGE_KIND_ORDER.map((kind) => ({ value: kind, label: KIND[kind].label, count: counts[kind] || 0 })),
    ];
    // The baseline is the response's (AC-5); when it is only partly covered the cards cover the compared days, the
    // heading keeps the whole baseline period, which is the year-ago label (AC-7).
    const compare = isYear(page.compare || filters.compare) ? CHANGES_COMPARE_YEAR : CHANGES_COMPARE_PREVIOUS;
    const previousLabel = page.coveredFrom || !page.previousPeriod ? clientLabel(range, compare) : monthsOf(page.previousPeriod);
    return {
        status: { state: 'ready', periodLabel: range.label },
        periodLabel: range.label,
        previousLabel,
        compare,
        compareOptions: compareOptions(range, compare, previousLabel),
        partialNotice: partialNotice(range, page.coveredFrom),
        hasPrevious: Boolean(page.previousPeriod && page.previousPeriod.hasData),
        partialMonth: range.to.slice(0, 7) === currentMonth(today),
        kinds,
        cards: page.items.map((item) => cardOf(item, previousLabel)),
        nothingMoved: all === 0,
        filters,
    };
}
