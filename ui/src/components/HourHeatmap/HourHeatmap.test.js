// @vitest-environment jsdom
// Traffic spec AC-12 … AC-15, AC-25: 7 × 24 cells, one in the tab order, the readout follows hover and focus, the
// empty weekday is a sentence, and "Show as table" swaps the grid for the same numbers.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { heatmapView } from '../../reports/traffic.js';
import HourHeatmap from './HourHeatmap.vue';

function chart(days = [2, 2, 2, 2, 2, 2, 2], tweak) {
    const values = Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => (d + 1) * 10 * days[d] + h));
    if (tweak) tweak(values);
    const view = heatmapView({ values, daysPerWeekday: days }, { measure: 'money', side: 'exchange', viewer: 'exchange', periodLabel: 'Sep–Nov 2026' });
    return mount(HourHeatmap, {
        attachTo: document.body,
        propsData: { rows: view.rows, title: view.title, lead: view.lead, aria: view.aria, minText: view.minText, maxText: view.maxText, hasLoss: view.hasLoss, sentence: view.sentence, table: view.table },
    });
}

describe('HourHeatmap', () => {
    it('draws 7 × 24 cells and exactly one of them is in the tab order', () => {
        const w = chart();
        const cells = w.findAll('button.heat__cell');
        expect(cells).toHaveLength(168);
        expect(cells.wrappers.filter((c) => c.attributes('tabindex') === '0')).toHaveLength(1);
        expect(w.find('[role="grid"]').attributes('aria-label')).toMatch(/^Net profit by hour and weekday\. Peak Sunday/);
        w.destroy();
    });

    it('writes the cell into the live readout on hover and on focus', async () => {
        const w = chart();
        const readout = w.find('[data-test="readout"]');
        expect(readout.text()).toBe('Hover or focus a cell to read its value.');
        await w.find('[data-cell="3-21"]').trigger('mouseenter');
        expect(readout.text()).toBe('Thursday, 21:00–22:00: $51 net profit per day');
        await w.find('[data-cell="0-5"]').trigger('focus');
        expect(readout.text()).toBe('Monday, 05:00–06:00: $13 net profit per day');
        expect(w.find('[data-cell="0-5"]').attributes('tabindex')).toBe('0');
        expect(w.find('[data-cell="0-0"]').attributes('tabindex')).toBe('-1');
        w.destroy();
    });

    it('a weekday the period does not contain has no cells, only a sentence', () => {
        const w = chart([1, 1, 1, 1, 1, 0, 0]);
        expect(w.findAll('button.heat__cell')).toHaveLength(120);
        expect(w.findAll('[data-test="empty-day"]').wrappers.map((e) => e.text())).toEqual(['No Saturday in this period.', 'No Sunday in this period.']);
        w.destroy();
    });

    it('marks the loss cell and the legend says Loss', () => {
        const w = chart([2, 2, 2, 2, 2, 2, 2], (values) => { values[2][3] = -40; });
        expect(w.find('[data-cell="2-3"]').classes()).toContain('heat__cell--loss');
        expect(w.find('[data-cell="2-3"]').attributes('aria-label')).toBe('Wednesday, 03:00–04:00: Loss: −$20 net profit per day');
        expect(w.find('.heat__legend').text()).toContain('Loss');
        w.destroy();
    });

    it('Show as table: 24 rows of hours, a column per weekday', async () => {
        const w = chart();
        await w.find('button.card__toggle').trigger('click');
        expect(w.find('[role="grid"]').exists()).toBe(false);
        expect(w.findAll('tbody tr')).toHaveLength(24);
        expect(w.findAll('thead th').wrappers.map((c) => c.text())).toEqual(['Hour (UTC)', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
        w.destroy();
    });
});
