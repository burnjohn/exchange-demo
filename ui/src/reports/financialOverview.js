import { groupByOptions, idFilter, inFilter, lastFullMonthsRange, monthRangeFilters, profitFilter } from './common';
import { presentPivot, trendRows } from './pivot';
import { buildShareChartRows } from './shareChart';

const th = (cls, extra = {}) => ({ sortable: true, thClass: `text-left ${cls}`, tdClass: cls, ...extra });
const plain = { sortable: true, thClass: 'text-left' };
const profit = (extra = {}) => ({ sortable: true, thClass: 'text-left profit-td', tdClass: 'profit-td', ...extra });
const percent = { sortable: true, thClass: 'percent-td', tdClass: 'percent-td' };

/** Column definitions by key. `group` puts a summary column under the Total or Average header. */
const FIELDS = {
    dspCompanyName: { label: 'DSP', ...th('name-field') },
    sspCompanyName: { label: 'SSP', ...th('name-field') },
    region: { label: 'Region', ...th('region-field') },
    dspCompanyStatus: { label: 'Status', ...th('status-field') },
    sspCompanyStatus: { label: 'Status', ...th('status-field') },
    dspCompanyCountry: { label: 'Country', ...th('country-field') },
    sspCompanyCountry: { label: 'Country', ...th('country-field') },
    dspIntegrationDateYMD: { label: 'Integration Date', ...th('integration-field') },
    sspIntegrationDateYMD: { label: 'Integration Date', ...th('integration-field') },
    dspCompanyDateLost: { label: 'Date Lost', ...th('lost-field') },
    sspCompanyDateLost: { label: 'Date Lost', ...th('lost-field') },
    potentialDsp: { label: 'Priority', ...th('priority-field') },
    potentialSsp: { label: 'Priority', ...th('priority-field') },
    dspSalesManager: { label: 'Bizdev', ...th('bizdev-field') },
    sspSalesManager: { label: 'Bizdev', ...th('bizdev-field') },
    dspAccountManager: { label: 'Account Manager', ...th('account-field') },
    sspAccountManager: { label: 'Account Manager', ...th('account-field') },
    sspSpend: { label: 'SSP Spend', ...plain },
    dspSpend: { label: 'DSP Spend', ...plain },
    profit: { label: 'Gross Profit', ...profit() },
    profit_percent: { label: '%', ...percent },
    netProfit: { label: 'Net Profit', ...profit({ tooltip: 'Revshare’ % is deducted' }) },
    netProfit_percent: { label: '%', ...percent },
    sspSpendTotal: { label: 'SSP Spend', group: 'total', ...plain },
    dspSpendTotal: { label: 'DSP Spend', group: 'total', ...plain },
    profitTotal: { label: 'Gross Profit', group: 'total', ...profit({ sortDirection: 'desc' }) },
    netProfitTotal: { label: 'Net Profit', group: 'total', ...profit({ sortDirection: 'desc' }) },
    sspSpendAverage: { label: 'SSP Spend', group: 'average', ...plain },
    dspSpendAverage: { label: 'DSP Spend', group: 'average', ...plain },
    profitAverage: { label: 'Gross Profit', group: 'average', ...profit({ sortDirection: 'desc' }) },
    netProfitAverage: { label: 'Net Profit', group: 'average', ...profit({ sortDirection: 'desc' }) },
    marginAverage: { label: 'Margin %', group: 'average', ...profit({ sortDirection: 'desc' }) },
    shareAverage: { label: 'Share %', group: 'average', ...profit({ sortDirection: 'desc' }) },
};

/** Which dimension carries each toggle, per side. */
/** Companies are filtered by id; names are only labels. Anything that is not an id (an old link) is dropped. */
const companyIds = (values) => (values ?? []).map(Number).filter((id) => Number.isInteger(id) && id > 0);

