// What changed (spec 2026-12-03-what-changed AC-1–AC-7, AC-10–AC-12): the `company-changes` fixtures follow the rules
// of the spec and agree with the by-company fixtures of the same period.
import { describe, expect, it } from 'vitest';
import { CHANGE_KIND_ORDER } from '../../src/api/contract.js';
import { cents, company, fixture } from './helpers.js';

const all = fixture('changes-all').response;
const byName = (items, name) => items.find((i) => i.name === name);
const change = (i) => i.netProfit - i.netProfitPrevious;

describe('changes-all: Sep–Nov 2026 against Jun–Aug 2026 (AC-1)', () => {
    it('the request is the period and `previous`; the previous period has the same length', () => {
        expect(fixture('changes-all').request).toEqual({ period: { from: '2026-09-01', to: '2026-11-30' }, compare: 'previous' });
        expect(all.previousPeriod).toEqual({ from: '2026-06-01', to: '2026-08-31', hasData: true });
    });

    it('lists every kind, and the counts are the items per kind', () => {
        for (const kind of CHANGE_KIND_ORDER) expect(all.counts[kind], kind).toBeGreaterThan(0);
        for (const kind of CHANGE_KIND_ORDER) expect(all.items.filter((i) => i.kind === kind), kind).toHaveLength(all.counts[kind]);
        expect(Object.keys(all.counts)).toEqual([...CHANGE_KIND_ORDER]);
    });

    it('is ordered by kind, then by the change in dollars (largest first), then by name (AC-7)', () => {
        const key = (i) => [CHANGE_KIND_ORDER.indexOf(i.kind), -Math.abs(change(i)), i.name];
        const sorted = [...all.items].sort((a, b) => {
            const [ka, kb] = [key(a), key(b)];
            return ka[0] - kb[0] || ka[1] - kb[1] || ka[2].localeCompare(kb[2]);
        });
        expect(all.items.map((i) => i.name)).toEqual(sorted.map((i) => i.name));
    });

    it('turned loss-making: negative now, zero or above before (AC-2); Lumen Apps is one', () => {
        for (const i of all.items.filter((x) => x.kind === 'loss')) {
            expect(i.netProfit, i.name).toBeLessThan(0);
            expect(i.netProfitPrevious, i.name).toBeGreaterThanOrEqual(0);
        }
        expect(byName(all.items, 'Lumen Apps').kind).toBe('loss');
    });

    it('stopped: deals before, none now, the date of the last deal (AC-3)', () => {
        const stopped = all.items.filter((i) => i.kind === 'stopped');
        expect(stopped.map((i) => i.name)).toEqual(['Glide Media Buying', 'Sunbeam Lifestyle']);
        for (const i of stopped) {
            expect([i.bought ?? 0, i.sold ?? 0]).toEqual([0, 0]);
            expect(i.lastDealOn, i.name).toMatch(/^2026-0[678]-\d\d$/);
            expect(i.firstDealOn).toBeUndefined();
        }
    });

    it('dropped and grew need 3 % and $1,000 (AC-4, AC-6)', () => {
        for (const i of all.items.filter((x) => x.kind === 'dropped')) {
            expect(change(i), i.name).toBeLessThanOrEqual(-1000);
            expect(change(i) / i.netProfitPrevious, i.name).toBeLessThanOrEqual(-0.03);
        }
        for (const i of all.items.filter((x) => x.kind === 'grew')) {
            expect(change(i), i.name).toBeGreaterThanOrEqual(1000);
            expect(change(i) / i.netProfitPrevious, i.name).toBeGreaterThanOrEqual(0.03);
        }
    });

    it('new: no deals before, the date of the first deal, StreamNest TV is one (AC-5)', () => {
        const fresh = all.items.filter((i) => i.kind === 'new');
        expect(fresh.map((i) => i.name)).toContain('StreamNest TV');
        for (const i of fresh) {
            expect([i.netProfitPrevious, i.boughtPrevious ?? 0, i.soldPrevious ?? 0]).toEqual([0, 0, 0]);
            expect(i.firstDealOn, i.name).toMatch(/^2026-(09|10|11)-\d\d$/);
            expect(i.lastDealOn).toBeUndefined();
        }
    });

    it('a company is listed once; a side it does not have is null, never 0', () => {
        expect(new Set(all.items.map((i) => i.companyId)).size).toBe(all.items.length);
        for (const i of all.items) {
            expect(i.bought === null, i.name).toBe(!i.sides.includes('buyer'));
            expect(i.sold === null, i.name).toBe(!i.sides.includes('seller'));
            expect(i.boughtPrevious === null, i.name).toBe(!i.sides.includes('buyer'));
            expect(i.soldPrevious === null, i.name).toBe(!i.sides.includes('seller'));
        }
    });

    it('its numbers are the company row of the by-company report for the same period (Numbers)', () => {
        for (const i of all.items) {
            const row = company(i.name);
            expect(i.companyId, i.name).toBe(row.companyId);
            expect(i.sides.join(','), i.name).toBe(row.companySides);
            expect(i.netProfit * 100, i.name).toBe(cents(row.netProfit));
            expect(i.netProfitPrevious * 100, i.name).toBe(cents(row.netProfitComparison));
            expect(i.bought === null ? null : i.bought * 100, i.name).toBe(row.dspSpend === null ? null : cents(row.dspSpend));
            expect(i.sold === null ? null : i.sold * 100, i.name).toBe(row.sspSpend === null ? null : cents(row.sspSpend));
        }
    });
});

