// Shared helpers of the fixture tests: numbers as cents, so string counters compare exactly.
import { fixture, fixturesOf } from '../../src/mocks/fixtures/index.js';

export const cents = (v) => (v === null || v === undefined ? 0 : Math.round(Number(v) * 100));
export const rows = (caseId, n) => fixture(caseId, n).response.data;
export const one = (caseId, n) => rows(caseId, n)[0];
export const sumOf = (list, key) => list.reduce((s, r) => s + cents(r[key]), 0);
export const company = (name) => rows('exchange-companies').find((r) => r.companyName === name);
export const months = (from, to) => {
    const out = [];
    for (let [y, m] = from.split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` <= to; m === 12 ? (y++, m = 1) : m++) {
        out.push(`${y}-${String(m).padStart(2, '0')}`);
    }
    return out;
};
export const SEL = months('2026-09', '2026-11');
export const PREV = months('2026-06', '2026-08');
export const YEAR = months('2025-12', '2026-11');
export const pivotSum = (row, list, metric) => list.reduce((s, p) => s + cents(row[`${p}__${metric}`]), 0);
export { fixture, fixturesOf };
