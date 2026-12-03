// Redesign AC-41, AC-42 (S6): for the same URL the three reports send the same request body as before they moved
// onto the kit. The snapshots were taken on the old ReportPage code; the screen builds its request through the same
// path (URL query → queryToState → normalize → buildRequest with the config's default column toggles).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import financialOverview from '../src/reports/financialOverview';
import profitBy from '../src/reports/profitBy';
import arpc from '../src/reports/arpc';
import { queryToState } from '../src/reports/urlState';

const exchange = { persona: 'exchange', capabilities: ['financial-overview', 'profit-by', 'arpc', 'export'] };

/** What the screen sends for a URL query (the request of the first run of a shared link). */
function requestFor(config, query, ctx = exchange) {
    const state = queryToState(query, config.defaults());
    const params = config.normalize ? config.normalize(state, null) : state;
    return config.buildRequest(params, ctx, config.toggles(ctx));
}

const URLS = {
    'financial-overview': [
        {},
        { dateFrom: '2026-09-01', dateTo: '2026-11-30' },
        { dateFrom: '2026-09-01', dateTo: '2026-11-30', type: 'ssp', groupBy: 'week', company: ['17', '23'], accountManager: '2', salesManager: '6' },
        { dateFrom: '2026-01-01', dateTo: '2026-11-30', type: 'dsp', priority: ['high', 'low'], status: ['active'], country: ['USA', 'DEU'], intFrom: '2025-01', intTo: '2025-03', lostFrom: '2026-02', lostTo: '2026-04' },
        { dateFrom: '2026-10-01', dateTo: '2026-10-31', type: 'region', groupBy: 'day' },
        { company: 'Acme' },
    ],
    'profit-by': [
        {},
        { side: 'DSP', type: 'dspWorkingSalesManager', groupBy: 'month', dateFrom: '2026-06-01', dateTo: '2026-11-30', salesManager: '4' },
        { side: 'SSP', type: 'sspIntegration', groupBy: 'quarter', dateFrom: '2026-01-01', dateTo: '2026-11-30', integration: 'prebid' },
        { side: 'SSP', type: 'sspWorkingAccountManager', accountManager: '3' },
    ],
    arpc: [
        {},
        { from: '2026-03', to: '2026-08', type: 'sales_manager', manager: '5' },
        { from: '2026-01', to: '2026-01', type: 'account_manager' },
    ],
};

const CONFIGS = { 'financial-overview': financialOverview, 'profit-by': profitBy, arpc };

describe('report requests per URL (AC-41, AC-42)', () => {
    beforeAll(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-02T12:00:00Z'));
    });
    afterAll(() => vi.useRealTimers());

    Object.entries(URLS).forEach(([name, queries]) => {
        it.each(queries.map((query) => [JSON.stringify(query), query]))(`${name} %s`, (_, query) => {
            expect(requestFor(CONFIGS[name], query)).toMatchSnapshot();
        });
    });

    it('a cabinet persona gets its own side only (financial overview)', () => {
        const buyer = { persona: 'buyer', capabilities: ['financial-overview'] };
        expect(requestFor(financialOverview, { dateFrom: '2026-09-01', dateTo: '2026-11-30' }, buyer)).toMatchSnapshot();
    });
});