const SIDE_COLUMNS = {
    dsp: { name: 'dspCompanyName', status: 'dspCompanyStatus', country: 'dspCompanyCountry', integration: 'dspIntegrationDateYMD', lost: 'dspCompanyDateLost', priority: 'potentialDsp', account: 'dspAccountManager', bizdev: 'dspSalesManager' },
    ssp: { name: 'sspCompanyName', status: 'sspCompanyStatus', country: 'sspCompanyCountry', integration: 'sspIntegrationDateYMD', lost: 'sspCompanyDateLost', priority: 'potentialSsp', account: 'sspAccountManager', bizdev: 'sspSalesManager' },
};

const METRICS = { exchange: ['sspSpend', 'dspSpend', 'profit', 'netProfit'], buyer: ['dspSpend'], seller: ['sspSpend'] };

const sideOf = (state, ctx) => (ctx.persona === 'buyer' ? 'dsp' : ctx.persona === 'seller' ? 'ssp' : state.type);
const isExchangeSide = (state, ctx) => ctx.persona === 'exchange' && state.type !== 'region';
const nameColumn = (state, ctx) => (sideOf(state, ctx) === 'region' ? 'region' : SIDE_COLUMNS[sideOf(state, ctx)].name);

/** Table toggles: `dimension` ones follow the side, the rest are metric columns. */
const TOGGLES = [
    { key: 'status', dimension: 'status', label: 'Status', visible: true },
    { key: 'country', dimension: 'country', label: 'Country', visible: false },
    { key: 'integration', dimension: 'integration', label: 'Integration Date', visible: false },
    { key: 'lost', dimension: 'lost', label: 'Date Lost', visible: false },
    { key: 'priority', dimension: 'priority', label: 'Priority', visible: true, exchangeOnly: true },
    { key: 'bizdev', dimension: 'bizdev', label: 'Bizdev', visible: true, exchangeOnly: true },
    { key: 'account', dimension: 'account', label: 'Account Manager', visible: true, exchangeOnly: true },
    { key: 'sspSpend', label: 'SSP Spend', visible: true },
    { key: 'dspSpend', label: 'DSP Spend', visible: true },
    { key: 'profit', label: 'Gross Profit', visible: false },
    { key: 'profit_percent', label: 'Gross Profit %', visible: false },
    { key: 'netProfit', label: 'Net Profit', visible: true, tooltip: 'Revshare’ % is deducted' },
    { key: 'netProfit_percent', label: 'Net Profit %', visible: true },
    { key: 'marginAverage', label: 'Margin %', visible: false },
    { key: 'shareAverage', label: 'Share %', visible: false },
];

const isOn = (toggles, key) => toggles.find((toggle) => toggle.key === key)?.visible === true;

function visibleToggles(ctx) {
    const metrics = new Set(METRICS[ctx.persona] ?? []);
    return TOGGLES.filter((toggle) => {
        if (toggle.exchangeOnly) return ctx.persona === 'exchange';
        if (['profit_percent', 'netProfit_percent', 'marginAverage', 'shareAverage'].includes(toggle.key)) return ctx.persona === 'exchange';
        if (toggle.dimension) return true;
        return metrics.has(toggle.key);
    });
}

function dimensionsOf(state, ctx, toggles) {
    const side = sideOf(state, ctx);
    if (side === 'region') return ['region'];
    const columns = SIDE_COLUMNS[side];
    return [columns.name, ...TOGGLES.filter((t) => t.dimension && t.dimension !== 'name' && isOn(toggles, t.key)).map((t) => columns[t.dimension])];
}

const metricKeys = (ctx) => METRICS[ctx.persona] ?? [];

