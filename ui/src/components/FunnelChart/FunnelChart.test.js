// @vitest-environment jsdom
// Traffic spec AC-8, AC-9, AC-10, AC-25: the funnel is a table of rows with its words; "Show as table" swaps it for the same numbers.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { funnelAria, funnelRows, funnelSentence, funnelTable } from '../../reports/traffic.js';
import FunnelChart from './FunnelChart.vue';

const data = [['requests', 1000, 1000], ['bids', 170, 160], ['wins', 80, 80], ['impressions', 75, 76], ['clicks', 1, 1]].map(([step, count, previous]) => ({ step, count, previous }));

function chart(hasPrevious = true) {
    const rows = funnelRows(data, { side: 'exchange', voice: 'all', hasPrevious });
    return mount(FunnelChart, {
        propsData: {
            rows,
            tone: 'ink',
            lead: 'Each step against the one before it.',
            sentence: funnelSentence(rows, { side: 'exchange', voice: 'all', hasPrevious, previousLabel: 'Jun–Aug 2026' }),
            aria: funnelAria('Traffic funnel', rows),
            table: funnelTable(rows),
        },
    });
}

describe('FunnelChart', () => {
    it('is a role=table named by its point, one row per step plus the header, and the sentence under it', () => {
        const w = chart();
        const table = w.find('[role="table"]');
        expect(table.attributes('aria-label')).toContain('Requests 1K');
        expect(w.findAll('[role="row"]')).toHaveLength(6);
        expect(w.find('[data-test="sentence"]').text()).toContain('moved most');
        expect(w.find('[data-step="requests"]').text()).toContain('first step');
    });

    it('marks a drop of more than 1 pp bad, and a new period reads New on every row', () => {
        const drop = chart().findAll('.is-bad');
        expect(drop.wrappers.map((d) => d.text())).toEqual(['▼ 2.9 pp', '▼ 1.3 pp']);
        const fresh = chart(false);
        expect(fresh.findAll('[data-change="new"]')).toHaveLength(5);
    });

    it('Show as table swaps the funnel for a table with the same numbers, and back', async () => {
        const w = chart();
        await w.find('button.card__toggle').trigger('click');
        expect(w.find('[role="table"]').exists()).toBe(false);
        const rows = w.findAll('tbody tr');
        expect(rows).toHaveLength(5);
        expect(rows.at(1).findAll('th, td').wrappers.map((c) => c.text())).toEqual(['Bids', '170', '17.0%', '17.0%', '▲ 1.0 pp']);
        expect(w.find('button.card__toggle').text()).toBe('Show as chart');
        await w.find('button.card__toggle').trigger('click');
        expect(w.find('[role="table"]').exists()).toBe(true);
    });
});
