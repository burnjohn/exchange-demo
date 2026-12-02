// Display helpers of the kit (financial-report-views.md §6 "Numbers"): compact in tiles and axes ($231.4K,
// 98.2M), full in tables ($231,400), a true minus "−", signed net with "+" or "−", ranges "Sep–Nov 2026",
// USD. Formatting only: no metric formula lives here. A missing value (null / undefined) is "—", never $0.

export const MINUS = '−';
export const DASH = '—';

const isMissing = (v) => v === null || v === undefined || Number.isNaN(v);

const grouped = (n, digits = 0) =>
    n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

function sign(value, signed) {
    if (value < 0) return MINUS;
    if (signed && value > 0) return '+';
    return '';
}

/** $231,400 · −$600 · "—" for a missing value. Whole dollars. */
export function moneyFull(value, { signed = false } = {}) {
    if (isMissing(value)) return DASH;
    const rounded = Math.round(value);
    return `${sign(rounded, signed)}$${grouped(Math.abs(rounded))}`;
}

/**
 * Compact money as on the canvas: $940, $231.4K, $1,312.9K (thousands with one decimal, grouped), so every
 * figure of one screen reads in the same unit.
 */
export function moneyCompact(value, { signed = false } = {}) {
    if (isMissing(value)) return DASH;
    const a = Math.abs(value);
    if (a < 1000) {
        const r = Math.round(value);
        return `${sign(r, signed)}$${grouped(Math.abs(r))}`;
    }
    const k = Math.round(a / 100) / 10;
    return `${sign(value, signed)}$${grouped(k, 1)}K`;
}

/** $2.36: prices such as CPM. */
export function moneyCents(value) {
    if (isMissing(value)) return DASH;
    return `${sign(value, false)}$${grouped(Math.abs(value), 2)}`;
}

/** Axis ticks: $0, $200K, $1.5M (no decimals unless needed). */
export function moneyTick(value) {
    if (isMissing(value)) return DASH;
    const a = Math.abs(value);
    const s = value < 0 ? MINUS : '';
    if (a === 0) return '$0';
    if (a >= 1e6) return `${s}$${+(a / 1e6).toFixed(1)}M`;
    if (a >= 1e3) return `${s}$${+(a / 1e3).toFixed(1)}K`;
    return `${s}$${Math.round(a)}`;
}

/** 98.2M · 23.7K · 940 (counts such as impressions). */
export function countCompact(value) {
    if (isMissing(value)) return DASH;
    const a = Math.abs(value);
    const s = value < 0 ? MINUS : '';
    if (a >= 1e9) return `${s}${(a / 1e9).toFixed(1)}B`;
    if (a >= 1e6) return `${s}${(a / 1e6).toFixed(1)}M`;
    if (a >= 1e3) return `${s}${(a / 1e3).toFixed(1)}K`;
    return `${s}${grouped(Math.round(a))}`;
}

/** 98,200,000 (counts in tables). */
export function countFull(value) {
    if (isMissing(value)) return DASH;
    const r = Math.round(value);
    return `${r < 0 ? MINUS : ''}${grouped(Math.abs(r))}`;
}

/** 28.5% (one decimal, true minus). */
export function percent(value, digits = 1) {
    if (isMissing(value)) return DASH;
    return `${value < 0 ? MINUS : ''}${Math.abs(value).toFixed(digits)}%`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    return { y, m };
}

/** 'YYYY-MM' → 'Nov 2026'. */
export function monthLabel(ym) {
    const { y, m } = parseMonth(ym);
    return `${MONTHS[m - 1]} ${y}`;
}

/** ('2026-09', '2026-11') → 'Sep–Nov 2026'; across years 'Dec 2025–Feb 2026'; one month 'Nov 2026'. */
export function monthRange(from, to) {
    const a = parseMonth(from);
    const b = parseMonth(to);
    if (a.y === b.y && a.m === b.m) return monthLabel(from);
    if (a.y === b.y) return `${MONTHS[a.m - 1]}–${MONTHS[b.m - 1]} ${b.y}`;
    return `${monthLabel(from)}–${monthLabel(to)}`;
}

/**
 * Parts of a Δ for display (redesign AC-34: direction by arrow and word, never colour alone).
 * Returns { arrow, text, words, tone } where `text` is what is printed after the arrow ("6.8%", "0.3 pp"),
 * `words` is what a screen reader hears ("up 6.8%") and tone is 'up' | 'down' | 'flat' | 'new' | 'lost' | 'none'.
 */
export function deltaParts(delta) {
    const kind = (delta && delta.kind) || 'none';
    if (kind === 'new') return { arrow: '', text: 'New', words: 'New', tone: 'new' };
    if (kind === 'lost') return { arrow: '', text: 'Lost', words: 'Lost', tone: 'lost' };
    if (kind === 'none') return { arrow: '', text: DASH, words: 'no comparison', tone: 'none' };
    const usesPoints = delta.points !== undefined && delta.points !== null;
    const amount = Math.abs(usesPoints ? delta.points : delta.percent ?? 0);
    const text = usesPoints ? `${amount.toFixed(1)} pp` : `${amount.toFixed(1)}%`;
    if (kind === 'flat') return { arrow: '', text, words: `no change, ${text}`, tone: 'flat' };
    const up = kind === 'up';
    return { arrow: up ? '▲' : '▼', text, words: `${up ? 'up' : 'down'} ${text}`, tone: kind };
}

/** "▲ 6.8%" in plain text (titles, readouts). */
export function deltaText(delta) {
    const p = deltaParts(delta);
    return p.arrow ? `${p.arrow} ${p.text}` : p.text;
}
