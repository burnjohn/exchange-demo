// Cell shading of the By period grid (redesign AC-17): a hint only, every value is printed. One hue for Bought
// and Sold (sequential), two hues around a grey zero for Net profit and Net (bought − sold) (diverging); each
// column on its own scale. Five steps, as on the Period canvas (5 %, 11 %, 18 %, 26 %, 34 % of the hue).

export const STEPS = 5;

/** Per metric: kind of scale, the hues (token names) and the legend words. */
export const METRICS = Object.freeze({
    netProfit: { kind: 'diverging', pos: 'bought', neg: 'loss', lo: 'Loss', hi: 'Profit', signed: false },
    dspSpend: { kind: 'sequential', pos: 'bought', lo: 'Less', hi: 'More', signed: false },
    sspSpend: { kind: 'sequential', pos: 'sold', lo: 'Less', hi: 'More', signed: false },
    netBoughtSold: { kind: 'diverging', pos: 'bought', neg: 'sold', lo: 'Sold more', hi: 'Bought more', signed: true },
});

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Largest |value| of each column (rows × columns of numbers or null). */
export function columnMax(rows, columns) {
    return Array.from({ length: columns }, (_, c) =>
        Math.max(0, ...rows.map((r) => (isNum(r.values[c]) ? Math.abs(r.values[c]) : 0))),
    );
}

/**
 * Step 0–4 of a value against its column's largest |value|, and its sign; null for no shade (missing, zero, or
 * a negative value on a sequential metric).
 */
export function shadeStep(value, colMax, kind = 'sequential') {
    if (!isNum(value) || value === 0 || !(colMax > 0)) return null;
    if (kind === 'sequential' && value < 0) return null;
    const f = Math.abs(value) / colMax;
    return { step: Math.min(STEPS - 1, Math.floor(f * STEPS)), sign: value < 0 ? 'neg' : 'pos' };
}

/** Legend swatches, low to high: sequential steps 0–4; diverging neg 3, neg 1, grey zero, pos 1, pos 3. */
export function legendSwatches(kind) {
    if (kind === 'diverging') return ['neg-3', 'neg-1', 'zero', 'pos-1', 'pos-3'];
    return ['pos-0', 'pos-1', 'pos-2', 'pos-3', 'pos-4'];
}
