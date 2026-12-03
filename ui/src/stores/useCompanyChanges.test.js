// What changed from the mock transport (what-changed spec AC-8–AC-12): counts, cards, sentences, states.
import { describe, expect, it } from 'vitest';
import { createReportClient } from '../api/reportClient.js';
import { createMockTransport } from '../mocks/mockTransport.js';
import { cardOf, changesFilters, changesRequest, loadCompanyChanges, sentenceOf } from './changes.js';
import { resolvePeriod } from './periods.js';

const today = '2026-12-02';
const EXCHANGE = { persona: 'exchange', company: null };
const client = (scenario, actor = EXCHANGE) => createReportClient(createMockTransport({ scenario }), () => actor);
const filters = (o) => changesFilters(today, o);
const load = (o, scenario) => loadCompanyChanges(client(scenario), { today, filters: filters(o) });

describe('loadCompanyChanges', () => {
    it('lists every kind in the order of the server, with a count per kind and All', async () => {
        const vm = await load();
        expect(vm.status).toEqual({ state: 'ready', periodLabel: 'Sep–Nov 2026' });
        expect(vm.previousLabel).toBe('Jun–Aug 2026');
        expect(vm.kinds.map((k) => k.value)).toEqual(['all', 'loss', 'stopped', 'dropped', 'new', 'grew']);
        const counts = Object.fromEntries(vm.kinds.map((k) => [k.value, k.count]));
        expect(counts.all).toBe(vm.cards.length);
        expect(counts.all).toBe(counts.loss + counts.stopped + counts.dropped + counts.new + counts.grew);
        const order = ['loss', 'stopped', 'dropped', 'new', 'grew'];
        const kinds = vm.cards.map((c) => c.kind);
        expect(kinds).toEqual([...kinds].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
        expect(vm.hasPrevious).toBe(true);
    });

    it('AC-9: a kind limits the list, not the counts; the request carries it', async () => {
        const all = await load();
        const dropped = await load({ kind: 'dropped' });
        expect(dropped.cards.length).toBeGreaterThan(0);
        expect(dropped.cards.every((c) => c.kind === 'dropped')).toBe(true);
        expect(dropped.kinds).toEqual(all.kinds);
        expect(changesRequest(resolvePeriod('sep-nov-2026', today), { kind: 'dropped', managerId: 2 })).toEqual({
            period: { from: '2026-09-01', to: '2026-11-30' }, compare: 'previous', manager: 2, kind: 'dropped' });
        expect(changesRequest(resolvePeriod('sep-nov-2026', today), {})).toEqual({ period: { from: '2026-09-01', to: '2026-11-30' }, compare: 'previous' });
    });

    it('AC-10: the account manager limits the list and the counts', async () => {
        const all = await load();
        const mine = await load({ managerId: 1 });
        expect(mine.cards.length).toBeGreaterThan(0);
        expect(mine.cards.length).toBeLessThan(all.cards.length);
        expect(mine.kinds[0].count).toBe(mine.cards.length);
    });

    it('AC-12: nothing moved → no cards, every count 0, the status stays ready for the screen to say so', async () => {
        const vm = await load({ managerId: 4 });
        expect(vm.cards).toEqual([]);
        expect(vm.nothingMoved).toBe(true);
        expect(vm.kinds.every((k) => k.count === 0)).toBe(true);
    });

    it('AC-11: the previous period has no data → hasPrevious is false', async () => {
        const vm = await load({}, 'no-data');
        expect(vm.hasPrevious).toBe(false);
        expect(vm.cards).toEqual([]);
    });

    it('a buyer or seller is refused (403): the forbidden state with a link to the cabinet', async () => {
        const buyer = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };
        await expect(loadCompanyChanges(client('ready', buyer), { today, filters: filters() })).rejects.toMatchObject({ status: 403 });
    });
});

describe('the sentence of a card is built from the item\'s fields', () => {
    const base = { companyId: 1, name: 'X', sides: ['seller'], netProfit: 0, netProfitPrevious: 0, bought: null, boughtPrevious: null, sold: null, soldPrevious: null };
    const prev = 'Jun–Aug 2026';

    it('loss: net profit now and before, the volume with its change', () => {
        const text = sentenceOf({ ...base, kind: 'loss', netProfit: -600, netProfitPrevious: 1800, sold: 90000, soldPrevious: 100000 }, prev);
        expect(text).toBe('Net profit is −$600; it was $1.8K in Jun–Aug 2026. Sold us $90.0K, ▼ 10%.');
    });

    it('stopped: the date of the last deal and what it sold before', () => {
        expect(sentenceOf({ ...base, kind: 'stopped', lastDealOn: '2026-08-14', soldPrevious: 36100 }, prev)).toBe('No deals since 14 Aug 2026. Sold us $36.1K in Jun–Aug 2026.');
    });

    it('new: the month of the first deal', () => {
        expect(sentenceOf({ ...base, kind: 'new', firstDealOn: '2026-10-05', sold: 48000, netProfit: 11900 }, prev)).toBe('First deals in Oct 2026. Sold us $48.0K so far.');
    });

    it('dropped and grew: both sides with their change, and net profit from → to', () => {
        const text = sentenceOf({ ...base, kind: 'grew', sides: ['buyer', 'seller'], netProfit: 69800, netProfitPrevious: 63800, bought: 228400, boughtPrevious: 211700, sold: 61200, soldPrevious: 58800 }, prev);
        expect(text).toBe('Bought $228.4K, ▲ 7.9% and sold us $61.2K, ▲ 4.1%. Net profit went from $63.8K to $69.8K.');
    });

    it('cards: bars on one scale, the delta line, "—" for a new company and "No deals" for a stopped one', () => {
        const loss = cardOf({ ...base, kind: 'loss', netProfit: -600, netProfitPrevious: 1800 }, prev);
        expect(loss).toMatchObject({ previousWidth: 100, currentWidth: 33.3, loss: true, currentValue: '−$600', bad: true, deltaText: '−$2.4K (▼ 133.3%) vs Jun–Aug 2026' });
        expect(cardOf({ ...base, kind: 'new', netProfit: 11900 }, prev)).toMatchObject({ previousValue: '—', deltaText: 'New: nothing to compare with', bad: false });
        expect(cardOf({ ...base, kind: 'stopped', netProfitPrevious: 8400 }, prev)).toMatchObject({ currentValue: 'No deals', deltaText: '−$8.4K vs Jun–Aug 2026' });
    });
});
