// Spec AC-12: seed names, canvas numbers and the required cases.
import { describe, expect, it } from 'vitest';
import { FIXTURE_CASES, REQUIRED_COMPANIES } from '../../src/mocks/catalog.js';
import { FIXTURES } from '../../src/mocks/fixtures/index.js';
import { cents, company, fixturesOf, one, rows } from './helpers.js';

// database/seed/ReferenceDataSeeder.php SSP_COMPANIES + DSP_COMPANIES (the ui container cannot read it).
const SEED = ['BlueOrbit Media', 'Pixelwave Publishing', 'Vertex Sports', 'StreamNest TV', 'Appetite Games', 'NorthPeak News',
    'Granite Finance Daily', 'Lumen Apps', 'Harbor Mobile', 'CloudCast Radio', 'Bytewise Studio', 'Echo Podcasts',
    'Sunbeam Lifestyle', 'Kiwi Local', 'Apex Demand', 'BrightBid', 'Falcon Programmatic', 'Kinetic Video Ads', 'Cobalt DSP',
    'Delta Reach', 'Ion Performance', 'Glide Media Buying', 'Evergreen Ads', 'Jade Audience', 'Horizon Bidder',
    'Lattice Retail Media'];

const companies = rows('exchange-companies');
const isNew = (r) => cents(r.netProfitComparison) === 0 && cents(r.netProfit) !== 0;
const isLost = (r) => cents(r.netProfit) === 0 && cents(r.netProfitComparison) !== 0;

describe('catalog coverage (spec AC-12)', () => {
    it('every catalog case has a fixture, with the catalog actor (persona, company name, a real id)', () => {
        for (const c of FIXTURE_CASES) {
            const files = fixturesOf(c.id);
            expect(files.length, c.id).toBeGreaterThan(0);
            for (const f of files) {
                expect(f.actor.persona).toBe(c.actor.persona);
                expect(f.actor.company && f.actor.company.name).toBe(c.actor.company && c.actor.company.name);
                if (f.actor.company) expect(f.actor.company.id).toBeGreaterThan(0);
            }
        }
        expect(FIXTURES.every((f) => FIXTURE_CASES.some((c) => c.id === f.caseId))).toBe(true);
    });

    it('every company and counterpart name is a seed name', () => {
        const namesOf = (f) => {
            if (f.report === 'company-changes') return f.response.items.map((i) => i.name);
            if (f.report === 'traffic') return (f.response.concentration?.top5Buyers ?? []).map((c) => c.name);
            if (f.report === 'by-company') return f.response.data.flatMap((r) => [r.companyName, r.counterpartCompanyName]);
            return []; // reference lists
        };
        const names = FIXTURES.flatMap(namesOf)
            .concat(FIXTURES.map((f) => f.actor.company && f.actor.company.name))
            .filter(Boolean);
        expect(names.filter((n) => !SEED.includes(n))).toEqual([]);
    });
});

describe('required cases (spec AC-12)', () => {
    it('at least 24 companies, one row each', () => {
        expect(companies.length).toBeGreaterThanOrEqual(24);
        expect(new Set(companies.map((r) => r.companyId)).size).toBe(companies.length);
    });

    it('BrightBid is on both sides; one-sided buyers and sellers exist', () => {
        expect(company(REQUIRED_COMPANIES.bothSides).companySides).toBe('buyer,seller');
        expect(companies.some((r) => r.companySides === 'buyer' && r.sspSpend === null)).toBe(true);
        expect(companies.some((r) => r.companySides === 'seller' && r.dspSpend === null)).toBe(true);
    });

    it('Lumen Apps is loss-making, StreamNest TV is new, and at least one company is lost', () => {
        expect(cents(company(REQUIRED_COMPANIES.lossMaking).netProfit)).toBeLessThan(0);
        expect(isNew(company(REQUIRED_COMPANIES.newCompany))).toBe(true);
        expect(companies.filter(isLost).map((r) => r.companyName)).toContain('Glide Media Buying');
    });

    it('a company with one endpoint, and one with several', () => {
        expect(rows('endpoints-one')).toHaveLength(1);
        expect(rows('endpoints-brightbid').length).toBeGreaterThan(1);
    });

    it('counterparts: more than 5 (top 5 + Other) and fewer than 5 (no Other)', () => {
        for (const f of fixturesOf('panel-brightbid').slice(3)) expect(f.response.data.length).toBeGreaterThan(5);
        expect(fixturesOf('counterparts-few')[3].response.data.length).toBeLessThan(5);
    });

    it('by period: each of the 4 metrics at ≤ 13 month columns, and one request above 13 periods', () => {
        const metrics = fixturesOf('exchange-by-period-month').filter((f) => f.request.dimensions.includes('companyId'))
            .map((f) => f.request.metrics[0]);
        expect(metrics.sort()).toEqual(['dspSpend', 'netBoughtSold', 'netProfit', 'sspSpend']);
        const tooMany = one('exchange-by-period-too-many');
        expect(Object.keys(tooMany).filter((k) => k.includes('__')).length).toBeGreaterThan(13);
    });

    it('the new seller has empty months before Oct 2026', () => {
        const m = one('seller-streamnest-months', 1);
        expect(cents(m['2026-09__sspSpend'])).toBe(0);
        expect(cents(m['2026-10__sspSpend'])).toBeGreaterThan(0);
        expect(cents(one('seller-streamnest-totals').sspSpendComparison)).toBe(0);
    });
});

describe('canvas numbers (spec AC-12)', () => {
    it('exchange: hero, calculation and table', () => {
        const t = one('exchange-totals');
        expect([t.netProfit, t.netProfitComparison, t.dspSpend, t.sspSpend, t.profit, t.netProfitDeduction])
            .toEqual(['268400.00', '251300.00', '1312900.00', '938700.00', '374200.00', '105800.00']);
        expect(Number(t.margin).toFixed(1)).toBe('28.5');
        const bb = company('BrightBid');
        expect([bb.sspSpend, bb.dspSpend, bb.netBoughtSold, bb.netProfit]).toEqual(['61200.00', '228400.00', '167200.00', '69800.00']);
        expect(rows('panel-brightbid', 2).map((r) => [r.side, r.netProfit])).toEqual([['buyer', '50300.00'], ['seller', '19500.00']]);
        expect(company('Lumen Apps').netProfit).toBe('-600.00');
    });

    it('cabinets: Apex Demand, StreamNest TV and BrightBid', () => {
        const apex = one('buyer-apex-totals');
        expect([apex.dspSpend, apex.dspSpendComparison, apex.impressions]).toEqual(['231400.00', '218100.00', '98200000']);
        expect(one('buyer-apex-months', 2).dspSpend).toBe('5100.00');
        const sn = one('seller-streamnest-totals');
        expect([sn.sspSpend, sn.impressions, Number(sn.ecpmSsp).toFixed(2)]).toEqual(['48000.00', '23700000', '2.03']);
        expect(one('seller-streamnest-months', 2).sspSpend).toBe('2300.00');
        expect([one('both-brightbid-sold', 1).sspSpend, one('both-brightbid-bought', 1).dspSpend]).toEqual(['61200.00', '228400.00']);
        expect([one('both-brightbid-sold', 1).sspSpendComparison, one('both-brightbid-bought', 1).dspSpendComparison])
            .toEqual(['58800.00', '211700.00']);
    });
});
