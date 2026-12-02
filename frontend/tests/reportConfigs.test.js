import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { reports, visibleReports } from '../src/reports';
import financialOverview from '../src/reports/financialOverview';
import profitBy from '../src/reports/profitBy';
import arpc, { generalArpcRow, generalRequest } from '../src/reports/arpc';
import byCompany from '../src/reports/byCompany';
import { presentPivot, trendRows } from '../src/reports/pivot';

const exchange = { persona: 'exchange', capabilities: [] };
const buyer = { persona: 'buyer', capabilities: [] };
const seller = { persona: 'seller', capabilities: [] };
const request = (config, ctx, change = {}) => {
    const params = { ...config.defaults(), ...change };
    return config.buildRequest(params, ctx, config.toggles(ctx));
};
const names = (filters) => filters.map((filter) => filter.name);

describe('AC17: every report is a config over the shared components', () => {
    it('has one config per report tab, each with the parts ReportPage needs', () => {
        expect(reports.map((report) => report.name)).toEqual(['financial-overview', 'profit-by', 'arpc', 'by-company']);
        reports.forEach((report) => {
            ['path', 'routeName', 'defaults', 'controls', 'buildRequest', 'present', 'toggles'].forEach((part) => expect(report[part], `${report.name}.${part}`).toBeDefined());
        });
    });

    it('adds profit > 0 only from the report configs, never from a component', () => {
        const dir = join(__dirname, '..', 'src', 'components');
        readdirSync(dir).filter((file) => file.endsWith('.vue')).forEach((file) => {
            expect(readFileSync(join(dir, file), 'utf8'), file).not.toMatch(/profit/i);
        });
    });
});

describe('financial-overview request (same as the old screen, on the new API)', () => {
    it('sends dimensions and metrics separately, with profit > 0 for the exchange', () => {
        const body = request(financialOverview, exchange, { dateFrom: '2026-09-01', dateTo: '2026-11-30' });
        expect(body.dimensions).toEqual(['dateMonth', 'dspCompanyName', 'dspCompanyStatus', 'potentialDsp', 'dspSalesManager', 'dspAccountManager']);
        expect(body.metrics).toEqual(['sspSpend', 'dspSpend', 'profit', 'netProfit']);
        expect(body.filters).toEqual([{ name: 'profit', operator: '>', value: 0 }]);
        expect(body.dateGroup).toBe('day');
        expect(body).not.toHaveProperty('columns');
    });

    it('turns the controls into allow-listed filters with bound values', () => {
        const body = request(financialOverview, exchange, {
            type: 'ssp', groupBy: 'week', company: ['17', '23'], accountManager: '2', salesManager: '6', priority: ['high'], status: ['active'], country: ['USA'],
            intFrom: '2025-01', intTo: '2025-03',
        });
        expect(body.dimensions[0]).toBe('dateWeek');
        expect(body.filters).toEqual([
            { name: 'profit', operator: '>', value: 0 },
            { name: 'sspAccountManagerId', operator: '=', value: 2 },
            { name: 'sspSalesManagerId', operator: '=', value: 6 },
            { name: 'potentialSsp', operator: 'IN', value: ['high'] },
            { name: 'sspIntegrationDateYMD', operator: '>=', value: '2025-01-01' },
            { name: 'sspIntegrationDateYMD', operator: '<=', value: '2025-03-31' },
            { name: 'sspCompanyStatus', operator: 'IN', value: ['active'] },
            { name: 'sspCompanyCountry', operator: 'IN', value: ['USA'] },
            { name: 'sspCompanyId', operator: 'IN', value: [17, 23] },
        ]);
    });

    it('by region has only the region dimension and no company filters', () => {
        const body = request(financialOverview, exchange, { type: 'region', status: ['active'] });
        expect(body.dimensions).toEqual(['dateMonth', 'region']);
        expect(names(body.filters)).toEqual(['profit']);
    });

    it.each([['buyer', buyer, 'dsp', 'dspSpend'], ['seller', seller, 'ssp', 'sspSpend']])('%s never asks for what the API refuses', (_n, ctx, side, metric) => {
        const body = request(financialOverview, ctx, { type: 'region', accountManager: '2', priority: ['high'], company: ['Other'] });
        expect(body.metrics).toEqual([metric]);
        expect(body.dimensions).toEqual(['dateMonth', `${side}CompanyName`, `${side}CompanyStatus`]);
        expect(body.filters).toEqual([]);
        expect(JSON.stringify(body)).not.toMatch(/profit|Manager|potential|region|margin|share|Other/i);
    });

    it('lists only the report tabs the capabilities allow', () => {
        expect(visibleReports(['financial-overview', 'export']).map((r) => r.name)).toEqual(['financial-overview']);
        expect(visibleReports(['financial-overview', 'profit-by', 'arpc', 'by-company']).map((r) => r.name)).toHaveLength(4);
        expect(buyer.persona).not.toBe(exchange.persona);
    });
});

