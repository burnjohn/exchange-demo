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

describe('AC-13 / what-changed AC-9: the screens\' parameters round trip through the URL', () => {
    it('exchange: every parameter survives a state → query → state trip; defaults stay out of the URL', async () => {
        const { exchangeStateToQuery, parseExchangeQuery } = await import('../src/reports/exchange/urlState');
        const state = { mode: 'by-period', selected: 7, period: 'last-6-months', groupBy: 'week', metric: 'dspSpend', managerId: 2, showLossMaking: true };
        const query = exchangeStateToQuery(state);
        expect(query).toEqual({ view: 'by-period', period: 'last-6-months', groupBy: 'week', metric: 'dspSpend', manager: '2', lossMaking: 'true', company: '7' });
        expect(parseExchangeQuery(query)).toEqual({
            mode: 'by-period', selected: 7, query: { period: 'last-6-months', groupBy: 'week', metric: 'dspSpend', managerId: 2, showLossMaking: true },
        });
        expect(exchangeStateToQuery({ mode: 'totals', groupBy: 'month', metric: 'netProfit' })).toEqual({});
    });

    it('exchange: broken or unknown values are ignored, the screen opens on its defaults', async () => {
        const { parseExchangeQuery } = await import('../src/reports/exchange/urlState');
        expect(parseExchangeQuery({ view: 'nope', groupBy: 'year', metric: 'profit', manager: '99', company: 'x', lossMaking: 'yes' })).toEqual({ mode: 'totals', selected: null, query: {} });
    });

    it('cabinets carry no parameters of their own: the exchange keys never reach their URL', async () => {
        const { exchangeStateToQuery } = await import('../src/reports/exchange/urlState');
        expect(Object.keys(exchangeStateToQuery({ mode: 'totals' }))).toEqual([]);
    });

    it('What changed: the kind, period and manager are in the URL; the kind switch defaults to All', async () => {
        const { changesStateToQuery, parseChangesQuery, exchangeLink } = await import('../src/reports/exchange/urlState');
        expect(changesStateToQuery({ kind: 'dropped', period: 'last-6-months', managerId: 1 })).toEqual({ kind: 'dropped', period: 'last-6-months', manager: '1' });
        expect(changesStateToQuery({ kind: 'all' })).toEqual({});
        expect(parseChangesQuery({ kind: 'dropped', manager: '1' })).toEqual({ kind: 'dropped', query: { managerId: 1 } });
        expect(parseChangesQuery({ kind: 'bogus' })).toEqual({ kind: 'all', query: {} });
        expect(exchangeLink({ company: 12, period: 'sep-nov-2026' })).toBe('/finance/financialreport/by-company?period=sep-nov-2026&company=12');
    });
});
