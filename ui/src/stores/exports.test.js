// Exports equal the screen (redesign AC-33): the export request is the request of the table on screen.
// @vitest-environment jsdom
import Vue, { defineComponent, h } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { fixedClock, provideActor } from '../access/actor.js';
import { provideTransport } from '../api/reportClient.js';
import { createMockTransport } from '../mocks/mockTransport.js';
import { createReportClient } from '../api/reportClient.js';
import { exportOf, useExport } from './exports.js';
import { loadBothCabinet, loadSideCabinet } from './cabinets.js';
import { exchangeFilters, loadExchangeByPeriod, loadExchangeTotals } from './exchange.js';

const today = '2026-12-02';
const EXCHANGE = { persona: 'exchange', company: null };
const APEX = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };
const BRIGHTBID = { persona: 'both', company: { id: 2, name: 'BrightBid' } };

/** Every request a loader sends, through a recording transport. */
function recorded(actor) {
    const seen = [];
    const mock = createMockTransport();
    const transport = { run: (name, request, a) => { seen.push(request); return mock.run(name, request, a); } };
    return { seen, client: createReportClient(transport, () => actor) };
}
const has = (seen, request) => seen.some((r) => JSON.stringify(r) === JSON.stringify(request));

describe('the export request is the request of the table on screen (AC-33)', () => {
    it('Totals: the company rows, with the loss-making and manager filters of the screen', async () => {
        for (const filters of [exchangeFilters(today), exchangeFilters(today, { showLossMaking: true, managerId: 1 })]) {
            const { seen, client } = recorded(EXCHANGE);
            await loadExchangeTotals(client, { today, filters }).catch(() => {});
            expect(has(seen, exportOf('exchange-totals', { today, filters }).request)).toBe(true);
        }
    });

    it('By period: the company rows of the metric, group and filters', async () => {
        const filters = exchangeFilters(today, { period: 'last-6-months', managerId: 1, showLossMaking: true });
        const { seen, client } = recorded(EXCHANGE);
        await loadExchangeByPeriod(client, { today, filters, metric: 'dspSpend' });
        expect(has(seen, exportOf('exchange-by-period', { today, filters, metric: 'dspSpend' }).request)).toBe(true);
    });

    it('cabinets: the month table of the side, run as that side; My numbers: the net months as buyer', async () => {
        const buyer = recorded(APEX);
        await loadSideCabinet(buyer.client, { actor: APEX, today, period: 'sep-nov-2026', side: 'buyer' });
        expect(has(buyer.seen, exportOf('buyer', { today }).request)).toBe(true);
        const both = recorded(BRIGHTBID);
        await loadBothCabinet(both.client, { actor: BRIGHTBID, today, period: 'sep-nov-2026' });
        const { request, options } = exportOf('both', { today });
        expect(has(both.seen, request)).toBe(true);
        expect(options).toEqual({ as: 'buyer' });
        expect(JSON.stringify(request)).not.toMatch(/profit|margin|share/i);
    });

    it('refuses a screen it does not know', () => {
        expect(() => exportOf('nope', { today })).toThrow(/Unknown screen/);
    });
});

describe('useExport', () => {
    function mountExport(transport, save) {
        let api;
        const Child = defineComponent({ setup() { api = useExport({ save }); return () => h('i'); } });
        const Shell = defineComponent({ setup() { provideActor(EXCHANGE, fixedClock(today)); provideTransport(transport); return () => h(Child); } });
        new Vue({ render: () => h(Shell) }).$mount();
        return api;
    }

    it('posts the request with the format and saves the file under the name the server gave', async () => {
        const blob = new Blob(['x']);
        const transport = { run: vi.fn(), export: vi.fn(async () => ({ blob, fileName: 'By company.xlsx' })) };
        const save = vi.fn();
        const api = mountExport(transport, save);
        await expect(api.download('exchange-totals', { filters: exchangeFilters(today) })).resolves.toBe(true);
        expect(transport.export.mock.calls[0][0]).toBe('by-company');
        expect(transport.export.mock.calls[0][1]).toEqual(exportOf('exchange-totals', { today, filters: exchangeFilters(today) }).request);
        expect(transport.export.mock.calls[0][3]).toBe('xlsx');
        expect(save).toHaveBeenCalledWith(blob, 'By company.xlsx');
    });

    it('a failed export saves nothing and says so', async () => {
        const transport = { run: vi.fn(), export: vi.fn(async () => { throw { status: 500, body: {} }; }) };
        const save = vi.fn();
        const api = mountExport(transport, save);
        await expect(api.download('exchange-totals', { filters: exchangeFilters(today) })).resolves.toBe(false);
        expect(api.failed.value).toBe(true);
        expect(save).not.toHaveBeenCalled();
    });
});
