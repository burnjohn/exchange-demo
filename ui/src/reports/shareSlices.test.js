// Share chart spec AC-2–AC-6, AC-8: the slices of the card.
import { describe, expect, it } from 'vitest';
import { shareSlices } from './shareSlices.js';

const buyers = (n, { start = 100 } = {}) => Array.from({ length: n }, (_, i) => ({
    id: i + 1, name: `Buyer ${String(i + 1).padStart(2, '0')}`, bought: start - i * 5, boughtPrevious: start - i * 5, sold: null, soldPrevious: null,
}));
const sum = (slices) => slices.reduce((a, s) => a + s.value, 0);

describe('shareSlices', () => {
    it('AC-2: 14 buyers → the 6 largest named, largest first, and Other (8 buyers) with the sum of the rest', () => {
        const rows = buyers(14);
        const { slices, total, n } = shareSlices(rows, 'bought');
        expect(slices).toHaveLength(7);
        expect(slices.slice(0, 6).map((s) => s.name)).toEqual(['Buyer 01', 'Buyer 02', 'Buyer 03', 'Buyer 04', 'Buyer 05', 'Buyer 06']);
        expect(slices[6]).toMatchObject({ id: 'other', name: 'Other (8 buyers)', isOther: true, value: rows.slice(6).reduce((a, r) => a + r.bought, 0) });
        expect(n).toBe(14);
        expect(sum(slices)).toBe(total);
    });

    it('AC-2: exactly 7 companies → "Other (1 buyer)"; sellers say sellers', () => {
        expect(shareSlices(buyers(7), 'bought').slices.at(-1).name).toBe('Other (1 buyer)');
        const sellers = buyers(9).map((r) => ({ ...r, sold: r.bought, soldPrevious: r.boughtPrevious, bought: null }));
        expect(shareSlices(sellers, 'sold').slices.at(-1).name).toBe('Other (3 sellers)');
    });

    it('AC-3: 6 companies or fewer → one slice each, no Other', () => {
        expect(shareSlices(buyers(6), 'bought').slices.map((s) => s.isOther)).toEqual([false, false, false, false, false, false]);
        const two = shareSlices(buyers(2), 'bought');
        expect(two.slices).toHaveLength(2);
        expect(two.slices.map((s) => s.share)).toEqual([51.3, 48.7]);
    });

    it('AC-4: the slices add up to the total of the rows given', () => {
        const rows = buyers(20, { start: 237 });
        const { slices, total } = shareSlices(rows, 'bought');
        expect(sum(slices)).toBe(total);
        expect(total).toBe(rows.reduce((a, r) => a + r.bought, 0));
    });

    it('AC-5: a zero or missing value gets no slice and does not count; a seller-only company is not a buyer', () => {
        const rows = [...buyers(3), { id: 90, name: 'Seller only', bought: null, sold: 500, boughtPrevious: null, soldPrevious: 400 }, { id: 91, name: 'Zero', bought: 0, boughtPrevious: 5, sold: 1 }];
        const { slices, n } = shareSlices(rows, 'bought');
        expect(slices.map((s) => s.name)).toEqual(['Buyer 01', 'Buyer 02', 'Buyer 03']);
        expect(n).toBe(3);
        expect(shareSlices(rows, 'sold').slices.map((s) => s.name)).toEqual(['Seller only', 'Zero']);
    });

    it('AC-6: share with 1 decimal, the change in percentage points against the previous period, "new" without a previous value', () => {
        const rows = [
            { id: 1, name: 'A', bought: 60, boughtPrevious: 40 },
            { id: 2, name: 'B', bought: 40, boughtPrevious: 60 },
            { id: 3, name: 'C', bought: 0, boughtPrevious: 0 },
        ];
        const { slices } = shareSlices(rows, 'bought');
        expect(slices[0]).toMatchObject({ share: 60, sharePrev: 40, points: 20, isNew: false });
        expect(slices[1]).toMatchObject({ share: 40, sharePrev: 60, points: -20 });
        const fresh = shareSlices([{ id: 1, name: 'Old', bought: 70, boughtPrevious: 100 }, { id: 2, name: 'New one', bought: 30, boughtPrevious: 0 }], 'bought').slices;
        expect(fresh[1]).toMatchObject({ name: 'New one', isNew: true, share: 30, sharePrev: 0, points: 30 });
    });

    it('AC-8: a tie at the 6th place goes to the name that sorts first, whatever the input order', () => {
        const rows = [...buyers(5, { start: 100 }), { id: 50, name: 'Zed', bought: 10, boughtPrevious: 1 }, { id: 51, name: 'Alpha', bought: 10, boughtPrevious: 1 }, { id: 52, name: 'Mid', bought: 3, boughtPrevious: 1 }];
        const a = shareSlices(rows, 'bought').slices.map((s) => s.name);
        const b = shareSlices([...rows].reverse(), 'bought').slices.map((s) => s.name);
        expect(a).toEqual(b);
        expect(a[5]).toBe('Alpha');
        expect(a[6]).toBe('Other (2 buyers)');
    });

    it('AC-9: nothing in the period → no slices', () => {
        expect(shareSlices([{ id: 1, name: 'A', bought: 0, boughtPrevious: 4 }], 'bought')).toEqual({ slices: [], total: 0, n: 0 });
        expect(shareSlices([], 'sold')).toEqual({ slices: [], total: 0, n: 0 });
    });
});
