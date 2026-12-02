import { describe, expect, it } from 'vitest';
import { buildShareChartRows } from './shareChart';

const make = n => Array.from({ length: n }, (_, i) => ({ name: `C${i + 1}`, profit: (i + 1) * 10 }));
const build = (rows, limit) => buildShareChartRows(rows, 'name', 'profit', 'Profit', limit);
const sumValues = data => data.slice(1).reduce((s, [, v]) => s + v, 0);

describe('buildShareChartRows', () => {
    it('AC-1/AC-3: 25 rows give top 20 and Other = sum of the rest', () => {
        const rows = make(25);
        const data = build(rows);
        expect(data[0]).toEqual(['Name', 'Profit']);
        expect(data).toHaveLength(1 + 20 + 1);
        expect(data[1]).toEqual(['C25', 250]);
        expect(data[20]).toEqual(['C6', 60]);
        expect(data[21]).toEqual(['Other', 10 + 20 + 30 + 40 + 50]);
        expect(sumValues(data)).toBe(rows.reduce((s, r) => s + r.profit, 0));
    });

    it('AC-2: exactly 20 rows have no Other', () => {
        const data = build(make(20));
        expect(data).toHaveLength(21);
        expect(data.some(([n]) => n === 'Other')).toBe(false);
    });

    it('AC-2: 3 rows have no Other', () => {
        const data = build(make(3));
        expect(data).toEqual([['Name', 'Profit'], ['C3', 30], ['C2', 20], ['C1', 10]]);
    });

    it('AC-2: empty input gives only the header', () => {
        expect(build([])).toEqual([['Name', 'Profit']]);
    });

    it('AC-4: a repeated name is one slice with the summed value', () => {
        const rows = [
            { name: 'A', profit: 5 },
            { name: 'B', profit: 8 },
            { name: 'A', profit: 7 },
        ];
        expect(build(rows)).toEqual([['Name', 'Profit'], ['A', 12], ['B', 8]]);
    });

    it('AC-4: repeated names count as one toward the limit', () => {
        const rows = [...make(20), { name: 'C1', profit: 1 }];
        const data = build(rows);
        expect(data.some(([n]) => n === 'Other')).toBe(false);
        expect(data).toHaveLength(21);
    });

    it('input order does not matter', () => {
        const rows = make(25);
        const reversed = [...rows].reverse();
        const shuffled = [...rows].sort((a, b) => (a.profit % 30) - (b.profit % 30));
        expect(build(reversed)).toEqual(build(rows));
        expect(build(shuffled)).toEqual(build(rows));
    });

    it('respects a custom limit', () => {
        const data = build(make(5), 2);
        expect(data).toEqual([['Name', 'Profit'], ['C5', 50], ['C4', 40], ['Other', 60]]);
    });
});
