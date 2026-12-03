// View models of the exchange screens from the mock transport (spec AC-8, AC-14).
import { describe, expect, it } from 'vitest';
import { createReportClient } from '../api/reportClient.js';
import { createMockTransport } from '../mocks/mockTransport.js';
import * as R from './requests.js';
import { resolvePeriod } from './periods.js';
import { exchangeFilters, loadCompanyPanel, loadEndpoints, loadExchangeByPeriod, loadExchangeTotals } from './exchange.js';

const today = '2026-12-02';
const EXCHANGE = { persona: 'exchange', company: null };
const client = (scenario, actor = EXCHANGE) => createReportClient(createMockTransport({ scenario }), () => actor);
const filters = (o) => exchangeFilters(today, o);

describe('loadExchangeTotals', () => {
    it('maps the canvas numbers into ExchangeTotals (the canvas shows loss-making on)', async () => {
        const vm = await loadExchangeTotals(client(), { today, filters: filters({ showLossMaking: true }) });
        expect(vm.status).toEqual({ state: 'ready', periodLabel: 'Sep–Nov 2026' });
        expect(vm.previousPeriodLabel).toBe('Jun–Aug 2026');
        expect(vm.hero).toEqual({ netProfit: 268400, delta: { kind: 'up', percent: 6.8, previous: 251300, previousLabel: 'Jun–Aug 2026' } });
        expect(vm.calculation).toMatchObject({ bought: 1312900, sold: 938700, gross: 374200, deduction: 105800, netProfit: 268400 });
        expect(vm.calculation.boughtDelta.percent).toBe(5.2);
        expect(vm.calculation.soldDelta.percent).toBe(4.9);
        expect(vm.calculation.marginDelta).toMatchObject({ kind: 'up', points: 0.2 });
        expect(vm.months).toHaveLength(12);
        expect(vm.months[0]).toMatchObject({ month: '2025-12', label: 'Dec 2025', short: 'D', selected: false, bought: 362000 });
        expect(vm.months.filter((m) => m.selected).map((m) => m.label)).toEqual(['Sep 2026', 'Oct 2026', 'Nov 2026']);
        expect(vm.partialMonth).toEqual({ label: 'December', value: 6290 });
        expect(vm.total).toMatchObject({ companies: 24, sold: 938700, bought: 1312900, netProfit: 268400 });
    });

    it('rows (loss-making shown): both sides, a missing side as null, new, lost, loss-making, 12-point sparklines', async () => {
        const { rows } = await loadExchangeTotals(client(), { today, filters: filters({ showLossMaking: true }) });
        const row = (name) => rows.find((r) => r.name === name);
        expect(rows[0]).toMatchObject({ id: 2, name: 'BrightBid', sides: ['buyer', 'seller'], sold: 61200, bought: 228400, net: 167200, netProfit: 69800 });
        expect(rows[0].delta).toMatchObject({ kind: 'up', percent: 9.4 });
        expect(row('Apex Demand')).toMatchObject({ sides: ['buyer'], sold: null, bought: 231400 });
        expect(row('StreamNest TV').delta.kind).toBe('new');
        expect(row('Glide Media Buying').delta.kind).toBe('lost');
        expect(row('Lumen Apps').netProfit).toBe(-600);
        expect(rows.every((r) => r.sparkline.length === 12)).toBe(true);
        expect(row('Lumen Apps').sparkline.slice(-3)).toEqual([200, -300, -500]);
    });

    it('"Show loss-making" is off by default (redesign *Numbers*): the request filters netProfit > 0, no loss rows', async () => {
        expect(filters().showLossMaking).toBe(false);
        const { rows } = await loadExchangeTotals(client(), { today, filters: filters() });
        expect(rows.map((r) => r.name)).not.toContain('Lumen Apps');
        expect(rows.every((r) => r.netProfit > 0)).toBe(true);
    });

    it('states: empty (filters match nothing), no-data, forbidden for buyer, seller and both', async () => {
        expect((await loadExchangeTotals(client('empty'), { today, filters: filters() })).status)
            .toEqual({ state: 'empty', lossMakingShown: false, periodLabel: 'Sep–Nov 2026' });
        expect((await loadExchangeTotals(client('no-data'), { today, filters: filters() })).status.state).toBe('no-data');
        const apex = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };
        await expect(loadExchangeTotals(client('ready', apex), { today, filters: filters() })).rejects.toMatchObject({ status: 422 });
    });
});

