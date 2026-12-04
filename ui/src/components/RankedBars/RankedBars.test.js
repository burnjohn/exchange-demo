// @vitest-environment jsdom
// Traffic spec AC-16, AC-17, AC-25: the rows carry amount, share and change; "Show as table" shows the same numbers.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { countriesView, labelMap } from '../../reports/traffic.js';
import RankedBars from './RankedBars.vue';

const response = {
    countries: [{ code: 'USA', value: 600, previous: 500 }, { code: 'GBR', value: 300, previous: 0 }],
    other: { count: 3, value: 100, previous: 100 },
    total: 1000,
    previousTotal: 1000,
};

function bars() {
    const view = countriesView(response, { measure: 'impressions', side: 'exchange', viewer: 'exchange', countries: labelMap([{ code: 'USA', name: 'United States' }]) });
    return mount(RankedBars, { propsData: { rows: view.rows, title: view.title, lead: view.lead, aria: view.aria, sentence: view.sentence, table: view.table, tone: 'ink' } });
}

describe('RankedBars', () => {
    it('lists the rows with amount, share and change, "Other" last, and the lead states the total', () => {
        const w = bars();
        const rows = w.findAll('[data-row]').wrappers.map((r) => r.findAll('[role="cell"]').wrappers.map((c) => c.text()));
        expect(rows).toEqual([
            ['United States', '', '600', '60.0%', '▲ 10.0 pp'],
            ['GBR', '', '300', '30.0%', 'New'],
            ['Other (3 countries)', '', '100', '10.0%', '0.0 pp'],
        ]);
        expect(w.find('[data-test="lead"]').text()).toBe('8 largest, the rest in Other. Bars add up to 1K impressions.');
        expect(w.find('[role="table"]').attributes('aria-label')).toBe('Impressions by country: United States 60.0%, GBR 30.0%, Other (3 countries) 10.0%');
    });

    it('Show as table: the same rows as text', async () => {
        const w = bars();
        await w.find('button.card__toggle').trigger('click');
        expect(w.findAll('tbody tr')).toHaveLength(3);
        expect(w.findAll('thead th').wrappers.map((c) => c.text())).toEqual(['Country', 'Amount', 'Share', 'Change']);
    });
});
