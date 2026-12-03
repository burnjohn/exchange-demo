import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { hasParams, queryToState, stateToQuery } from '../src/reports/urlState';

vi.mock('@/api', () => ({ runReport: vi.fn(async () => ({ data: [{ dateMonth: '2026-11' }] })) }));

import { runReport } from '@/api';
import { useReportStore } from '../src/stores/report';
import { reports } from '../src/reports';

describe('AC17: URL and state round trip', () => {
    const defaults = { dateFrom: '2026-01-01', type: 'dsp', company: [], page: 1, flag: false };

    it('leaves defaults out of the URL', () => {
        expect(stateToQuery({ ...defaults }, defaults)).toEqual({});
    });

    it('restores every parameter, including arrays with commas, numbers and booleans', () => {
        const state = { dateFrom: '2026-03-01', type: 'ssp', company: ['Acme, Inc.', 'B&C'], page: 3, flag: true };
        const query = stateToQuery(state, defaults);
        expect(query).toEqual({ dateFrom: '2026-03-01', type: 'ssp', company: ['Acme, Inc.', 'B&C'], page: '3', flag: 'true' });
        expect(queryToState(query, defaults)).toEqual(state);
    });

    it('reads a single repeated key as a one-item array and ignores unknown or broken values', () => {
        expect(queryToState({ company: 'Solo', page: 'x', other: '1' }, defaults)).toEqual({ ...defaults, company: ['Solo'] });
    });

    it('treats a URL with any known parameter as a shared link', () => {
        expect(hasParams({}, defaults)).toBe(false);
        expect(hasParams({ type: 'dsp' }, defaults)).toBe(true);
        expect(hasParams({ unrelated: '1' }, defaults)).toBe(false);
    });
});

describe.each(reports.map((report) => [report.name, report]))('report %s: opening its URL restores its parameters', (_name, config) => {
    beforeEach(() => setActivePinia(createPinia()));

    it('round-trips a changed state through the URL', () => {
        const store = useReportStore();
        store.open(config, {});
        const first = Object.keys(config.defaults())[0];
        const changed = { ...store.params, [first]: '2026-02-02' };
        const query = stateToQuery(changed, config.defaults());
        expect(query[first]).toBe('2026-02-02');

        const reopened = useReportStore();
        expect(reopened.open(config, query)).toBe(true);
        expect(reopened.params[first]).toBe('2026-02-02');
        expect(reopened.query(config)).toEqual(query);
    });

    it('runs the request the config builds and keeps the rows', async () => {
        const store = useReportStore();
        store.open(config, {});
        await store.run(config, { persona: 'exchange', capabilities: [] }, config.toggles({ persona: 'exchange' }));
        const [name, request] = runReport.mock.calls.at(-1);
        expect(name).toBe(config.name);
        expect(request.dateFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(store.status).toBe('ok');
        expect(store.rows).toHaveLength(1);
    });
});
