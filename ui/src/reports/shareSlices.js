// Slices of the share card on Totals (share-chart spec AC-2–AC-6, AC-8): a pure function of the company rows the
// table shows. Shares are client-side ratios of response values (value ÷ sum over the rows), not metric formulas.

/** The measures of the card: the by-company names, with the words the card says. */
export const SHARE_MEASURES = Object.freeze({
    bought: Object.freeze({ key: 'bought', previousKey: 'boughtPrevious', who: 'buyers', whoOne: 'buyer', column: 'Buyer', amount: 'Bought from us' }),
    sold: Object.freeze({ key: 'sold', previousKey: 'soldPrevious', who: 'sellers', whoOne: 'seller', column: 'Seller', amount: 'Sold to us' }),
});

const round1 = (n) => Math.round(n * 10) / 10;
const clean = (n) => (n === 0 ? 0 : n); // no "-0"

/**
 * @param {Array<{ id: number, name: string, bought: number | null, sold: number | null, boughtPrevious?: number | null, soldPrevious?: number | null }>} rows
 *   the rows of the table (without the Total row), as the filters left them
 * @param {'bought' | 'sold'} measure
 * @param {number} [limit=6] named slices; the rest is one "Other (N buyers)" slice
 * @returns {{ slices: Array<{ id: number | 'other', name: string, value: number, share: number, sharePrev: number | null,
 *   points: number | null, isNew: boolean, isOther: boolean }>, total: number, n: number }}
 *   `total` = the sum of the slices; `n` = companies with a non-zero value
 */
export function shareSlices(rows, measure, limit = 6) {
    const m = SHARE_MEASURES[measure];
    const value = (row) => Number(row[m.key]) || 0;
    const previous = (row) => Number(row[m.previousKey]) || 0;
    const previousTotal = rows.reduce((sum, row) => sum + previous(row), 0);
    // Zero companies get no slice and do not count (AC-5); ties break by name (AC-8).
    const active = rows.filter((row) => value(row) > 0).sort((a, b) => value(b) - value(a) || String(a.name).localeCompare(String(b.name)));
    const total = active.reduce((sum, row) => sum + value(row), 0);
    if (!total) return { slices: [], total: 0, n: 0 };

    const make = (id, name, v, prev, isOther) => {
        const share = (v / total) * 100;
        const sharePrev = previousTotal ? (prev / previousTotal) * 100 : null;
        return {
            id, name, value: v, share: round1(share), sharePrev: sharePrev === null ? null : round1(sharePrev),
            points: sharePrev === null ? null : clean(round1(share - sharePrev)), isNew: prev === 0, isOther,
        };
    };
    const named = active.slice(0, limit).map((row) => make(row.id, row.name, value(row), previous(row), false));
    const rest = active.slice(limit);
    if (rest.length) {
        const label = `Other (${rest.length} ${rest.length === 1 ? m.whoOne : m.who})`;
        named.push(make('other', label, rest.reduce((s, r) => s + value(r), 0), rest.reduce((s, r) => s + previous(r), 0), true));
    }
    return { slices: named, total, n: active.length };
}
