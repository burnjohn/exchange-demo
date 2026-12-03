import moment from 'moment';
import { DAY, idFilter, monthSpan } from './common';

export const POTENTIALS = [
    { key: 'high', label: 'High' },
    { key: 'medium', label: 'Medium' },
    { key: 'low', label: 'Low' },
];

const TYPES = [
    { code: 'account_manager', label: 'by Account Manager', column: 'dspAccountManager', kind: 'account', header: 'Account Manager' },
    { code: 'sales_manager', label: 'by BizDev', column: 'dspSalesManager', kind: 'sales', header: 'Bizdev' },
];
export const arpcTypes = TYPES;
export const arpcType = (code) => TYPES.find((type) => type.code === code) ?? TYPES[0];


export const monthsBetween = (from, to) => {
    const months = [];
    const current = moment(from, 'YYYY-MM');
    while (current.isSameOrBefore(moment(to, 'YYYY-MM'), 'month')) {
        months.push({ key: current.format('YYYY-MM'), label: current.format('YYYY-MM / MMMM') });
        current.add(1, 'month');
    }
    return months;
};

const base = (type, dateFrom, dateTo, extraFilters = []) => ({
    dateFrom, dateTo,
    dimensions: ['dateMonth', 'potential', type.column, `${type.column}Id`],
    metrics: ['dspSpend', 'uniqueCompaniesCount'],
    filters: [{ name: 'potential', operator: '!=', value: 'null' }, { name: 'dspSpend', operator: '>', value: 0 }, ...extraFilters],
    dateGroup: null,
    orderField: 'dateMonth',
    perPage: 100000,
});

/** The "General ARPC" panel: this year up to last month, all managers. Null when there is no full month yet. */
export function generalRequest(typeCode, now = moment()) {
    const from = moment(now).startOf('year');
    const to = moment(now).subtract(1, 'month').endOf('month');
    if (to.isBefore(from)) return null;
    return base(arpcType(typeCode), from.format(DAY), to.format(DAY));
}

/** Average revenue per company, per month and priority: Σ spend / Σ companies. */
export function generalArpcRow(rows) {
    const sums = {};
    rows.filter((row) => row.potential && String(row.potential).trim() !== '').forEach((row) => {
        const key = `${row.dateMonth}_${row.potential}`;
        sums[key] ??= { spend: 0, companies: 0 };
        sums[key].spend += Number(row.dspSpend);
        sums[key].companies += Number(row.uniqueCompaniesCount);
    });
    const result = {};
    Object.entries(sums).forEach(([key, { spend, companies }]) => { result[key] = companies ? Number((spend / companies).toFixed(2)) : 0; });
    return result;
}

export function generalFields(months) {
    return [
        { key: 'empty_start', label: '' },
        ...months.flatMap((month) => POTENTIALS.map((potential) => ({ key: `${month.key}_${potential.key}`, label: potential.label, sortable: false }))),
        { key: 'empty_end', label: '' },
    ];
}

export default {
    name: 'arpc',
    path: '/finance/financialreport/arpc',
    routeName: 'finance-financialreport-arpc',
    tab: 'ARPC',
    title: 'Financial Report',
    requires: 'arpc',
    generalArpc: true,
    filteredTitle: 'Filtered ARPC',
    noExport: true,
    noToggles: true,

    defaults: () => ({ from: moment().subtract(3, 'month').format('YYYY-MM'), to: moment().subtract(1, 'month').format('YYYY-MM'), type: 'account_manager', manager: '' }),
    toggles: () => [],
    sort: { by: null, desc: false },

    normalize(state, previous) {
        if (previous && previous.type !== state.type) state.manager = '';
        return state;
    },

    controls: [
        { type: 'monthrange', label: 'Date', keyFrom: 'from', keyTo: 'to', cls: 'input-large', required: true },
        { type: 'select', key: 'type', label: 'Report Type', cls: 'input-medium', options: () => TYPES.map(({ code, label }) => ({ code, label })) },
        { type: 'manager', key: 'manager', label: (s) => arpcType(s.type).header, kind: (s) => arpcType(s.type).kind, side: () => 'both', cls: 'input-medium' },
    ],

    buildRequest(state) {
        const type = arpcType(state.type);
        const { dateFrom, dateTo } = monthSpan(state.from, state.to);
        return base(type, dateFrom, dateTo, idFilter(`${type.column}Id`, state.manager));
    },

    /** One row per manager, one column per month and priority; managers without data show 0. */
    present(state, ctx, toggles, rows, extras) {
        const type = arpcType(state.type);
        const months = monthsBetween(state.from, state.to);
        const fields = [{ key: 'manager', label: type.header, sortable: true }];
        months.forEach((month) => POTENTIALS.forEach((p) => fields.push({ key: `${month.key}_${p.key}`, label: p.label, sortable: true })));
        fields.push({ key: 'empty_end', label: '', class: 'empty-top last-column' });

        const zero = Object.fromEntries(fields.map((field) => [field.key, 0]));
        const managers = state.manager !== '' ? (extras.managers ?? []).filter((m) => String(m.id) === String(state.manager)) : (extras.managers ?? []);
        const byId = Object.fromEntries(managers.map((m) => [String(m.id), { ...zero, manager: m.name }]));

        rows.forEach((row) => {
            const id = String(Number(row[`${type.column}Id`]));
            if (byId[id]) byId[id][`${row.dateMonth}_${row.potential}`] = Number((row.dspSpend / Number(row.uniqueCompaniesCount)).toFixed(2));
        });

        const general = extras.general ?? null;
        return {
            fields,
            items: Object.values(byId),
            totals: {},
            topHeaders: [{ label: '', colspan: 1, cls: 'empty-top first-column' }, ...months.map((m) => ({ label: m.label, colspan: 3, cls: 'text-center month-column' })), { label: '', colspan: 1, cls: 'empty-top last-column' }],
            noFooter: true,
            // A value at or above the general ARPC of the same month and priority is marked green.
            cellClass: (value, key) => (general && typeof general[key] === 'number' && typeof value === 'number' && value >= general[key] ? 'text-success' : ''),
            charts: null,
        };
    },
};
