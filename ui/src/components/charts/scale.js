// Chart geometry of the kit (redesign AC-6): every axis starts at $0, one dollar scale per chart, ticks on round
// steps (1, 2, 5 × 10ⁿ). Geometry only: no metric formula lives here.

/** Largest round step (1, 2 or 5 × 10ⁿ) not above `raw`. */
export function floorNice(raw) {
    if (!(raw > 0)) return 1;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const norm = raw / mag;
    const f = norm >= 5 ? 5 : norm >= 2 ? 2 : 1;
    return f * mag;
}

/** Round ticks above $0 up to `max` (at least one tick: the step itself). */
export function ticks(max) {
    const step = floorNice(max / 2);
    const out = [];
    for (let v = step; v <= max + 1e-9; v += step) out.push(v);
    return out.length ? out : [step];
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * Mirrored chart (bought above, sold below one $0 axis): one scale for both halves, so a dollar is the same
 * height up and down. Returns pixel heights of the two halves, the px-per-dollar scale and the ticks.
 */
export function mirroredScale(months, plotHeight, minHalf = 14) {
    const maxUp = Math.max(0, ...months.map((m) => num(m.bought)));
    const maxDown = Math.max(0, ...months.map((m) => num(m.sold)));
    const total = maxUp + maxDown;
    const scale = total > 0 ? (plotHeight - minHalf) / total : 0;
    const up = Math.max(minHalf, Math.round(maxUp * scale));
    const down = Math.max(minHalf, Math.round(maxDown * scale));
    const tickMax = Math.max(maxUp, maxDown);
    const all = total > 0 ? ticks(tickMax) : [];
    return {
        scale,
        up,
        down,
        ticksUp: all.filter((t) => t <= maxUp),
        ticksDown: all.filter((t) => t <= maxDown),
    };
}

/** One-sided chart from $0: the top is the highest tick at or above the largest value. */
export function sideScale(values, plotHeight) {
    const max = Math.max(0, ...values.map(num));
    if (max === 0) return { scale: 0, max: 0, ticks: [] };
    const step = floorNice(max / 2);
    const top = Math.ceil(max / step) * step;
    const t = [];
    for (let v = step; v <= top + 1e-9; v += step) t.push(v);
    return { scale: plotHeight / top, max: top, ticks: t };
}

/** Bar height in px for a value (missing or negative → 0). */
export function barHeight(value, scale) {
    const v = num(value);
    return v > 0 ? Math.round(v * scale * 10) / 10 : 0;
}