describe('year ago (spec 2026-12-03-what-changed-year-ago AC-2, AC-5, AC-6, AC-7)', () => {
    const year = fixture('changes-year');
    const noData = fixture('changes-year-no-data');
    const dollars = (i) => Math.abs(change(i));

    it('every fixture echoes `compare`: previous for the old ones, year for the new ones', () => {
        for (const id of ['changes-all', 'changes-manager', 'changes-empty', 'changes-no-previous']) {
            expect(fixture(id).response.compare, id).toBe('previous');
        }
        expect(year.request.compare).toBe('year');
        expect(year.response.compare).toBe('year');
        expect(noData.request.compare).toBe('year');
        expect(noData.response.compare).toBe('year');
    });

    it('partly covered: Sep–Nov against Sep–Nov of last year, data from 2025-10-01, both windows cut (AC-7)', () => {
        expect(year.request.period).toEqual({ from: '2026-09-01', to: '2026-11-30' });
        expect(year.response.coveredFrom).toBe('2025-10-01');
        expect(year.response.previousPeriod).toEqual({ from: '2025-10-01', to: '2025-11-30', hasData: true });
    });

    it('lists every kind, counts are the items per kind, in the order of the list (AC-2)', () => {
        const { items, counts } = year.response;
        expect(Object.keys(counts)).toEqual([...CHANGE_KIND_ORDER]);
        for (const kind of CHANGE_KIND_ORDER) {
            expect(counts[kind], kind).toBeGreaterThan(0);
            expect(items.filter((i) => i.kind === kind), kind).toHaveLength(counts[kind]);
        }
        const key = (i) => [CHANGE_KIND_ORDER.indexOf(i.kind), -dollars(i), i.name];
        const sorted = [...items].sort((a, b) => {
            const [ka, kb] = [key(a), key(b)];
            return ka[0] - kb[0] || ka[1] - kb[1] || ka[2].localeCompare(kb[2]);
        });
        expect(items.map((i) => i.name)).toEqual(sorted.map((i) => i.name));
        expect(new Set(items.map((i) => i.companyId)).size).toBe(items.length);
    });

    it('follows the kind rules: 3 % and $1,000, loss, stopped and new on the covered days', () => {
        for (const i of year.response.items) {
            if (i.kind === 'loss') { expect(i.netProfit, i.name).toBeLessThan(0); expect(i.netProfitPrevious, i.name).toBeGreaterThanOrEqual(0); }
            if (i.kind === 'dropped') { expect(change(i), i.name).toBeLessThanOrEqual(-1000); expect(change(i) / i.netProfitPrevious, i.name).toBeLessThanOrEqual(-0.03); }
            if (i.kind === 'grew') { expect(change(i), i.name).toBeGreaterThanOrEqual(1000); expect(change(i) / i.netProfitPrevious, i.name).toBeGreaterThanOrEqual(0.03); }
            if (i.kind === 'new') {
                expect([i.netProfitPrevious, i.boughtPrevious ?? 0, i.soldPrevious ?? 0], i.name).toEqual([0, 0, 0]);
                expect(i.firstDealOn, i.name).toMatch(/^2026-(10|11)-\d\d$/);
            }
            if (i.kind === 'stopped') {
                expect([i.bought ?? 0, i.sold ?? 0], i.name).toEqual([0, 0]);
                expect(i.lastDealOn, i.name).toMatch(/^2025-(10|11)-\d\d$/);
            }
            expect(i.bought === null, i.name).toBe(!i.sides.includes('buyer'));
            expect(i.sold === null, i.name).toBe(!i.sides.includes('seller'));
        }
    });

    it('no data a year earlier: says so, lists only new (and loss-making) companies (AC-6)', () => {
        expect(noData.response.previousPeriod).toEqual({ from: '2024-12-01', to: '2025-02-28', hasData: false });
        expect(noData.response.coveredFrom).toBeUndefined();
        expect(noData.response.items.length).toBeGreaterThan(0);
        expect(noData.response.items.every((i) => ['new', 'loss'].includes(i.kind))).toBe(true);
        expect(noData.response.items.every((i) => i.netProfitPrevious === 0)).toBe(true);
    });

    it('both are for the exchange', () => {
        expect(year.actor).toEqual({ persona: 'exchange', company: null });
        expect(noData.actor).toEqual({ persona: 'exchange', company: null });
    });
});

