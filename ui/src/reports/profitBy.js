import { groupByOptions, idFilter, profitFilter } from './common';
import { presentPivot, trendRows } from './pivot';
import { buildShareChartRows } from './shareChart';
import moment from 'moment';

const left = (cls) => ({ sortable: true, thClass: `text-left ${cls}`, tdClass: cls });
const profit = { sortable: true, thClass: 'text-left profit-td', tdClass: 'profit-td' };

const FIELDS = {
    dspCompanyName: { label: 'DSP', ...left('name-field') },
    sspCompanyName: { label: 'SSP', ...left('name-field') },
    dspIntegration: { label: 'Integration Type', ...left('priority-field') },
    sspIntegration: { label: 'Integration Type', ...left('priority-field') },
    dspWorkingSalesManager: { label: 'Bizdev', ...left('bizdev-field') },
    sspWorkingSalesManager: { label: 'Bizdev', ...left('bizdev-field') },
    dspWorkingAccountManager: { label: 'Account Manager', ...left('account-field') },
    sspWorkingAccountManager: { label: 'Account Manager', ...left('account-field') },
    sspSpend: { label: 'SSP Spend', sortable: true, thClass: 'text-left' },
    dspSpend: { label: 'DSP Spend', sortable: true, thClass: 'text-left' },
    profit: { label: 'Gross Profit', ...profit },
    profit_percent: { label: '%', sortable: true, thClass: 'percent-td', tdClass: 'percent-td' },
    netProfit: { label: 'Net Profit', ...profit },
    netProfit_percent: { label: '%', sortable: true, thClass: 'percent-td', tdClass: 'percent-td' },
};

const TYPES = [
    { code: 'sspWorkingAccountManager', side: 'SSP', label: 'by Account Manager' },
    { code: 'sspWorkingSalesManager', side: 'SSP', label: 'by BizDev' },
    { code: 'sspIntegration', side: 'SSP', label: 'by Integration Type' },
    { code: 'dspWorkingAccountManager', side: 'DSP', label: 'by Account Manager' },
    { code: 'dspWorkingSalesManager', side: 'DSP', label: 'by BizDev' },
    { code: 'dspIntegration', side: 'DSP', label: 'by Integration Type' },
];

const TOGGLES = [
    { key: 'dspCompanyName', label: 'DSP', visible: false },
    { key: 'sspCompanyName', label: 'SSP', visible: false },
    { key: 'sspSpend', label: 'SSP Spend', visible: true },
    { key: 'dspSpend', label: 'DSP Spend', visible: true },
    { key: 'profit', label: 'Gross Profit', visible: false },
    { key: 'profit_percent', label: 'Gross Profit%', visible: false },
    { key: 'netProfit', label: 'Net Profit', visible: true, tooltip: 'Revshare’ % is deducted' },
    { key: 'netProfit_percent', label: 'Net Profit %', visible: true },
];

const on = (toggles, key) => toggles.find((toggle) => toggle.key === key)?.visible === true;
const typeOf = (state) => TYPES.find((type) => type.code === state.type) ?? TYPES[0];
const sideOf = (state) => (state.side === 'DSP' ? 'dsp' : 'ssp');