describe('profit-by request', () => {
    it('reads profit history and asks for the working manager of the chosen side', () => {
        const body = request(profitBy, exchange, { side: 'DSP', type: 'dspWorkingSalesManager', salesManager: '6', groupBy: 'quarter' });
        expect(body.dateGroup).toBe('history');
        expect(body.dimensions).toEqual(['dateQuarter', 'dspWorkingSalesManager']);
        expect(body.filters).toEqual([{ name: 'profit', operator: '>', value: 0 }, { name: 'dspSalesManagerId', operator: '=', value: 6 }]);
    });

    it('keeps the kind of report when the side changes', () => {
        const state = profitBy.normalize({ ...profitBy.defaults(), side: 'DSP', type: 'sspWorkingSalesManager' }, { ...profitBy.defaults(), side: 'SSP', type: 'sspWorkingSalesManager' });
        expect(state.type).toBe('dspWorkingSalesManager');
    });
});

describe('arpc', () => {
    it('asks for priorities and managers with the two fixed filters and no profit filter', () => {
        const body = request(arpc, exchange, { from: '2026-09', to: '2026-10', manager: '2' });
        expect(body).toMatchObject({ dateFrom: '2026-09-01', dateTo: '2026-10-31', metrics: ['dspSpend', 'uniqueCompaniesCount', 'arpc'], perPage: 100000 });
        expect(body.dimensions).toEqual(['dateMonth', 'potential', 'dspAccountManager', 'dspAccountManagerId']);
        expect(body.filters).toEqual([
            { name: 'potential', operator: '!=', value: 'null' }, { name: 'dspSpend', operator: '>', value: 0 }, { name: 'dspAccountManagerId', operator: '=', value: 2 },
        ]);
    });

    it('has no general panel before the first full month of the year', () => {
        expect(generalRequest('account_manager', new Date('2026-01-15'))).toBeNull();
        expect(generalRequest('sales_manager', new Date('2026-03-15'))).toMatchObject({ dateFrom: '2026-01-01', dateTo: '2026-02-28' });
    });

    it('computes ARPC as the sum of spend over the sum of companies, per month and priority', () => {
        const rows = [
            { dateMonth: '2026-10', potential: 'high', dspSpend: 100, uniqueCompaniesCount: '1' },
            { dateMonth: '2026-10', potential: 'high', dspSpend: 50, uniqueCompaniesCount: '2' },
            { dateMonth: '2026-10', potential: ' ', dspSpend: 9, uniqueCompaniesCount: '1' },
        ];
        expect(generalArpcRow(rows)).toEqual({ '2026-10_high': 50 });
    });

    it('shows every manager, zero where there is no data, and marks values at or above the general ARPC', () => {
        const state = { ...arpc.defaults(), from: '2026-10', to: '2026-10' };
        const rows = [{ dateMonth: '2026-10', potential: 'high', dspSpend: 100, uniqueCompaniesCount: '2', arpc: 50, dspAccountManagerId: '2' }];
        const view = arpc.present(state, exchange, [], rows, { general: { '2026-10_high': 40 }, managers: [{ id: 2, name: 'Liam' }, { id: 3, name: 'Ava' }] });
        expect(view.items.map((item) => [item.manager, item['2026-10_high'], item['2026-10_low']])).toEqual([['Liam', 50, 0], ['Ava', 0, 0]]);
        expect(view.cellClass(50, '2026-10_high')).toBe('text-success');
        expect(view.cellClass(30, '2026-10_high')).toBe('');
        expect(view.topHeaders.filter((h) => h.colspan === 3)).toHaveLength(1);
    });
});

describe('by-company', () => {
    it('asks for one row per company with its three metrics', () => {
        expect(request(byCompany, exchange)).toMatchObject({ dimensions: ['companyId', 'companyName', 'sides'], metrics: ['sold', 'bought', 'netProfit'], filters: [] });
    });

    it('keeps a missing side empty, never 0', () => {
        const view = byCompany.present(byCompany.defaults(), exchange, [], [{ companyId: 1, companyName: 'A', sides: ['buyer'], sold: null, bought: 5, netProfit: 2 }]);
        expect(view.items[0]).toMatchObject({ sides: 'buyer', sold: null });
        expect(view.emptyValue).toBe('—');
    });
});

