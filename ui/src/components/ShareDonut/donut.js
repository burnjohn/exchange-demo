// Geometry of the donut: slice values → SVG arc paths. Every slice is at least 1° wide so a tiny one stays visible
// (share-chart spec, edge cases); the others give up the same angle, so the circle still closes.
export const SIZE = 260;
const CENTRE = SIZE / 2;
const OUTER = 124;
const INNER = 76;
const MIN_DEGREES = 1;

const point = (radius, angle) => [(CENTRE + radius * Math.sin(angle)).toFixed(2), (CENTRE - radius * Math.cos(angle)).toFixed(2)];

/** @param {number[]} values @returns {string[]} one SVG path per value ('' for a zero value) */
export function arcPaths(values) {
    const total = values.reduce((a, v) => a + v, 0);
    if (!total) return values.map(() => '');
    const widths = values.map((v) => (v > 0 ? Math.max((v / total) * 360, MIN_DEGREES) : 0));
    const scale = 360 / widths.reduce((a, w) => a + w, 0);
    let start = 0;
    return widths.map((w) => {
        if (!w) return '';
        const from = (start * Math.PI) / 180;
        start += w * scale;
        // A full circle cannot be one arc: stop a hair short.
        const to = (Math.min(start, 359.99) * Math.PI) / 180;
        const big = to - from > Math.PI ? 1 : 0;
        const [ox0, oy0] = point(OUTER, from);
        const [ox1, oy1] = point(OUTER, to);
        const [ix1, iy1] = point(INNER, to);
        const [ix0, iy0] = point(INNER, from);
        return `M${ox0} ${oy0} A${OUTER} ${OUTER} 0 ${big} 1 ${ox1} ${oy1} L${ix1} ${iy1} A${INNER} ${INNER} 0 ${big} 0 ${ix0} ${iy0} Z`;
    });
}
