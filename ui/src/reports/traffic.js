// Traffic charts, pure helpers (spec 2026-12-03-traffic-charts-v2). The API returns sums and counts and no copy; this
// file divides them for display only (every ratio is Σ ÷ Σ over the period, never an average of rates), builds the
// sentences and the shades, and labels codes. No component and no store formula lives anywhere else.
import { TRAFFIC_COUNTRY_ROWS } from '../api/contract.js';
import { compactMoney } from '../stores/format.js';
import { dayLabel, lastDay, monthLabel, rangeLabel } from '../stores/periods.js';

export const DASH = '—';

export const WEEKDAYS = Object.freeze(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
export const WEEKDAYS_SHORT = Object.freeze(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);

const pad = (n) => String(n).padStart(2, '0');
const hourSpan = (h) => `${pad(h)}:00–${pad((h + 1) % 24)}:00`;

// ---------------------------------------------------------------------------------------------------------------
// Numbers and their words
// ---------------------------------------------------------------------------------------------------------------

/** Σ numerator ÷ Σ denominator in percent; `null` when the denominator is 0 or missing (AC-9). */
export function ratePercent(numerator, denominator) {
    if (!(denominator > 0) || !Number.isFinite(numerator)) return null;
    return (numerator / denominator) * 100;
}

/** Rate of a step against the step before it (AC-9). */
export const stepRate = ratePercent;

/** Rate of a step against the first step (AC-8, AC-9). */
export const ofFirst = ratePercent;

/** '17.0%', '0.25%', '0.019%'; `null` is "—", never 0%. */
export function formatPercent(value) {
    if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
    const a = Math.abs(value);
    return `${value.toFixed(a > 0 && a < 0.1 ? 3 : a > 0 && a < 1 ? 2 : 1)}%`;
}

/** 7.12B, 547M, 1.37M, 246K, 980: two decimals, trailing zeros trimmed. */
export function compactCount(value) {
    if (!Number.isFinite(value)) return DASH;
    const trim = (n) => String(Number(n.toFixed(2)));
    const a = Math.abs(value);
    if (a >= 1e9) return `${trim(value / 1e9)}B`;
    if (a >= 1e6) return `${trim(value / 1e6)}M`;
    if (a >= 1e3) return `${Math.round(value / 1e3)}K`;
    return String(Math.round(value));
}

/** The measure of a chart as text: $ for money, a count for impressions. */
export const formatMeasure = (value, measure) => (measure === 'money' ? compactMoney(value) : compactCount(value));

/** Digits shown for a change in percentage points: two under 0.1, else one (the design's "0.01 pp", "▼ 1.2 pp"). */
const ppDigits = (pp) => (Math.abs(pp) > 0 && Math.abs(pp) < 0.1 ? 2 : 1);

/** Difference of two rates in percentage points; `null` when either is missing. */
export function ppDifference(now, before) {
    if (now === null || before === null || now === undefined || before === undefined) return null;
    return now - before;
}

/**
 * The change of a rate or a share (AC-10, AC-16).
 *   new   the previous period has nothing to compare with: "New"
 *   none  no change can be told (a rate without a denominator): "—"
 *   flat  no arrow
 *   bad   a drop of more than 1 pp: the loss colour with ▼
 * @param {number | null} pp  now − before, in percentage points
 * @param {{ isNew?: boolean }} [options]
 */
export function changeOf(pp, { isNew = false } = {}) {
    if (isNew) return { kind: 'new', text: 'New', pp: null, bad: false };
    if (pp === null || pp === undefined || !Number.isFinite(pp)) return { kind: 'none', text: DASH, pp: null, bad: false };
    const digits = ppDigits(pp);
    const shown = Number(pp.toFixed(digits));
    if (shown === 0) return { kind: 'flat', text: `${(0).toFixed(1)} pp`, pp, bad: false };
    const up = shown > 0;
    return { kind: up ? 'up' : 'down', text: `${up ? '▲' : '▼'} ${Math.abs(shown).toFixed(digits)} pp`, pp, bad: shown < -1 };
}

/** '▼ 2.1 pp' as it reads inside a sentence, '' when there is nothing to say. */
const inSentence = (change) => (change.kind === 'up' || change.kind === 'down' || change.kind === 'flat' ? ` (${change.text})` : '');

// ---------------------------------------------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------------------------------------------

/** Map code → name of a reference list ([{code, name}] or a page { data }). */
export function labelMap(list) {
    const rows = Array.isArray(list) ? list : (list && Array.isArray(list.data) ? list.data : []);
    return new Map(rows.filter((row) => row && row.code !== undefined && row.name).map((row) => [String(row.code), row.name]));
}

/** AC-18: the OpenRTB name, or "Other device (<code>)". */
export const deviceLabel = (code, names) => (names && names.get(String(code))) || `Other device (${code})`;

/** AC-19: the country name, or the code itself. */
export const countryLabel = (code, names) => (names && names.get(String(code))) || String(code);

/** "Sep–Nov 2026" for whole months, "Nov 1–2" for days of one month, "Nov 28 – Dec 2" across months. */
export function rangeText(from, to) {
    const first = from.slice(0, 7);
    const last = to.slice(0, 7);
    if (from.slice(8) === '01' && to === lastDay(last)) return rangeLabel(first, last);
    if (first === last) return `${dayLabel(from)}–${Number(to.slice(8))}`;
    return `${dayLabel(from)} – ${dayLabel(to)}`;
}

/** What a measure is called: "net profit" for the exchange, "spend" for a buyer, "revenue" for a seller. */
export function measureNoun(measure, { side, viewer }) {
    if (measure === 'impressions') return 'impressions';
    if (viewer === 'exchange') return 'net profit';
    return side === 'buyer' ? 'spend' : 'revenue';
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Heading of the heatmap and the bar lists: "Net profit by hour and weekday", "Your spend by country". */
export function measureTitle(measure, { side, viewer }, by) {
    const noun = measureNoun(measure, { side, viewer });
    const subject = measure === 'impressions' || viewer === 'exchange' ? capital(noun) : `Your ${noun}`;
    return `${subject} by ${by}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Funnel (AC-8 … AC-11)
// ---------------------------------------------------------------------------------------------------------------

/** Who the funnel talks about: the whole exchange, one company seen by the exchange, or the actor's own side. */
export const funnelVoice = (responseSide, viewer) => (responseSide === 'exchange' ? 'all' : viewer === 'exchange' ? 'company' : 'own');

const STEP_LABELS = {
    all: { requests: 'Requests', bids: 'Bids', wins: 'Wins', impressions: 'Impressions', clicks: 'Clicks' },
    buyer: {
        company: { requests: 'Bid requests sent to it', bids: 'Its bids', wins: 'Wins', impressions: 'Impressions', clicks: 'Clicks' },
        own: { requests: 'Bid requests sent to you', bids: 'Your bids', wins: 'Wins', impressions: 'Impressions', clicks: 'Clicks' },
    },
    seller: {
        company: { requests: 'Requests from it', bids: 'Bids it received', impressions: 'Impressions', clicks: 'Clicks' },
        own: { requests: 'Requests you sent', bids: 'Bids you received', impressions: 'Impressions', clicks: 'Clicks' },
    },
};

/** The label of a funnel step for the side and the voice (AC-8). */
export function stepLabel(step, side, voice) {
    const labels = voice === 'all' || side === 'exchange' ? STEP_LABELS.all : STEP_LABELS[side][voice];
    return labels[step] || step;
}

/** Name of the rate of each step, for the sentences and the table. */
const RATE_NAME = Object.freeze({ bids: 'Bid rate', wins: 'Win rate', impressions: 'Render rate', clicks: 'Click rate' });

/**
 * The funnel as rows: count, bar and rate against the step before, the rate against the first step and the change
 * of that rate against the previous period of the same length.
 * @param {Array<{ step: string, count: number, previous: number }>} funnel
 * @param {{ side: string, voice: string, hasPrevious: boolean }} options
 */
export function funnelRows(funnel, { side, voice, hasPrevious }) {
    return funnel.map((s, i) => {
        const before = i > 0 ? funnel[i - 1] : null;
        const rate = before ? stepRate(s.count, before.count) : null;
        const previousRate = before ? stepRate(s.previous, before.previous) : null;
        const first = ofFirst(s.count, funnel[0].count);
        let change;
        if (!hasPrevious) change = changeOf(null, { isNew: true });
        else if (i === 0) change = { kind: 'first', text: '', pp: null, bad: false };
        else change = changeOf(ppDifference(rate, previousRate));
        return {
            step: s.step,
            label: stepLabel(s.step, side, voice),
            count: s.count,
            countText: compactCount(s.count),
            rate,
            rateText: i === 0 ? 'first step' : formatPercent(rate),
            width: i === 0 ? 100 : Math.max(rate === null ? 0 : rate, 1.5),
            ofFirst: first,
            ofFirstText: i === 0 ? '100%' : formatPercent(first),
            previousRate,
            change,
            first: i === 0,
        };
    });
}

/** "Impressions 547M" lists for the aria-label of the funnel. */
export const funnelAria = (title, rows) => `${title}, funnel: ${rows.map((r) => `${r.label} ${r.countText}`).join(', ')}`;

/**
 * The one sentence under the funnel (AC-11), built from the rows alone.
 * @param {ReturnType<typeof funnelRows>} rows
 * @param {{ side: string, voice: string, hasPrevious: boolean, previousLabel: string, subject?: string }} options
 *   `subject` names the company in the exchange's company view ("Apex Demand")
 */
export function funnelSentence(rows, { side, voice, hasPrevious, previousLabel, subject = 'It' }) {
    const by = (step) => rows.find((r) => r.step === step);
    if (side === 'seller') {
        const fill = by('impressions');
        if (!fill || fill.ofFirst === null) return 'No requests in this period, so there is no fill rate.';
        const who = voice === 'own' ? 'you send' : `${subject} sends`;
        const about = fill.ofFirst < 0.5 ? 'fewer than 1' : `about ${Math.round(fill.ofFirst)}`;
        const before = hasPrevious ? fillPrevious(rows) : null;
        const moved = before === null ? '' : inSentence(changeOf(ppDifference(fill.ofFirst, before)));
        return `Fill rate ${formatPercent(fill.ofFirst)}${moved}: of every 100 requests ${who}, ${about} become a paid impression.`;
    }
    if (side === 'buyer') {
        const wins = by('wins');
        const render = by('impressions');
        if (!wins || wins.rate === null) return 'No bids in this period, so there is no win rate.';
        const win = voice === 'own' ? 'You win' : `${subject} wins`;
        const renderRate = render && render.rate !== null ? ` and ${formatPercent(render.rate)} of the wins become an impression${inSentence(render.change)}` : '';
        return `${win} ${formatPercent(wins.rate)} of ${voice === 'own' ? 'your' : 'its'} bids${inSentence(wins.change)}${renderRate}.`;
    }
    const last = by('impressions');
    if (!hasPrevious) {
        if (!last || last.ofFirst === null) return 'No requests in this period.';
        return `Of every 100 requests, about ${Math.max(1, Math.round(last.ofFirst))} become a paid impression.`;
    }
    const moving = rows.filter((r) => !r.first && r.change.pp !== null);
    const top = moving.reduce((best, r) => (best === null || Math.abs(r.change.pp) > Math.abs(best.change.pp) ? r : best), null);
    if (!top || top.change.kind === 'flat') return `No step moved against ${previousLabel}.`;
    return `${RATE_NAME[top.step] || top.label} ${formatPercent(top.rate)}${inSentence(top.change)} is the step that moved most against ${previousLabel}.`;
}

/** The previous rate of impressions against the first step, as the rows carry the previous rates of each step. */
function fillPrevious(rows) {
    // previous ofFirst = product of the previous step rates up to impressions
    const upTo = rows.findIndex((r) => r.step === 'impressions');
    let value = 100;
    for (let i = 1; i <= upTo; i += 1) {
        if (rows[i].previousRate === null) return null;
        value *= rows[i].previousRate / 100;
    }
    return value;
}

/** Plain table of the funnel for "Show as table" (AC-25): the same numbers. */
export function funnelTable(rows) {
    return {
        columns: ['Step', 'Count', 'Share of the step before', 'Of first step', 'Change'],
        rows: rows.map((r) => [r.label, r.countText, r.rateText, r.ofFirstText, r.first && r.change.kind === 'first' ? '' : r.change.text]),
    };
}

// ---------------------------------------------------------------------------------------------------------------
// Heatmap (AC-12 … AC-15)
// ---------------------------------------------------------------------------------------------------------------

/**
 * The 7 × 24 grid: each cell is Σ measure of that weekday and hour ÷ the number of that weekday in the period
 * (AC-13). A weekday the period does not contain is empty (`value: null`), not zero.
 * @param {{ values: number[][], daysPerWeekday: number[] }} heatmap
 */
export function heatmapGrid(heatmap) {
    return WEEKDAYS.map((name, day) => {
        const days = heatmap.daysPerWeekday[day] || 0;
        return {
            day,
            name,
            short: WEEKDAYS_SHORT[day],
            days,
            empty: days === 0,
            cells: Array.from({ length: 24 }, (_, hour) => ({ day, hour, value: days > 0 ? (heatmap.values[day][hour] || 0) / days : null })),
        };
    });
}

const LOW = 8;
const HIGH = 95;

/**
 * Shades one hue (AC-14): `level` is the percentage of the side's colour mixed into the surface, from 8 (the lowest
 * cell at or above 0) to 95 (the highest). A cell below 0 is `loss`, shaded by how deep it is.
 * @returns {{ rows: ReturnType<typeof heatmapGrid>, min: number | null, max: number | null, peak: object | null, weakest: object | null, hasLoss: boolean }}
 */
export function shadeGrid(grid) {
    const cells = grid.flatMap((row) => row.cells).filter((c) => c.value !== null);
    if (!cells.length) return { rows: grid, min: null, max: null, peak: null, weakest: null, hasLoss: false };
    const values = cells.map((c) => c.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const floor = Math.min(...values.filter((v) => v >= 0).concat([max]));
    const span = max - floor;
    const rows = grid.map((row) => ({
        ...row,
        cells: row.cells.map((c) => {
            if (c.value === null) return { ...c, level: 0, loss: false };
            if (c.value < 0) return { ...c, level: Math.round(30 + 65 * (Math.abs(c.value) / Math.abs(min))), loss: true };
            return { ...c, level: Math.round(span > 0 ? LOW + ((HIGH - LOW) * (c.value - floor)) / span : (LOW + HIGH) / 2), loss: false };
        }),
    }));
    return {
        rows,
        min,
        max,
        peak: cells.reduce((a, c) => (c.value > a.value ? c : a)),
        weakest: cells.reduce((a, c) => (c.value < a.value ? c : a)),
        hasLoss: min < 0,
    };
}

/** "Thursday, 21:00–22:00: $221 net profit per day"; a loss cell reads "Loss: −$120 net profit per day". */
export function cellReadout(cell, { measure, noun }) {
    const head = `${WEEKDAYS[cell.day]}, ${hourSpan(cell.hour)}`;
    if (cell.value === null) return `${head}: no ${WEEKDAYS[cell.day]} in this period`;
    if (cell.value < 0) return `${head}: Loss: ${formatMeasure(cell.value, measure)} ${noun} per day`;
    return `${head}: ${formatMeasure(cell.value, measure)} ${noun} per day`;
}

/**
 * Everything the heatmap component draws, from the response (AC-12 … AC-15).
 * @returns {object | null} null when no cell has a value
 */
export function heatmapView(heatmap, { measure, side, viewer, periodLabel }) {
    const noun = measureNoun(measure, { side, viewer });
    const shaded = shadeGrid(heatmapGrid(heatmap));
    const title = measureTitle(measure, { side, viewer }, 'hour and weekday');
    const lead = `Average per day of each weekday, ${periodLabel}. Hours in UTC.`;
    const absent = shaded.rows.filter((r) => r.empty).map((r) => r.name);
    const rows = shaded.rows.map((r) => ({
        ...r,
        emptyText: r.empty ? `No ${r.name} in this period.` : '',
        cells: r.cells.map((c) => ({ ...c, label: cellReadout(c, { measure, noun }), valueText: c.value === null ? '' : formatMeasure(c.value, measure) })),
    }));
    if (shaded.peak === null) {
        return { title, lead, noun, rows, empty: true, min: null, max: null, minText: '', maxText: '', hasLoss: false, sentence: '', aria: `${title}: no data`, table: heatmapTable(rows) };
    }
    const at = (c) => `${WEEKDAYS[c.day]} ${pad(c.hour)}:00`;
    const sentence = [
        `Peak: ${WEEKDAYS[shaded.peak.day]} ${hourSpan(shaded.peak.hour)}, ${formatMeasure(shaded.peak.value, measure)} per day.`,
        `Weakest: ${at(shaded.weakest)}, ${formatMeasure(shaded.weakest.value, measure)} per day.`,
        absent.length ? `The period has no ${absent.join(' or ')}, so ${absent.length > 1 ? 'those rows are' : 'that row is'} empty.` : '',
    ].filter(Boolean).join(' ');
    return {
        title,
        lead,
        noun,
        rows,
        empty: false,
        min: shaded.min,
        max: shaded.max,
        minText: formatMeasure(shaded.min, measure),
        maxText: formatMeasure(shaded.max, measure),
        hasLoss: shaded.hasLoss,
        sentence,
        aria: `${title}. Peak ${at(shaded.peak)}, ${formatMeasure(shaded.peak.value, measure)} per day; weakest ${at(shaded.weakest)}, ${formatMeasure(shaded.weakest.value, measure)}.`,
        table: heatmapTable(rows),
    };
}

/** One row per hour, one column per weekday: the same cells as text. */
function heatmapTable(rows) {
    return {
        columns: ['Hour (UTC)', ...rows.map((r) => r.short)],
        rows: Array.from({ length: 24 }, (_, hour) => [hourSpan(hour), ...rows.map((r) => (r.cells[hour].value === null ? DASH : r.cells[hour].valueText))]),
    };
}

// ---------------------------------------------------------------------------------------------------------------
// Countries and devices (AC-16 … AC-19)
// ---------------------------------------------------------------------------------------------------------------

/** "Bars add up to $268.4K" / "Bars add up to 547M impressions" (AC-17). */
export const barsTotal = (total, measure) => `Bars add up to ${formatMeasure(total, measure)}${measure === 'impressions' ? ' impressions' : ''}`;

/**
 * The rows of a ranked list: amount, share of the total and the change of that share in pp (AC-16).
 * @param {Array<{ code: string | number, value: number, previous: number }>} list
 * @param {{ total: number, previousTotal: number, measure: string, labelOf: (code) => string,
 *   other?: { count: number, value: number, previous: number } | null, otherNoun?: string }} options
 */
export function barRows(list, { total, previousTotal, measure, labelOf, other = null, otherNoun = 'countries' }) {
    const rows = list.map((x) => ({ key: String(x.code), label: labelOf(x.code), value: x.value, previous: x.previous, muted: false }));
    if (other) rows.push({ key: '__other', label: `Other (${other.count} ${otherNoun})`, value: other.value, previous: other.previous, muted: true });
    const top = Math.max(0, ...rows.map((r) => r.value));
    return rows.map((r) => {
        const share = ratePercent(r.value, total);
        const previousShare = ratePercent(r.previous, previousTotal);
        return {
            key: r.key,
            label: r.label,
            muted: r.muted,
            value: r.value,
            valueText: formatMeasure(r.value, measure),
            share,
            shareText: formatPercent(share),
            width: top > 0 && r.value > 0 ? Math.round((r.value / top) * 1000) / 10 : 0,
            change: r.previous > 0 && previousShare !== null ? changeOf(ppDifference(share, previousShare)) : changeOf(null, { isNew: true }),
        };
    });
}

/** One sentence under a ranked list: the largest row, its share and its change. */
export function barsSentence(rows, noun) {
    const top = rows.find((r) => !r.muted && r.value > 0);
    if (!top) return '';
    return `${top.label} carries ${top.shareText} of ${noun}${inSentence(top.change)}.`;
}

export const barsAria = (title, rows) => `${title}: ${rows.map((r) => `${r.label} ${r.shareText}`).join(', ')}`;

/** "net profit", "your spend", "your revenue", "impressions": what a share is a share of. */
const shareNoun = (measure, who) => {
    const noun = measureNoun(measure, who);
    return measure === 'impressions' || who.viewer === 'exchange' ? noun : `your ${noun}`;
};

/**
 * Props of the two ranked lists from a response (AC-16 … AC-19): the 8 largest countries and "Other (N countries)",
 * and every device type; the bars add up to the total, which the lead states (AC-17).
 * @param {object} response  the traffic response
 * @param {{ measure: string, side: string, viewer: string, countries?: Map<string, string>, devices?: Map<string, string> }} options
 */
export function countriesView(response, { measure, side, viewer, countries }) {
    const who = { side, viewer };
    const rows = barRows(response.countries, {
        total: response.total, previousTotal: response.previousTotal, measure, labelOf: (code) => countryLabel(code, countries), other: response.other, otherNoun: 'countries',
    });
    const title = measureTitle(measure, who, 'country');
    return {
        rows,
        title,
        lead: `${response.other ? `${TRAFFIC_COUNTRY_ROWS} largest, the rest in Other. ` : 'Every country with traffic. '}${barsTotal(response.total, measure)}.`,
        aria: barsAria(title, rows),
        sentence: barsSentence(rows, shareNoun(measure, who)),
        table: barsTable(rows, 'Country'),
    };
}

export function devicesView(response, { measure, side, viewer, devices }) {
    const who = { side, viewer };
    const rows = barRows(response.devices, {
        total: response.total, previousTotal: response.previousTotal, measure, labelOf: (code) => deviceLabel(code, devices), otherNoun: 'devices',
    });
    const title = measureTitle(measure, who, 'device');
    return {
        rows,
        title,
        lead: `Every device type with traffic. Change in percentage points of share. ${barsTotal(response.total, measure)}.`,
        aria: barsAria(title, rows),
        sentence: barsSentence(rows, shareNoun(measure, who)),
        table: barsTable(rows, 'Device type'),
    };
}

export function barsTable(rows, firstColumn) {
    return {
        columns: [firstColumn, 'Amount', 'Share', 'Change'],
        rows: rows.map((r) => [r.label, r.valueText, r.shareText, r.change.text]),
    };
}

// ---------------------------------------------------------------------------------------------------------------
// Margin and concentration (AC-20, AC-22)
// ---------------------------------------------------------------------------------------------------------------

const onePercent = (v) => `${Number(v).toFixed(1)}%`;

/**
 * The 12 months of the exchange-only card (AC-20): the rows of two `TrendChart`s, the months to shade, the words.
 * @param {{ months: Array<{ month: string, margin: number, top5BuyerShare: number, top5SellerShare: number }>,
 *   top5BuyersMonth: string, top5Buyers: Array<{ companyId: number, name: string }> }} concentration
 * @param {{ from: string, to: string }} period  the selected months are shaded
 */
export function concentrationView(concentration, period) {
    const months = concentration.months.map((m) => ({ ...m, label: monthLabel(m.month), selected: m.month >= period.from.slice(0, 7) && m.month <= period.to.slice(0, 7) }));
    if (!months.length) return null;
    const first = months[0];
    const last = months[months.length - 1];
    const margins = months.map((m) => m.margin);
    const lo = Math.min(...margins);
    const hi = Math.max(...margins);
    const range = `${first.label} – ${last.label}`;
    const named = months.find((m) => m.month === concentration.top5BuyersMonth) || last;
    const buyers = concentration.top5Buyers;
    const count = buyers.length;
    // The backend leaves company-less accounts out of the names, but top5BuyerShare counts them: say so.
    const partial = Number(named.top5BuyerShare) < 100;
    const who = partial ? 5 : count;
    const missing = partial ? 5 - count : 0;
    const gap = missing > 0 ? `${missing} ${missing === 1 ? 'account' : 'accounts'} without a company` : '';
    const listed = buyers.map((b) => b.name).join(', ');
    const names = listed && gap ? ` (${listed} and ${gap})` : listed || gap ? ` (${listed || gap})` : '';
    const trend = (now, before, from) => {
        if (Number(now.toFixed(1)) === Number(before.toFixed(1))) return `unchanged from ${onePercent(before)} in ${from}`;
        return `${now > before ? 'up' : 'down'} from ${onePercent(before)} in ${from}`;
    };
    return {
        range,
        title: `Margin and concentration, ${range}`,
        shaded: months.filter((m) => m.selected).map((m) => m.label),
        marginRows: [['date', 'Margin'], ...months.map((m) => [m.label, m.margin])],
        shareRows: [['date', 'Buyers, of bought from us', 'Sellers, of sold to us'], ...months.map((m) => [m.label, m.top5BuyerShare, m.top5SellerShare])],
        marginSentence: `Margin held between ${onePercent(lo)} and ${onePercent(hi)} over these 12 months; it was ${onePercent(last.margin)} in ${last.label}. The shaded months are the selected period.`,
        shareSentence: `In ${named.label} the ${who} largest buyers brought ${onePercent(named.top5BuyerShare)} of what buyers bought from us${names}, ${trend(named.top5BuyerShare, first.top5BuyerShare, first.label)}. The 5 largest sellers: ${onePercent(named.top5SellerShare)}.`,
        marginAria: `Margin by month, ${range}: from ${onePercent(first.margin)} to ${onePercent(last.margin)}, between ${onePercent(lo)} and ${onePercent(hi)}.`,
        shareAria: `Share of the 5 largest buyers went from ${onePercent(first.top5BuyerShare)} to ${onePercent(last.top5BuyerShare)}; of the 5 largest sellers from ${onePercent(first.top5SellerShare)} to ${onePercent(last.top5SellerShare)}.`,
        table: {
            columns: ['Month', 'Margin', 'Top 5 buyers', 'Top 5 sellers'],
            rows: months.map((m) => [m.label, onePercent(m.margin), onePercent(m.top5BuyerShare), onePercent(m.top5SellerShare)]),
        },
    };
}

// ---------------------------------------------------------------------------------------------------------------
// States (AC-24)
// ---------------------------------------------------------------------------------------------------------------

/** The partial month: the days it covers and what the changes compare with. */
export function partialNote(partial, previousPeriod) {
    if (!partial) return '';
    const month = partial.from.slice(0, 7);
    const days = `${dayLabel(partial.from)}${partial.to === partial.from ? '' : `–${Number(partial.to.slice(8))}`}`;
    return `${monthLabel(month).split(' ')[0]} so far: ${days}. Changes compare the same ${partial.days} ${partial.days === 1 ? 'day' : 'days'} of the previous period (${rangeText(previousPeriod.from, previousPeriod.to)}).`;
}

/** The empty sentence (AC-24): "No traffic in Sep–Nov 2026 for StreamNest TV as a buyer." */
export function emptyText({ periodLabel, company = null, side = null, manager = null }) {
    if (company) return `No traffic in ${periodLabel} for ${company} as a ${side}.`;
    if (manager) return `No traffic in ${periodLabel} for the accounts of ${manager}.`;
    if (side) return `No traffic in ${periodLabel} as a ${side}.`;
    return `No traffic in ${periodLabel}.`;
}
