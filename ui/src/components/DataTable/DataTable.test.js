// @vitest-environment jsdom
// Kit DataTable (redesign S6, AC-40): group header row, sticky first column, Total row, sorting, signed percents.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import DataTable from './DataTable.vue';

const fields = [
    { key: 'name', label: 'DSP', sortable: true, tdClass: 'name-field' },
    { key: '2026-10__dspSpend', label: 'DSP Spend', sortable: true },
    { key: '2026-11__netProfit_percent', label: '%', sortable: true },
    { key: 'profitTotal', label: 'Gross Profit', sortable: true, sortDirection: 'desc' },
];
const items = [
    { name: 'Beta', '2026-10__dspSpend': 1200.456, '2026-11__netProfit_percent': -4.5, profitTotal: 10 },
    { name: 'Alpha', '2026-10__dspSpend': 300, '2026-11__netProfit_percent': 2, profitTotal: 50 },
];
const topHeaders = [{ label: '', colspan: 1 }, { label: '2026-10 / October', colspan: 1 }, { label: '2026-11 / November', colspan: 1 }, { label: 'Total', colspan: 1 }];

const rowNames = (wrapper) => wrapper.findAll('tbody tr th').wrappers.map((w) => w.text());

describe('DataTable', () => {
    it('draws the group row, formats numbers and adds the Total row', () => {
        const wrapper = mount(DataTable, { propsData: { fields, items, topHeaders, totals: { name: 'Total', '2026-10__dspSpend': 1500.456, profitTotal: 60 } } });
        expect(wrapper.findAll('.dt__group').wrappers.map((w) => w.text())).toEqual(['', '2026-10 / October', '2026-11 / November', 'Total']);
        expect(wrapper.text()).toContain('1,200.46');
        expect(wrapper.find('tfoot').text()).toContain('Total');
        expect(wrapper.find('tfoot').text()).toContain('1,500.46');
    });

    it('keeps the first column sticky and the numbers right-aligned', () => {
        const wrapper = mount(DataTable, { propsData: { fields, items } });
        expect(wrapper.find('tbody th').classes()).toContain('dt__sticky');
        expect(wrapper.find('tbody td').classes()).toContain('dt__num');
    });

    it('sorts on a header click; a desc-first column starts descending; the items keep their order', async () => {
        const wrapper = mount(DataTable, { propsData: { fields, items } });
        expect(rowNames(wrapper)).toEqual(['Beta', 'Alpha']);
        await wrapper.findAll('thead button').at(0).trigger('click');
        expect(rowNames(wrapper)).toEqual(['Alpha', 'Beta']);
        await wrapper.findAll('thead button').at(3).trigger('click');
        expect(rowNames(wrapper)).toEqual(['Alpha', 'Beta']);
        expect(wrapper.findAll('thead th').at(3).attributes('aria-sort')).toBe('descending');
        expect(items.map((i) => i.name)).toEqual(['Beta', 'Alpha']);
    });

    it('colours percents by sign and marks good cells and highlighted rows', () => {
        const wrapper = mount(DataTable, {
            propsData: { fields, items, rowClass: (item) => (item.name === 'Alpha' ? 'row-highlight-integration-date' : ''), cellClass: (value, key) => (key === 'profitTotal' && value >= 50 ? 'text-success' : '') },
        });
        const cells = wrapper.findAll('tbody tr').at(0).findAll('td');
        expect(cells.at(1).classes()).toContain('dt__neg');
        const alpha = wrapper.findAll('tbody tr').at(1);
        expect(alpha.classes()).toContain('dt__tr--hl');
        expect(alpha.findAll('td').at(1).classes()).toContain('dt__pos');
        expect(alpha.findAll('td').at(2).classes()).toContain('dt__good');
    });
});
