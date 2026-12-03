import { DAY } from './common';
import moment from 'moment';

const FIELDS = [
    { key: 'companyName', label: 'Company', sortable: true, thClass: 'text-left name-field', tdClass: 'name-field' },
    { key: 'sides', label: 'Sides', sortable: false },
    { key: 'sold', label: 'Sold (seller payout)', sortable: true, thClass: 'text-left' },
    { key: 'bought', label: 'Bought (buyer spend)', sortable: true, thClass: 'text-left' },
    { key: 'netProfit', label: 'Net Profit', sortable: true, thClass: 'text-left profit-td', tdClass: 'profit-td' },
];

/** One row per company; the side a company does not have is empty, never 0. */
export default {
    name: 'by-company',
    path: '/finance/financialreport/by-company',
    routeName: 'finance-financialreport-by-company',
    tab: 'By company',
    title: 'Financial Report',
    requires: 'by-company',
    exportFile: 'By company',
    noToggles: true,

    defaults: () => ({ dateFrom: moment().startOf('year').format(DAY), dateTo: moment().format(DAY) }),
    toggles: () => [],
    sort: { by: 'netProfit', desc: true },

    controls: [{ type: 'daterange', label: 'Date', keyFrom: 'dateFrom', keyTo: 'dateTo' }],

    buildRequest(state) {
        return {
            dateFrom: state.dateFrom, dateTo: state.dateTo,
            dimensions: ['companyId', 'companyName', 'sides'],
            metrics: ['sold', 'bought', 'netProfit'],
            filters: [],
            dateGroup: null,
        };
    },

    present(state, ctx, toggles, rows) {
        return {
            fields: FIELDS,
            items: rows.map((row) => ({ ...row, sides: (row.sides ?? []).join(' + ') })),
            totals: {},
            topHeaders: [],
            noFooter: true,
            emptyValue: '—',
            charts: null,
        };
    },
};
