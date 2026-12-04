// Spec AC-11: buyer and seller fixtures contain nothing the contract withholds from them; cabinet invariants.
import { describe, expect, it } from 'vitest';
import { COMPARISON_SUFFIX, PERIOD_SEPARATOR, allowedFor, withheldFor } from '../../src/api/contract.js';
import { FIXTURES } from '../../src/mocks/fixtures/index.js';
import { PREV, SEL, cents, company, one } from './helpers.js';

/** API persona a fixture answers: a both-sided cabinet runs its sold side as seller, its bought side as buyer. */
const apiPersona = (f) => (f.actor.persona === 'both' ? (f.caseId.endsWith('-sold') ? 'seller' : 'buyer') : f.actor.persona);
/** A both-sided cabinet's company has both sides; the others have their own. */
const sidesOf = (f) => (f.actor.persona === 'both' ? ['buyer', 'seller'] : [f.actor.persona]);
const cabinets = FIXTURES.filter((f) => f.report === 'by-company' && f.actor.persona !== 'exchange'); // traffic: tests/fixtures/traffic.test.js

/** The field name behind a response key: `2026-09__dspSpendComparison` → `dspSpend`. */
export function fieldOf(key) {
    const bare = key.includes(PERIOD_SEPARATOR) ? key.split(PERIOD_SEPARATOR).pop() : key;
    return bare.endsWith(COMPARISON_SUFFIX) ? bare.slice(0, -COMPARISON_SUFFIX.length) : bare;
}

/** Every object key in `value`, recursively, with its path. */
export function keysOf(value, path = '') {
    if (Array.isArray(value)) return value.flatMap((v, i) => keysOf(v, `${path}[${i}]`));
    if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([key, v]) => [{ key, path: `${path}.${key}` }, ...keysOf(v, `${path}.${key}`)]);
    }
    return [];
}

/** Withheld names a fixture leaks: in any key (recursively) or among the requested names. */
export function leaks(f) {
    const withheld = new Set(withheldFor(apiPersona(f), sidesOf(f)));
    const fromKeys = keysOf(f).filter(({ key }) => withheld.has(fieldOf(key))).map(({ path }) => path);
    const requested = [...f.request.dimensions, ...f.request.metrics, ...(f.request.filters || []).map((x) => x.name)];
    return [...fromKeys, ...requested.filter((n) => withheld.has(n)).map((n) => `request: ${n}`)];
}

describe('access (spec AC-11)', () => {
    it('there are buyer, seller and both-sided fixtures to check', () => {
        expect(new Set(cabinets.map((f) => f.actor.persona))).toEqual(new Set(['buyer', 'seller', 'both']));
    });

    for (const f of cabinets) {
        it(`${f.file}: no withheld key, only the persona's allowed metrics and dimensions`, () => {
            expect(leaks(f)).toEqual([]);
            const allowed = allowedFor(apiPersona(f), sidesOf(f));
            expect(f.request.metrics.every((m) => allowed.metrics.includes(m))).toBe(true);
            expect(f.request.dimensions.every((d) => allowed.dimensions.includes(d))).toBe(true);
            for (const row of f.response.data) {
                for (const key of Object.keys(row)) expect(allowed.metrics.concat(allowed.dimensions), key).toContain(fieldOf(key));
            }
        });
    }

    it('the check catches a leak, also deep in a row and in a pivoted comparison key', () => {
        const base = cabinets.find((f) => f.file === 'buyer-apex-months.1.json');
        const deep = { ...base, response: { ...base.response, data: [{ ...base.response.data[0], '2026-09__netProfitComparison': '1.00' }] } };
        expect(leaks(deep)).toEqual(['.response.data[0].2026-09__netProfitComparison']);
        expect(leaks({ ...base, response: { data: [{ x: { companyName: 'BrightBid' } }] } })).toEqual(['.response.data[0].x.companyName']);
        expect(leaks({ ...base, request: { ...base.request, metrics: ['sspSpend'] } })).toEqual(['request: sspSpend']);
    });
});

describe('cabinet invariants (spec AC-10, AC-12)', () => {
    it('cabinet months add up to the period and the comparison period', () => {
        for (const [totals, monthsId, metric] of [['buyer-apex-totals', 'buyer-apex-months', 'dspSpend'],
            ['seller-streamnest-totals', 'seller-streamnest-months', 'sspSpend']]) {
            const t = one(totals);
            const m = one(monthsId, 1);
            for (const key of [metric, 'impressions']) {
                expect(SEL.reduce((s, p) => s + cents(m[`${p}__${key}`]), 0)).toBe(cents(t[key]));
                expect(PREV.reduce((s, p) => s + cents(m[`${p}__${key}`]), 0)).toBe(cents(t[`${key}Comparison`]));
            }
        }
        for (const [id, metric] of [['both-brightbid-sold', 'sspSpend'], ['both-brightbid-bought', 'dspSpend']]) {
            const m = one(id, 2);
            expect(SEL.reduce((s, p) => s + cents(m[`${p}__${metric}`]), 0)).toBe(cents(one(id, 1)[metric]));
            expect(one(id, 1)[metric]).toBe(company('BrightBid')[metric]);
        }
    });
    it('the current month is partial: Dec 1 to today, outside the 12 months', () => {
        for (const f of cabinets.filter((x) => x.request.dateFrom === '2026-12-01')) {
            expect(f.request.dateTo, f.file).toBe('2026-12-02');
        }
        expect(cabinets.filter((x) => x.request.dateFrom === '2026-12-01')).toHaveLength(4);
        for (const f of cabinets.filter((x) => x.request.dimensions.includes('dateMonth'))) {
            expect(f.request.dateTo, f.file).toBe('2026-11-30');
        }
    });
});
