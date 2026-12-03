// Spec AC-10: the mock data keeps the report invariants.
import { describe, expect, it } from 'vitest';
import { FIXTURES } from '../../src/mocks/fixtures/index.js';
import { PREV, SEL, YEAR, cents, company, fixturesOf, one, pivotSum, rows, sumOf } from './helpers.js';

const totals = one('exchange-totals');
const companies = rows('exchange-companies');

describe('exchange totals (spec AC-10)', () => {
    it('Σ company sold and bought = totals, for the period and the comparison period', () => {
        expect(sumOf(companies, 'sspSpend')).toBe(cents(totals.sspSpend));
        expect(sumOf(companies, 'dspSpend')).toBe(cents(totals.dspSpend));
        expect(sumOf(companies, 'sspSpendComparison')).toBe(cents(totals.sspSpendComparison));
        expect(sumOf(companies, 'dspSpendComparison')).toBe(cents(totals.dspSpendComparison));
    });

    it('gross − deduction = net profit, and gross = bought − sold', () => {
        for (const sfx of ['', 'Comparison']) {
            expect(cents(totals[`profit${sfx}`]) - cents(totals[`netProfitDeduction${sfx}`])).toBe(cents(totals[`netProfit${sfx}`]));
            expect(cents(totals[`dspSpend${sfx}`]) - cents(totals[`sspSpend${sfx}`])).toBe(cents(totals[`profit${sfx}`]));
        }
    });

    it('months add up to the period and to the comparison period; each month keeps gross − deduction = net', () => {
        const m = one('exchange-months');
        for (const metric of ['dspSpend', 'sspSpend', 'profit', 'netProfitDeduction', 'netProfit']) {
            expect(pivotSum(m, SEL, metric), metric).toBe(cents(totals[metric]));
            expect(pivotSum(m, PREV, metric), metric).toBe(cents(totals[`${metric}Comparison`]));
        }
        for (const p of YEAR) {
            expect(cents(m[`${p}__profit`]) - cents(m[`${p}__netProfitDeduction`])).toBe(cents(m[`${p}__netProfit`]));
        }
    });

    it('net (bought − sold) of each company is its bought minus its sold', () => {
        for (const r of companies) expect(cents(r.netBoughtSold), r.companyName).toBe(cents(r.dspSpend) - cents(r.sspSpend));
    });
});

describe('companies over time (spec AC-10)', () => {
    it('each sparkline adds up to the company net profit (period and comparison)', () => {
        const spark = rows('exchange-sparklines');
        expect(spark).toHaveLength(companies.length);
        for (const r of companies) {
            const s = spark.find((x) => x.companyId === r.companyId);
            expect(pivotSum(s, SEL, 'netProfit'), r.companyName).toBe(cents(r.netProfit));
            expect(pivotSum(s, PREV, 'netProfit'), r.companyName).toBe(cents(r.netProfitComparison));
        }
    });

    it('by period: columns add up to the row total; Σ rows = exchange column for bought and sold', () => {
        for (const f of fixturesOf('exchange-by-period-month')) {
            const [metric] = f.request.metrics;
            const periods = Object.keys(f.response.data[0]).filter((key) => key.endsWith(`__${metric}`)).map((key) => key.split('__')[0]);
            expect(periods.length).toBeLessThanOrEqual(13);
            for (const r of f.response.data) expect(pivotSum(r, periods, metric), `${f.file} ${r.companyName}`).toBe(cents(r[metric]));
            if (f.request.dimensions.includes('companyId') || metric === 'netProfit') continue;
            const companiesFile = fixturesOf('exchange-by-period-month').find((g) => g.request.metrics[0] === metric && g !== f);
            for (const p of periods) {
                expect(sumOf(companiesFile.response.data, `${p}__${metric}`), `${metric} ${p}`).toBe(cents(f.response.data[0][`${p}__${metric}`]));
            }
        }
    });

    it('more than 13 periods: days add up to the period total', () => {
        const row = one('exchange-by-period-too-many');
        const days = Object.keys(row).filter((key) => key.includes('__')).map((key) => key.split('__')[0]);
        expect(pivotSum(row, days, 'netProfit')).toBe(cents(row.netProfit));
        expect(cents(row.netProfit)).toBe(cents(totals.netProfit));
    });
});

describe('company panel and drill-down (spec AC-10)', () => {
    for (const [caseId, name] of [['panel-brightbid', 'BrightBid'], ['panel-lumen-apps', 'Lumen Apps'], ['counterparts-few', 'StreamNest TV']]) {
        it(`${name}: panel row = table row; sides add up; months add up; counterparts + Other = the side`, () => {
            const files = fixturesOf(caseId);
            const head = files[0].response.data[0];
            const row = company(name);
            for (const key of ['sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit']) expect(head[key]).toBe(row[key]);
            expect(sumOf(files[1].response.data, 'netProfit')).toBe(cents(head.netProfit));
            const m = files[2].response.data[0];
            for (const key of ['sspSpend', 'dspSpend', 'netProfit']) expect(pivotSum(m, SEL, key), key).toBe(cents(head[key]));
            for (const f of files.slice(3)) {
                const side = f.request.filters.find((x) => x.name === 'side').value;
                const metric = side === 'buyer' ? 'dspSpend' : 'sspSpend';
                expect(sumOf(f.response.data, metric), `${name} ${side}`).toBe(cents(head[metric]));
            }
        });
    }

    for (const [caseId, name] of [['endpoints-brightbid', 'BrightBid'], ['endpoints-one', 'StreamNest TV']]) {
        it(`${name}: endpoints add up to the company row`, () => {
            const eps = rows(caseId);
            const row = company(name);
            for (const key of ['sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit', 'sspSpendComparison', 'dspSpendComparison', 'netProfitComparison']) {
                expect(sumOf(eps, key), key).toBe(cents(row[key]));
            }
        });
    }
});

describe('fixture files', () => {
    it('every response is a one-page envelope with total = rows', () => {
        for (const f of FIXTURES.filter((x) => x.report !== 'company-changes')) {
            expect(f.response.current_page, f.file).toBe(1);
            expect(f.response.total, f.file).toBe(f.response.data.length);
        }
    });
});
