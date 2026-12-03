import DataTable from './DataTable.vue';

export default {
    title: 'Kit/Reports/DataTable',
    component: DataTable,
};

const months = ['2026-09', '2026-10', '2026-11'];
const names = ['Apex Demand', 'BrightBid', 'Lumen Apps', 'Northwind Ads', 'StreamNest TV'];
const fields = [
    { key: 'dspCompanyName', label: 'DSP', tdClass: 'name-field' },
    { key: 'dspAccountManager', label: 'Account Manager', tdClass: 'account-field' },
    ...months.flatMap((m, i) => [
        { key: `${m}__dspSpend`, label: 'DSP Spend' },
        { key: `${m}__netProfit`, label: 'Net Profit' },
        ...(i ? [{ key: `${m}__netProfit_percent`, label: '%' }] : []),
    ]),
    { key: 'dspSpendTotal', label: 'DSP Spend' },
    { key: 'netProfitTotal', label: 'Net Profit', sortDirection: 'desc' },
];
const items = names.map((name, n) => {
    const row = { dspCompanyName: name, dspAccountManager: n % 2 ? 'Ann Lee' : 'Bob Stone', dspSpendTotal: 0, netProfitTotal: 0 };
    months.forEach((m, i) => {
        row[`${m}__dspSpend`] = 12000 + n * 3100 + i * 900;
        row[`${m}__netProfit`] = 1400 - n * 420 + i * 130;
        if (i) row[`${m}__netProfit_percent`] = ((n % 3) - 1) * 4.2;
        row.dspSpendTotal += row[`${m}__dspSpend`];
        row.netProfitTotal += row[`${m}__netProfit`];
    });
    return row;
});
const totals = Object.fromEntries(fields.slice(2).map((f) => [f.key, items.reduce((s, r) => s + (r[f.key] || 0), 0)]));

export const Pivot = {
    name: 'Pivot with Total row and sticky first column · AC-40',
    render: () => ({
        components: { DataTable },
        data: () => ({
            fields,
            items,
            totals,
            topHeaders: [{ label: '', colspan: 2 }, { label: 'September', colspan: 2 }, { label: 'October', colspan: 3 }, { label: 'November', colspan: 3 }, { label: 'Total', colspan: 2 }],
        }),
        template: '<DataTable :fields="fields" :items="items" :totals="totals" :top-headers="topHeaders" sort-by="netProfitTotal" :sort-desc="true" />',
    }),
};