describe('pivot helpers', () => {
    const rows = [
        { name: 'B', '2026-10__netProfit': 1, '2026-11__netProfit': 2, netProfitTotal: 3 },
        { name: 'A', '2026-10__netProfit': 5, '2026-11__netProfit': 6, netProfitTotal: 11 },
        { name: 'Total', '2026-10__netProfit': 6, '2026-11__netProfit': 8, netProfitTotal: 14 },
    ];
    const fields = { name: { key: 'name', label: 'N' }, netProfit: { label: 'Net' }, netProfit_percent: { label: '%' }, netProfitTotal: { label: 'Net', group: 'total' } };

    it('splits the Total row, builds period columns and skips percent in the first period', () => {
        const view = presentPivot({ rows, nameColumn: 'name', dimensions: ['name'], metrics: ['netProfit', 'netProfit_percent'], summary: [{ key: 'netProfitTotal' }], fields, groupBy: 'month', dateFrom: '', dateTo: '' });
        expect(view.items).toHaveLength(2);
        expect(view.totals.name).toBe('Total');
        expect(view.fields.map((f) => f.key)).toEqual(['name', '2026-10__netProfit', '2026-11__netProfit', '2026-11__netProfit_percent', 'netProfitTotal']);
        expect(view.topHeaders.map((h) => h.colspan)).toEqual([1, 1, 2, 1]);
    });

    it('does not reorder the table rows when it builds the line chart', () => {
        const items = rows.slice(0, 2);
        const chart = trendRows({ items, periods: ['2026-10', '2026-11'], nameColumn: 'name', metric: 'netProfit', orderBy: 'netProfitTotal' });
        expect(chart[0]).toEqual(['date', 'A', 'B']);
        expect(items.map((row) => row.name)).toEqual(['B', 'A']);
    });
});

describe('financial-overview table', () => {
    const row = (name, extra = {}) => ({
        dspCompanyName: name, dspCompanyStatus: 'active', potentialDsp: 'high', dspSalesManager: 'E', dspAccountManager: 'N',
        '2026-10__sspSpend': 1, '2026-10__dspSpend': 2, '2026-10__netProfit': 1, '2026-11__sspSpend': 1, '2026-11__dspSpend': 3, '2026-11__netProfit': 2, '2026-11__netProfit_percent': 5,
        sspSpendTotal: 2, dspSpendTotal: 5, netProfitTotal: 3, sspSpendAverage: 1, dspSpendAverage: 2.5, netProfitAverage: 1.5, ...extra,
    });

    it('shows the default toggles with Total columns before Average ones and a header cell for each group', () => {
        const toggles = financialOverview.toggles(exchange);
        const view = financialOverview.present({ ...financialOverview.defaults(), groupBy: 'month' }, exchange, toggles, [row('A'), row('Total')]);
        expect(view.items).toHaveLength(1);
        expect(view.totals.dspCompanyName).toBe('Total');
        expect(view.fields.map((f) => f.key)).toEqual([
            'dspCompanyName', 'dspCompanyStatus', 'potentialDsp', 'dspSalesManager', 'dspAccountManager',
            '2026-10__sspSpend', '2026-10__dspSpend', '2026-10__netProfit',
            '2026-11__sspSpend', '2026-11__dspSpend', '2026-11__netProfit', '2026-11__netProfit_percent',
            'sspSpendTotal', 'dspSpendTotal', 'netProfitTotal', 'sspSpendAverage', 'dspSpendAverage', 'netProfitAverage',
        ]);
        expect(view.topHeaders.map((h) => [h.label.slice(0, 7), h.colspan])).toEqual([['', 5], ['2026-10', 3], ['2026-11', 4], ['Total', 3], ['Average', 3]]);
        expect(view.charts.trend[0]).toEqual(['date', 'A']);
    });

    it('offers a buyer no profit columns, priority or managers and no charts', () => {
        const toggles = financialOverview.toggles(buyer);
        expect(toggles.map((t) => t.key)).toEqual(['status', 'country', 'integration', 'lost', 'dspSpend']);
        const view = financialOverview.present({ ...financialOverview.defaults(), type: 'dsp' }, buyer, toggles, [{ dspCompanyName: 'A', dspCompanyStatus: 'active', '2026-11__dspSpend': 3, dspSpendTotal: 3, dspSpendAverage: 3 }]);
        expect(view.fields.map((f) => f.key)).toEqual(['dspCompanyName', 'dspCompanyStatus', '2026-11__dspSpend', 'dspSpendTotal', 'dspSpendAverage']);
        expect(view.charts).toBeNull();
    });
});
