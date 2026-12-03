import { describe, expect, it } from 'vitest';
import { hasParams, queryToState, stateToQuery } from '../src/reports/urlState';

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

describe('traffic AC-23: the parameters of Traffic and of the cabinets\' traffic round trip through the URL', () => {
    it('Traffic: period, company with its side, manager and measure survive a state → query → state trip; defaults stay out', async () => {
        const { parseTrafficQuery, trafficStateToQuery } = await import('../src/reports/exchange/urlState');
        const state = { period: 'last-6-months', company: '2:seller', managerId: 3, measure: 'impressions' };
        const query = trafficStateToQuery(state);
        expect(query).toEqual({ period: 'last-6-months', company: '2', side: 'seller', manager: '3', measure: 'impressions' });
        expect(parseTrafficQuery(query)).toEqual({ query: { period: 'last-6-months', company: '2:seller', managerId: 3, measure: 'impressions' } });
        expect(trafficStateToQuery({ period: undefined, company: '', managerId: null, measure: 'money' })).toEqual({});
        expect(parseTrafficQuery({})).toEqual({ query: {} });
    });

    it('Traffic: a company without its side, a side without a company, an unknown side, manager or measure are ignored', async () => {
        const { parseTrafficQuery } = await import('../src/reports/exchange/urlState');
        expect(parseTrafficQuery({ company: '2' })).toEqual({ query: {} });
        expect(parseTrafficQuery({ side: 'seller' })).toEqual({ query: {} });
        expect(parseTrafficQuery({ company: '2', side: 'exchange' })).toEqual({ query: {} });
        expect(parseTrafficQuery({ company: 'x', side: 'buyer', manager: '99', measure: 'profit' })).toEqual({ query: {} });
    });

    it('the company panel links to Traffic with the company, its side and the period of Totals', async () => {
        const { trafficLink } = await import('../src/reports/exchange/urlState');
        expect(trafficLink({ companyId: 12, side: 'buyer', period: 'sep-nov-2026' })).toBe('/finance/financialreport/traffic?period=sep-nov-2026&company=12&side=buyer');
        expect(trafficLink({ companyId: 12, side: 'seller' })).toBe('/finance/financialreport/traffic?company=12&side=seller');
    });

    it('cabinets: the side of a company on both sides (seller first) and the measure; no company, manager or exchange key', async () => {
        const { cabinetTrafficStateToQuery, parseCabinetTrafficQuery } = await import('../src/reports/cabinet/urlState');
        expect(parseCabinetTrafficQuery({})).toEqual({ side: 'seller', measure: 'money' });
        expect(cabinetTrafficStateToQuery({ side: 'seller', measure: 'money' })).toEqual({});
        const query = cabinetTrafficStateToQuery({ side: 'buyer', measure: 'impressions' });
        expect(query).toEqual({ side: 'buyer', measure: 'impressions' });
        expect(parseCabinetTrafficQuery(query)).toEqual({ side: 'buyer', measure: 'impressions' });
        expect(parseCabinetTrafficQuery({ side: 'exchange', measure: 'profit', company: '2', manager: '1' })).toEqual({ side: 'seller', measure: 'money' });
    });
});