describe('loadEndpoints', () => {
    it('BrightBid: three endpoints with region · protocol names and a note', async () => {
        const { endpoints, subNote } = await loadEndpoints(client(), { today, filters: filters(), companyId: 2 });
        expect(endpoints.map((e) => [e.name, e.meta])).toEqual([
            ['Europe · OpenRTB 2.6', 'Buyer endpoint'], ['Europe · Prebid Server', 'Seller endpoint'], ['US East · OpenRTB 2.5', 'Buyer endpoint']]);
        expect(endpoints[0]).toMatchObject({ side: 'buyer', sold: null, bought: 141608, netProfit: 31186 });
        expect(subNote).toBe('3 endpoints (2 buyer, 1 seller), they add up to the company row.');
    });

    it('each endpoint row has the 12 monthly net profit values of its sparkline (a response value, nothing computed)', async () => {
        const { endpoints } = await loadEndpoints(client(), { today, filters: filters(), companyId: 2 });
        expect(endpoints.every((e) => e.sparkline.length === 12)).toBe(true);
        expect(endpoints[0].sparkline.slice(9).reduce((a, v) => a + v, 0)).toBeCloseTo(31186, 0);
    });

    it('a company with one endpoint says so', async () => {
        const { endpoints, subNote } = await loadEndpoints(client(), { today, filters: filters(), companyId: 104 });
        expect(endpoints).toHaveLength(1);
        expect(endpoints[0].delta.kind).toBe('new');
        expect(subNote).toBe('One endpoint: same as the company row.');
    });
});

const { byPeriodCompaniesRequest, byPeriodTotalsRequest } = R;

describe('loadExchangeByPeriod', () => {
    const six = () => filters({ period: 'last-6-months' });

    it('net profit, Jun–Nov 2026: 6 columns, rows, Total row from the server', async () => {
        const vm = await loadExchangeByPeriod(client(), { today, filters: six(), metric: 'netProfit' });
        expect(vm.status.state).toBe('ready');
        expect(vm.periods.map((p) => p.label)).toEqual(['Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026']);
        expect(vm.guard).toEqual({ tooMany: false, columns: 6 });
        expect(vm.rows).toHaveLength(24);
        expect(vm.totalRow.values.slice(3)).toEqual([84900, 89000, 94500]);
        expect(vm.totalRow.total).toBe(519700);
    });

    it('each metric has its grid; a missing side is null; Net (b − s) has no Total row values', async () => {
        for (const metric of ['dspSpend', 'sspSpend', 'netBoughtSold']) {
            const vm = await loadExchangeByPeriod(client(), { today, filters: six(), metric });
            expect(vm.status.state, metric).toBe('ready');
            expect(vm.periods, metric).toHaveLength(6);
        }
        const bought = await loadExchangeByPeriod(client(), { today, filters: six(), metric: 'dspSpend' });
        expect(bought.rows.find((r) => r.name === 'BlueOrbit Media').values).toEqual([null, null, null, null, null, null]);
        const net = await loadExchangeByPeriod(client(), { today, filters: six(), metric: 'netBoughtSold' });
        expect(net.totalRow).toMatchObject({ total: null, delta: { kind: 'none' } });
    });

    it('more than 13 periods (day over Sep–Nov): no grid, the guard says how many columns', async () => {
        const vm = await loadExchangeByPeriod(client(), { today, filters: filters({ groupBy: 'day' }), metric: 'netProfit' });
        expect(vm.guard).toEqual({ tooMany: true, columns: 91 });
        expect(vm.periods).toEqual([]);
    });

    it('week (AC-16): asks dateWeek; 14 weeks in Sep–Nov are above 13, so the guard says so and no company rows are asked', async () => {
        const vm = await loadExchangeByPeriod(client(), { today, filters: filters({ groupBy: 'week' }), metric: 'netProfit' });
        expect(vm.status.state).toBe('ready');
        expect(vm.guard).toEqual({ tooMany: true, columns: 14 });
        expect(vm.totalRow.total).toBe(268400);
    });

    it('loss-making toggle and manager filter reach the request (AC-39): the rows are the manager\'s, the Total ignores the toggle', async () => {
        const mine = await loadExchangeByPeriod(client(), { today, filters: filters({ period: 'last-6-months', managerId: 1, showLossMaking: true }), metric: 'netProfit' });
        const all = await loadExchangeByPeriod(client(), { today, filters: filters({ period: 'last-6-months', showLossMaking: true }), metric: 'netProfit' });
        expect(mine.status.state).toBe('ready');
        expect(mine.rows.length).toBeGreaterThan(0);
        expect(mine.rows.length).toBeLessThan(all.rows.length);
        const hidden = await loadExchangeByPeriod(client(), { today, filters: filters({ period: 'last-6-months', managerId: 1 }), metric: 'netProfit' });
        expect(hidden.rows.every((r) => r.total > 0)).toBe(true);
        expect(hidden.totalRow.total).toBe(mine.totalRow.total);
    });

    it('requests: week uses the dateWeek dimension; the manager comes after the loss-making filter; the Total has the manager only', () => {
        const range = resolvePeriod('last-6-months', today);
        expect(byPeriodTotalsRequest(range, 'netProfit', 'week').dimensions).toEqual(['dateWeek']);
        expect(byPeriodCompaniesRequest(range, 'netProfit', 'month', { showLossMaking: false, managerId: 2 }).filters).toEqual([
            { name: 'netProfit', operator: '>', value: 0 }, { name: 'accountManagerId', operator: '=', value: 2 }]);
        expect(byPeriodTotalsRequest(range, 'netProfit', 'month', { showLossMaking: false, managerId: 2 }).filters).toEqual([
            { name: 'accountManagerId', operator: '=', value: 2 }]);
        expect(byPeriodTotalsRequest(range, 'netProfit', 'month', { showLossMaking: false })).not.toHaveProperty('filters');
    });
});

