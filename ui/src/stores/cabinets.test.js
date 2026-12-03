// View models of the cabinets from the mock transport (spec AC-8, AC-11, AC-14).
import { describe, expect, it } from 'vitest';
import { createReportClient } from '../api/reportClient.js';
import { createMockTransport } from '../mocks/mockTransport.js';
import { loadBothCabinet, loadSideCabinet } from './cabinets.js';

const today = '2026-12-02';
const period = 'sep-nov-2026';
const APEX = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };
const STREAMNEST = { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } };
const BRIGHTBID = { persona: 'both', company: { id: 2, name: 'BrightBid' } };
const client = (actor, scenario) => createReportClient(createMockTransport({ scenario }), () => actor);

describe('buyer cabinet · Apex Demand', () => {
    it('hero, supporting figures, 12 months, Dec so far, table', async () => {
        const vm = await loadSideCabinet(client(APEX), { actor: APEX, today, period, side: 'buyer' });
        expect(vm.header).toEqual({ persona: 'buyer', personaLabel: 'Buyer', company: 'Apex Demand', nav: [{ label: 'My purchases', to: '/cabinet/purchases', current: true }] });
        expect(vm.hero).toEqual({ value: 231400, delta: { kind: 'up', percent: 6.1, previous: 218100, previousLabel: 'Jun–Aug 2026' } });
        expect(vm.supporting).toMatchObject({ impressions: 98200000, cpm: 2.3564 });
        expect(vm.months.map((m) => m.bought)).toEqual([61200, 58900, 60400, 63100, 65000, 67200, 71000, 72900, 74200, 74300, 77300, 79800]);
        expect(vm.partialMonth).toEqual({ label: 'December', value: 5100 });
        expect(vm.table.map((r) => [r.label, r.value, r.change.percent])).toEqual([['Nov 2026', 79800, 3.2], ['Oct 2026', 77300, 4], ['Sep 2026', 74300, 0.1]]);
        expect(vm.tableTotal).toEqual({ value: 231400, impressions: 98200000, cpm: 2.3564 });
    });

    it('states: empty and no-data from the transport; a seller actor on the buyer cabinet is refused (422)', async () => {
        expect((await loadSideCabinet(client(APEX, 'empty'), { actor: APEX, today, period, side: 'buyer' })).status.state).toBe('empty');
        expect((await loadSideCabinet(client(APEX, 'no-data'), { actor: APEX, today, period, side: 'buyer' })).status.state).toBe('no-data');
        await expect(loadSideCabinet(client(STREAMNEST), { actor: STREAMNEST, today, period, side: 'buyer' })).rejects.toMatchObject({ status: 422 });
    });
});

describe('seller cabinet · StreamNest TV (new)', () => {
    it('new: no Δ, first month Oct 2026, empty months are 0, table says first month', async () => {
        const vm = await loadSideCabinet(client(STREAMNEST), { actor: STREAMNEST, today, period, side: 'seller' });
        expect(vm.hero).toEqual({ value: 48000, delta: { kind: 'new', percent: null, previous: 0, previousLabel: 'Jun–Aug 2026', firstMonthLabel: 'Oct 2026' } });
        expect(vm.months.slice(0, 10).every((m) => m.sold === 0)).toBe(true);
        expect(vm.table.map((r) => [r.label, r.value, r.change.kind, r.change.percent])).toEqual([
            ['Nov 2026', 29800, 'up', 63.7], ['Oct 2026', 18200, 'new', null], ['Sep 2026', 0, 'none', null]]);
        expect(vm.partialMonth.value).toBe(2300);
    });
});

describe('both-sided cabinet · BrightBid', () => {
    it('runs the sold side as seller and the bought side as buyer; hero = sold − bought', async () => {
        const vm = await loadBothCabinet(client(BRIGHTBID), { actor: BRIGHTBID, today, period });
        expect(vm.header.nav.map((n) => n.label)).toEqual(['My numbers', 'My sales', 'My purchases']);
        expect(vm.hero).toMatchObject({ value: -167200, sentence: 'You bought $167.2K more than you sold.', previous: -152900 });
        expect(vm.sold).toMatchObject({ value: 61200, delta: { percent: 4.1 } });
        expect(vm.bought).toMatchObject({ value: 228400, delta: { percent: 7.9 } });
        expect(vm.table).toEqual([
            { label: 'Nov 2026', sold: 20900, bought: 78500, net: -57600 },
            { label: 'Oct 2026', sold: 20400, bought: 76000, net: -55600 },
            { label: 'Sep 2026', sold: 19900, bought: 73900, net: -54000 }]);
        expect(vm.links).toEqual({ sales: '/cabinet/sales', purchases: '/cabinet/purchases' });
    });

    it('reads netBoughtSold (AC-25): the hero, the month points and the table come from it, one request each, as buyer', async () => {
        const seen = [];
        const transport = createMockTransport();
        const spy = { run: (name, request, actor) => { if (request.metrics.length === 1 && request.metrics[0] === 'netBoughtSold') seen.push([request.dimensions.length, actor.persona]); return transport.run(name, request, actor); } };
        const vm = await loadBothCabinet(createReportClient(spy, () => BRIGHTBID), { actor: BRIGHTBID, today, period });
        expect(seen).toEqual([[0, 'buyer'], [1, 'buyer']]);
        expect(vm.months.at(-1)).toMatchObject({ sold: 20900, bought: 78500, net: -57600 });
        expect(vm.table.map((r) => r.net)).toEqual([-57600, -55600, -54000]);
    });
});

describe('one-sided cabinets opened by a both-sided actor · BrightBid (review R1 #1)', () => {
    it('My purchases runs as buyer and marks My purchases as the current page', async () => {
        const vm = await loadSideCabinet(client(BRIGHTBID), { actor: BRIGHTBID, today, period, side: 'buyer' });
        expect(vm.status.state).toBe('ready');
        expect(vm.hero.value).toBe(228400);
        expect(vm.header.nav.map((n) => [n.label, n.current])).toEqual([['My numbers', false], ['My sales', false], ['My purchases', true]]);
    });

    it('My sales runs as seller and marks My sales as the current page', async () => {
        const vm = await loadSideCabinet(client(BRIGHTBID), { actor: BRIGHTBID, today, period, side: 'seller' });
        expect(vm.status.state).toBe('ready');
        expect(vm.hero.value).toBe(61200);
        expect(vm.header.nav.find((n) => n.current).label).toBe('My sales');
    });

    it('a state skeleton keeps the page current', async () => {
        const vm = await loadSideCabinet(client(BRIGHTBID, 'empty'), { actor: BRIGHTBID, today, period, side: 'buyer' });
        expect(vm.status.state).toBe('empty');
        expect(vm.header.nav.find((n) => n.current).label).toBe('My purchases');
    });
});
