// By period in weeks and with the filters (redesign AC-16, AC-18, AC-39), the endpoint sparklines and the
// both-sided netBoughtSold: the new fixtures add up, as the older ones do.
import { describe, expect, it } from 'vitest';
import { cents, company, fixture, fixturesOf, months, one, pivotSum, rows, sumOf } from './helpers.js';
import { DIMENSIONS } from '../../src/api/contract.js';

const keysOf = (row, metric) => Object.keys(row).filter((k) => k.endsWith(`__${metric}`)).map((k) => k.split('__')[0]);

describe('by period, week (AC-16, AC-18)', () => {
    it('the week dimension and group; periods are YYYY-WW, more than 13, adding up to the total', () => {
        for (const [n, weeks] of [[1, 14], [2, 27]]) {
            const f = fixture('exchange-by-period-week', n);
            expect(f.request.dimensions).toEqual([DIMENSIONS.DATE_WEEK]);
            expect(f.request.dateGroup).toBe('week');
            const row = f.response.data[0];
            const periods = keysOf(row, 'netProfit');
            expect(periods).toHaveLength(weeks);
            expect(periods.every((p) => /^2026-\d\d$/.test(p))).toBe(true);
            expect(pivotSum(row, periods, 'netProfit')).toBe(cents(row.netProfit));
        }
        expect(cents(one('exchange-by-period-week', 1).netProfit)).toBe(cents(one('exchange-totals').netProfit));
        expect(keysOf(one('exchange-by-period-week', 1), 'netProfit')[0]).toBe('2026-36');
    });
});

describe('by period with filters (AC-39)', () => {
    const filtered = fixturesOf('exchange-by-period-filtered');
    const nameOf = (f) => `${f.request.filters.map((x) => `${x.name}${x.operator}${x.value}`).join(' ')} ${f.request.metrics[0]}`;
    const withCompanies = filtered.filter((f) => f.request.dimensions.includes('companyId'));
    const hidden = (f) => f.request.filters.some((x) => x.name === 'netProfit');
    const manager = (f) => (f.request.filters.find((x) => x.name === 'accountManagerId') || {}).value;

    it('loss-making hidden: no company with a net profit of zero or less in the period', () => {
        const lossMaking = rows('exchange-companies').filter((r) => cents(r.netProfit) <= 0);
        expect(lossMaking.length).toBeGreaterThan(0);
        const netProfit = Object.fromEntries(rows('exchange-by-period-month', 1).map((r) => [r.companyId, cents(r.netProfit)]));
        for (const f of withCompanies.filter(hidden)) {
            for (const r of f.response.data) expect(netProfit[r.companyId], `${nameOf(f)} ${r.companyName}`).toBeGreaterThan(0);
        }
    });

    it('a company row equals the unfiltered row of the same metric', () => {
        for (const f of withCompanies) {
            const plain = fixturesOf('exchange-by-period-month')
                .find((g) => g.request.dimensions.includes('companyId') && g.request.metrics[0] === f.request.metrics[0]);
            for (const r of f.response.data) expect(plain.response.data.find((x) => x.companyId === r.companyId), nameOf(f)).toEqual(r);
        }
    });

    it('a manager: only that manager\'s companies, Σ rows = the manager Total, which ignores the toggle', () => {
        const mine = withCompanies.filter((f) => manager(f) === 1);
        expect(mine.length).toBeGreaterThan(0);
        const shown = mine.find((f) => !hidden(f) && f.request.metrics[0] === 'netProfit');
        const totals = filtered.find((f) => !f.request.dimensions.includes('companyId') && f.request.metrics[0] === 'netProfit');
        expect(totals.request.filters).toEqual([{ name: 'accountManagerId', operator: '=', value: 1 }]);
        const periods = months('2026-06', '2026-11');
        for (const p of periods) expect(sumOf(shown.response.data, `${p}__netProfit`), p).toBe(cents(totals.response.data[0][`${p}__netProfit`]));
        const all = mine.find((f) => hidden(f) && f.request.metrics[0] === 'netProfit');
        expect(shown.response.data.length).toBeGreaterThanOrEqual(all.response.data.length);
    });

    it('every metric has the default view (loss-making hidden)', () => {
        expect(withCompanies.filter((f) => hidden(f) && manager(f) === undefined).map((f) => f.request.metrics[0]).sort())
            .toEqual(['dspSpend', 'netBoughtSold', 'netProfit', 'sspSpend']);
    });
});

describe('drill-down sparklines (view-model gap EndpointRow.sparkline)', () => {
    for (const [caseId, name] of [['endpoints-brightbid', 'BrightBid'], ['endpoints-one', 'StreamNest TV']]) {
        it(`${name}: 12 months per endpoint, adding up to the endpoint row (period and comparison)`, () => {
            const f = fixture(`${caseId}-months`);
            expect(f.request.dimensions).toEqual(['endpointId', 'dateMonth']);
            expect(f.request.metrics).toEqual(['netProfit']);
            expect(f.request.filters).toEqual([{ name: 'companyId', operator: '=', value: company(name).companyId }]);
            for (const endpoint of rows(caseId)) {
                const series = f.response.data.find((r) => r.endpointId === endpoint.endpointId);
                expect(Object.keys(series).filter((k) => k.includes('__')), endpoint.endpointId).toHaveLength(12);
                expect(pivotSum(series, months('2026-09', '2026-11'), 'netProfit')).toBe(cents(endpoint.netProfit));
                expect(pivotSum(series, months('2026-06', '2026-08'), 'netProfit')).toBe(cents(endpoint.netProfitComparison));
            }
        });
    }
});

describe('both-sided cabinet: sold − bought (AC-25)', () => {
    it('totals and months are bought − sold, from the company row, for the cabinet run as either side', () => {
        const totals = fixture('both-brightbid-net', 1);
        expect(totals.request.metrics).toEqual(['netBoughtSold']);
        expect(totals.response.data[0].netBoughtSold).toBe(company('BrightBid').netBoughtSold);
        expect(cents(totals.response.data[0].netBoughtSoldComparison)).toBe(
            cents(one('both-brightbid-bought', 1).dspSpendComparison) - cents(one('both-brightbid-sold', 1).sspSpendComparison));
        const m = one('both-brightbid-net', 2);
        for (const p of months('2025-12', '2026-11')) {
            expect(cents(m[`${p}__netBoughtSold`]), p).toBe(cents(one('both-brightbid-bought', 2)[`${p}__dspSpend`]) - cents(one('both-brightbid-sold', 2)[`${p}__sspSpend`]));
        }
    });
});