export default {
    name: 'financial-overview',
    path: '/finance/financialreport',
    routeName: 'finance-financialreport',
    tab: 'Financial Report',
    title: 'Financial Report',
    exportFile: 'FinancialReport',
    generalArpc: true,

    defaults: () => ({
        ...lastFullMonthsRange(), type: 'dsp', groupBy: 'month',
        company: [], accountManager: '', salesManager: '',
        intFrom: '', intTo: '', lostFrom: '', lostTo: '',
        priority: [], status: [], country: [],
    }),

    toggles: (ctx) => visibleToggles(ctx).map((toggle) => ({ ...toggle })),
    togglesColumns: 5,
    sort: { by: 'profitTotal', desc: true },
    legend: 'New companies (first three months after the integration date) are highlighted. TTV: High: 8k$, Medium: 1200$ Low: 400$',

    /** After a change of side, the filters that belong to the other side are cleared. */
    normalize(state, previous) {
        if (previous && previous.type !== state.type) {
            Object.assign(state, { company: [], accountManager: '', salesManager: '' });
            if (state.type === 'region') {
                Object.assign(state, { intFrom: '', intTo: '', lostFrom: '', lostTo: '', status: [], country: [], priority: [] });
            }
        }
        return state;
    },

    controls: [
        { type: 'daterange', label: 'Date', keyFrom: 'dateFrom', keyTo: 'dateTo' },
        { type: 'select', key: 'type', label: 'Report type', cls: 'input-small', options: (ref, ctx) => (ctx.persona === 'exchange'
            ? [{ code: 'dsp', label: 'by DSP' }, { code: 'ssp', label: 'by SSP' }, { code: 'region', label: 'by Region' }]
            : [{ code: ctx.persona === 'buyer' ? 'dsp' : 'ssp', label: ctx.persona === 'buyer' ? 'by DSP' : 'by SSP' }]) },
        { type: 'select', key: 'groupBy', label: 'Group by', cls: 'input-small', options: () => groupByOptions().slice(0, 3) },
        { type: 'multi', key: 'company', label: 'Company', cls: 'input-medium', needs: (s) => [s.type === 'ssp' ? 'ssp-companies' : 'dsp-companies'],
            show: (s, ctx) => ctx.persona === 'exchange' && ['ssp', 'dsp'].includes(s.type),
            options: (ref, ctx, s) => ref.list(s.type === 'ssp' ? 'ssp-companies' : 'dsp-companies').map((c) => ({ code: String(c.id), label: c.name })) },
        { type: 'manager', key: 'accountManager', label: 'Account Manager', kind: 'account', show: (s, ctx) => isExchangeSide(s, ctx), side: (s) => s.type },
        { type: 'manager', key: 'salesManager', label: 'Bizdev', kind: 'sales', show: (s, ctx) => isExchangeSide(s, ctx), side: (s) => s.type },
        { type: 'monthrange', label: 'Integration Date', keyFrom: 'intFrom', keyTo: 'intTo', show: (s) => s.type !== 'region' },
        { type: 'monthrange', label: 'Date Lost', keyFrom: 'lostFrom', keyTo: 'lostTo', show: (s) => s.type !== 'region' },
        { type: 'multi', key: 'priority', label: 'Priority', cls: 'input-small', needs: () => ['company-potentials'],
            show: (s, ctx) => isExchangeSide(s, ctx),
            options: (ref) => ref.list('company-potentials').map((p) => ({ code: p, label: p.charAt(0).toUpperCase() + p.slice(1) })).reverse() },
        { type: 'multi', key: 'status', label: 'Status', cls: 'input-small', needs: () => ['company-statuses'], show: (s) => s.type !== 'region',
            options: (ref) => ref.list('company-statuses').map((status) => ({ code: status, label: String(status).charAt(0).toUpperCase() + String(status).slice(1).replace(/_/g, ' ') })) },
        { type: 'multi', key: 'country', label: 'Country', cls: 'input-medium', needs: () => ['countries', 'country-groups'], show: (s) => s.type !== 'region', groups: true,
            options: (ref) => [
                ...ref.list('country-groups').map((group) => ({ code: `group:${group.name}`, label: group.name, codes: group.countries })),
                ...ref.list('countries').map((c) => ({ code: c.code, label: `${c.name} (${c.code})` })),
            ] },
    ],

    buildRequest(state, ctx, toggles) {
        const side = sideOf(state, ctx);
        const columns = SIDE_COLUMNS[side] ?? {};
        const exchangeSide = isExchangeSide(state, ctx);
        const groupBy = groupByOptions().find((option) => option.code === state.groupBy) ?? groupByOptions()[2];
        const filters = [...profitFilter(ctx)];

        if (exchangeSide) {
            filters.push(...idFilter(`${side}AccountManagerId`, state.accountManager), ...idFilter(`${side}SalesManagerId`, state.salesManager),
                ...inFilter(columns.priority, state.priority));
        }
        if (side !== 'region') {
            filters.push(...monthRangeFilters(columns.integration, state.intFrom, state.intTo), ...monthRangeFilters(columns.lost, state.lostFrom, state.lostTo),
                ...inFilter(columns.status, state.status), ...inFilter(columns.country, state.country));
            if (ctx.persona === 'exchange') filters.push(...inFilter(`${side}CompanyId`, companyIds(state.company)));
        }

        return {
            dateFrom: state.dateFrom, dateTo: state.dateTo,
            dimensions: [groupBy.column, ...dimensionsOf(state, ctx, toggles)],
            metrics: metricKeys(ctx),
            filters,
            dateGroup: 'day',
            orderField: groupBy.column,
            orderDirection: 'asc',
        };
    },

    present(state, ctx, toggles, rows) {
        const dimensions = dimensionsOf(state, ctx, toggles);
        const metrics = ['sspSpend', 'dspSpend', 'profit', 'profit_percent', 'netProfit', 'netProfit_percent'].filter((key) => isOn(toggles, key));
        const summary = [];
        ['Total', 'Average'].forEach((suffix) => ['sspSpend', 'dspSpend', 'profit', 'netProfit'].forEach((key) => {
            if (isOn(toggles, key)) summary.push({ key: `${key}${suffix}` });
        }));
        ['marginAverage', 'shareAverage'].forEach((key) => { if (isOn(toggles, key)) summary.push({ key }); });
        // Total columns come first, then the Average ones, as in the old table.
        summary.sort((a, b) => Number(a.key.endsWith('Average') || /^(margin|share)/.test(a.key)) - Number(b.key.endsWith('Average') || /^(margin|share)/.test(b.key)));

        const table = presentPivot({ rows, nameColumn: nameColumn(state, ctx), dimensions, metrics, summary, fields: FIELDS, groupBy: state.groupBy, dateFrom: state.dateFrom, dateTo: state.dateTo });
        const name = nameColumn(state, ctx);
        const exchange = ctx.persona === 'exchange';
        const typeLabel = { dsp: 'by DSP', ssp: 'by SSP', region: 'by Region' }[state.type];
        return {
            ...table,
            rowClass: (item) => {
                const cutoff = new Date();
                cutoff.setMonth(cutoff.getMonth() - 3);
                return [item.dspIntegrationDateYMD, item.sspIntegrationDateYMD].some((date) => date && new Date(date) > cutoff) ? 'row-highlight-integration-date' : '';
            },
            sorting: { dates: ['dspIntegrationDateYMD', 'sspIntegrationDateYMD', 'dspCompanyDateLost', 'sspCompanyDateLost'], priority: ['potentialDsp', 'potentialSsp'] },
            charts: exchange ? {
                title: `Net Profit for ${typeLabel}`,
                trend: trendRows({ items: table.items, periods: table.periods, nameColumn: name, metric: 'netProfit', orderBy: 'netProfitTotal' }),
                share: buildShareChartRows(table.items, name, 'netProfitTotal', 'Net Profit'),
                trendOptions: { height: 800, series: { 19: { color: 'silver' } } },
                shareOptions: { height: 800, sliceVisibilityThreshold: 0.00001, slices: { 19: { color: 'silver' } } },
            } : null,
        };
    },
};
