// @vitest-environment jsdom
import Vue, { defineComponent, h } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { provideActor } from '../access/actor.js';
import { REPORTS } from './contract.js';
import { createHttpTransport } from './httpTransport.js';
import { createReportClient, provideTransport, useReportClient } from './reportClient.js';

const REQUEST = { dateFrom: '2026-09-01', dateTo: '2026-11-30', dimensions: [], metrics: ['dspSpend'] };
const PAGE = { current_page: 1, data: [{ dspSpend: '231400.00' }], per_page: 300000, total: 1 };
const APEX = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };
const BRIGHTBID = { persona: 'both', company: { id: 2, name: 'BrightBid' } };

function stubTransport(result = PAGE) {
    return { run: vi.fn(async () => (typeof result === 'function' ? result() : result)) };
}

describe('report client (spec AC-8, AC-15)', () => {
    it('runs the report through the transport with the actor', async () => {
        const transport = stubTransport();
        const client = createReportClient(transport, () => APEX);
        await expect(client.run(REPORTS.BY_COMPANY, REQUEST)).resolves.toBe(PAGE);
        expect(transport.run).toHaveBeenCalledWith('by-company', REQUEST, APEX);
    });

    it('a both-sided company runs each report as buyer or seller, with its own company', async () => {
        const transport = stubTransport();
        const client = createReportClient(transport, () => BRIGHTBID);
        await client.run(REPORTS.BY_COMPANY, REQUEST, { as: 'seller' });
        expect(transport.run.mock.calls[0][2]).toEqual({ persona: 'seller', company: BRIGHTBID.company, cabinet: 'both' });
        await expect(client.run(REPORTS.BY_COMPANY, REQUEST)).rejects.toMatchObject({ status: 403, body: { message: expect.stringMatching(/as buyer or seller/) } });
    });

    it('a one-sided persona cannot run as the other side', async () => {
        const client = createReportClient(stubTransport(), () => APEX);
        await expect(client.run(REPORTS.BY_COMPANY, REQUEST, { as: 'seller' })).rejects.toThrow(/cannot run a report as seller/);
    });

    it('normalises transport failures to { status, body }', async () => {
        const failing = createReportClient(stubTransport(() => { throw { status: 422, body: { message: 'no' } }; }), () => APEX);
        await expect(failing.run('by-company', REQUEST)).rejects.toEqual({ status: 422, body: { message: 'no' } });
        const broken = createReportClient(stubTransport(() => { throw new Error('socket hang up'); }), () => APEX);
        await expect(broken.run('by-company', REQUEST)).rejects.toEqual({ status: 0, body: { message: 'socket hang up' } });
    });

    it('useReportClient takes the transport and the actor from the providers', async () => {
        const transport = stubTransport();
        let client;
        const Child = defineComponent({ setup() { client = useReportClient(); return () => h('i'); } });
        const Shell = defineComponent({ setup() { provideActor(APEX); provideTransport(transport); return () => h(Child); } });
        new Vue({ render: () => h(Shell) }).$mount().$destroy();
        await client.run('by-company', REQUEST);
        expect(transport.run.mock.calls[0][2]).toEqual(APEX);
    });
});

describe('HTTP transport', () => {
    it('posts to /reports/{name} with X-Persona and X-Company-Id', async () => {
        const http = { post: vi.fn(async () => ({ data: PAGE })) };
        const transport = createHttpTransport({ http });
        await expect(transport.run('by-company', REQUEST, APEX)).resolves.toBe(PAGE);
        expect(http.post).toHaveBeenCalledWith('/reports/by-company', REQUEST, { headers: { 'X-Persona': 'buyer', 'X-Company-Id': '1' } });
    });

    it('sends no company for the exchange', async () => {
        const http = { post: vi.fn(async () => ({ data: PAGE })) };
        await createHttpTransport({ http }).run('by-company', REQUEST, { persona: 'exchange', company: null });
        expect(http.post.mock.calls[0][2]).toEqual({ headers: { 'X-Persona': 'exchange' } });
    });

    it('exports the screen request as a file with the format, named by Content-Disposition', async () => {
        const blob = new Blob(['x']);
        const http = { post: vi.fn(async () => ({ data: blob, headers: { 'content-disposition': 'attachment; filename="By company.xlsx"' } })) };
        const transport = createHttpTransport({ http });
        await expect(transport.export('by-company', REQUEST, APEX, 'xlsx')).resolves.toEqual({ blob, fileName: 'By company.xlsx' });
        expect(http.post).toHaveBeenCalledWith('/reports/by-company/export', { ...REQUEST, format: 'xlsx' }, { headers: { 'X-Persona': 'buyer', 'X-Company-Id': '1' }, responseType: 'blob' });
    });

    it.each([[401, 'unauthenticated'], [403, 'forbidden'], [404, 'missing'], [422, 'invalid'], [500, 'server']])(
        'passes HTTP %i on as { status, body } for the report states (%s)', async (status) => {
            const http = { post: vi.fn(async () => { const e = new Error(String(status)); e.response = { status, data: { message: 'm' } }; throw e; }) };
            await expect(createHttpTransport({ http }).run('by-company', REQUEST, APEX)).rejects.toEqual({ status, body: { message: 'm' } });
            await expect(createHttpTransport({ http }).export('by-company', REQUEST, APEX, 'csv')).rejects.toEqual({ status, body: { message: 'm' } });
        });

    it('refuses a UI-only persona and maps HTTP errors to { status, body }', async () => {
        const http = { post: vi.fn(async () => { const e = new Error('422'); e.response = { status: 422, data: { message: 'bad', errors: {} } }; throw e; }) };
        const transport = createHttpTransport({ http });
        await expect(transport.run('by-company', REQUEST, BRIGHTBID)).rejects.toMatchObject({ status: 0 });
        await expect(transport.run('by-company', REQUEST, APEX)).rejects.toEqual({ status: 422, body: { message: 'bad', errors: {} } });
    });
});