describe('the other changes fixtures', () => {
    it('one manager: a subset of the items, counts of that manager (AC-10)', () => {
        const f = fixture('changes-manager');
        expect(f.request).toEqual({ ...fixture('changes-all').request, manager: 1 });
        expect(f.response.items.length).toBeGreaterThan(0);
        expect(f.response.items.length).toBeLessThan(all.items.length);
        for (const i of f.response.items) expect(byName(all.items, i.name)).toEqual(i);
        for (const kind of CHANGE_KIND_ORDER) expect(f.response.items.filter((i) => i.kind === kind)).toHaveLength(f.response.counts[kind]);
    });

    it('nothing moved: a manager whose companies are all steady (AC-12)', () => {
        const f = fixture('changes-empty');
        expect(f.request.manager).toBe(4);
        expect(f.response.items).toEqual([]);
        expect(Object.values(f.response.counts)).toEqual([0, 0, 0, 0, 0]);
        expect(f.response.previousPeriod.hasData).toBe(true);
    });

    it('no previous period: says so, lists only new (and loss-making) companies (AC-11)', () => {
        const f = fixture('changes-no-previous');
        expect(f.response.previousPeriod).toEqual({ from: '2025-09-01', to: '2025-11-30', hasData: false });
        expect(f.response.items.length).toBeGreaterThan(0);
        expect(f.response.items.every((i) => ['new', 'loss'].includes(i.kind))).toBe(true);
        expect(f.response.items.every((i) => i.netProfitPrevious === 0)).toBe(true);
    });

    it('every changes fixture is for the exchange', () => {
        for (const id of ['changes-all', 'changes-manager', 'changes-empty', 'changes-no-previous']) {
            expect(fixture(id).actor).toEqual({ persona: 'exchange', company: null });
        }
    });
});