export default {
    name: 'profit-by',
    path: '/finance/financialreport/profit-by',
    routeName: 'finance-financialreport-profit-by',
    tab: 'Profit by',
    title: 'Financial Report',
    exportFile: 'Financial Profit by',
    requires: 'profit-by',
    autoCharts: true,

    defaults: () => ({
        side: 'SSP', type: 'sspWorkingAccountManager', groupBy: 'week',
        dateFrom: moment().startOf('month').format('YYYY-MM-DD'), dateTo: moment().endOf('month').format('YYYY-MM-DD'),
        accountManager: '', salesManager: '', integration: '',
    }),
    toggles: () => TOGGLES.map((toggle) => ({ ...toggle })),
    togglesColumns: 3,
    sort: { by: null, desc: false },
    tooltip: 'When an Account Manager or BizDev is deleted, their companies\' profit is reassigned to \'N/A\' for all reporting periods.',

    normalize(state, previous) {
        // Switching side keeps the kind of report (account manager, bizdev, integration) when the other side has it.
        if (previous && previous.side !== state.side) {
            const label = TYPES.find((type) => type.code === previous.type)?.label;
            state.type = (TYPES.find((type) => type.side === state.side && type.label === label) ?? TYPES.find((type) => type.side === state.side)).code;
        }
        if (previous && previous.type !== state.type) {
            Object.assign(state, { accountManager: '', salesManager: '', integration: '' });
        }
        return state;
    },

    controls: [
        { type: 'select', key: 'side', label: 'Side', cls: 'w-100', options: () => [{ code: 'SSP', label: 'SSP' }, { code: 'DSP', label: 'DSP' }] },
        { type: 'daterange', label: 'Date', keyFrom: 'dateFrom', keyTo: 'dateTo' },
        { type: 'select', key: 'type', label: 'Report type', cls: 'w-100 w-190', options: (ref, ctx, state) => TYPES.filter((type) => type.side === state.side),
            tooltip: (state) => (state.type.endsWith('Integration') ? 'Profit is calculated DSP Spend - SSP Spend. SSP Reports are for internal purposes' : '') },
        { type: 'select', key: 'groupBy', label: 'Group by', cls: 'w-100', options: () => groupByOptions(true) },
        { type: 'manager', key: 'accountManager', label: 'Account Manager', kind: 'account', show: (s) => s.type.endsWith('WorkingAccountManager'), side: (s) => sideOf(s).toLowerCase() },
        { type: 'manager', key: 'salesManager', label: 'Bizdev', kind: 'sales', show: (s) => s.type.endsWith('WorkingSalesManager'), side: (s) => sideOf(s).toLowerCase() },
        { type: 'select', key: 'integration', label: 'Integration Type', cls: 'w-100', placeholder: '(Select Integration Type)', allowEmpty: true,
            needs: (s) => [s.side === 'SSP' ? 'ssp-integration-types' : 'dsp-integration-types'],
            options: (ref, ctx, s) => ref.list(s.side === 'SSP' ? 'ssp-integration-types' : 'dsp-integration-types').map((i) => ({ code: String(i.code), label: String(i.name).trim() })) },
    ],

    buildRequest(state, ctx, toggles) {
        const side = sideOf(state);
        const type = typeOf(state);
        const groupBy = groupByOptions(true).find((option) => option.code === state.groupBy) ?? groupByOptions(true)[1];
        const dimensions = [groupBy.column, type.code];
        if (on(toggles, 'dspCompanyName')) dimensions.push('dspCompanyName');
        if (on(toggles, 'sspCompanyName')) dimensions.push('sspCompanyName');
        return {
            dateFrom: state.dateFrom, dateTo: state.dateTo,
            dimensions,
            metrics: ['sspSpend', 'dspSpend', 'profit', 'netProfit'],
            filters: [...profitFilter(ctx), ...idFilter(`${side}AccountManagerId`, state.accountManager), ...idFilter(`${side}SalesManagerId`, state.salesManager)],
            dateGroup: 'history',
            orderField: groupBy.column,
            orderDirection: 'asc',
        };
    },

    present(state, ctx, toggles, rows) {
        const nameColumn = typeOf(state).code;
        const dimensions = [nameColumn, ...['dspCompanyName', 'sspCompanyName'].filter((key) => on(toggles, key))];
        const metrics = ['sspSpend', 'dspSpend', 'profit', 'profit_percent', 'netProfit', 'netProfit_percent'].filter((key) => on(toggles, key));
        const table = presentPivot({ rows, nameColumn, dimensions, metrics, fields: FIELDS, groupBy: state.groupBy, dateFrom: state.dateFrom, dateTo: state.dateTo });
        const title = `Profit for ${state.side} ${typeOf(state).label}`;
        return {
            ...table,
            tableTitle: title,
            charts: {
                title,
                trend: trendRows({ items: table.items, periods: table.periods, nameColumn, metric: 'profit', orderBy: 'profitTotal' }),
                share: buildShareChartRows(table.items, nameColumn, 'profitTotal', 'Profit'),
                trendOptions: { height: 400 },
                shareOptions: { height: 400, sliceVisibilityThreshold: 0.00001 },
            },
        };
    },
};