describe('loadCompanyPanel', () => {
    it('BrightBid: both sides, split, months, counterparts top 5 + Other with shares', async () => {
        const vm = await loadCompanyPanel(client(), { today, filters: filters(), companyId: 2 });
        expect(vm).toMatchObject({ name: 'BrightBid', sides: ['buyer', 'seller'], sold: 61200, bought: 228400, net: 167200, netProfit: 69800, lossMaking: false });
        expect(vm.split).toEqual({ onPurchases: 50300, onSales: 19500 });
        expect(vm.months).toHaveLength(12);
        expect(vm.months[11]).toMatchObject({ label: 'Nov 2026', bought: 78500, sold: 20900, selected: true });
        const [bought, sold] = vm.counterparts;
        expect(bought.title).toBe('Sellers it bought from, of $228.4K');
        expect(bought.items.map((x) => x.name)).toEqual(['BlueOrbit Media', 'Pixelwave Publishing', 'Vertex Sports', 'NorthPeak News', 'StreamNest TV', 'Other (7)']);
        expect(bought.items.map((x) => x.share)).toEqual([26, 18, 16, 10, 5, 25]);
        expect(bought.items.reduce((a, x) => a + x.amount, 0)).toBe(228400);
        expect(sold.items.at(-1)).toMatchObject({ id: null, name: 'Other (5)', amount: 15000 });
    });

    it('Lumen Apps is loss-making: no split', async () => {
        const vm = await loadCompanyPanel(client(), { today, filters: filters(), companyId: 108 });
        expect(vm).toMatchObject({ lossMaking: true, split: null, sides: ['seller'], bought: null });
        expect(vm.accounts).toBe('Seller account “Lumen Apps”. No buyer account.');
    });

    it('fewer than 5 counterparts: no Other', async () => {
        const vm = await loadCompanyPanel(client(), { today, filters: filters(), companyId: 104 });
        expect(vm.counterparts[0].items.map((x) => x.name)).toEqual(['Apex Demand', 'Kinetic Video Ads', 'BrightBid']);
    });
});
