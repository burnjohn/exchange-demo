// @vitest-environment jsdom
// Redesign AC-17 (shade steps, own column scale, legend), AC-18 (> 13 columns guard), AC-19 ("—" cells).
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import PeriodGrid from './PeriodGrid.vue';
import { columnMax, legendSwatches, shadeStep } from './shade.js';
import { byPeriod } from './storyPeriods.js';

describe('shade steps', () => {
    it('five steps of |value| against the column maximum', () => {
        expect(shadeStep(100, 100)).toEqual({ step: 4, sign: 'pos' });
        expect(shadeStep(79, 100)).toEqual({ step: 3, sign: 'pos' });
        expect(shadeStep(40, 100)).toEqual({ step: 2, sign: 'pos' });
        expect(shadeStep(20, 100)).toEqual({ step: 1, sign: 'pos' });
        expect(shadeStep(5, 100)).toEqual({ step: 0, sign: 'pos' });
    });

    it('diverging keeps the sign; zero, missing and sequential negatives are not shaded', () => {
        expect(shadeStep(-90, 100, 'diverging')).toEqual({ step: 4, sign: 'neg' });
        expect(shadeStep(0, 100, 'diverging')).toBeNull();
        expect(shadeStep(null, 100)).toBeNull();
        expect(shadeStep(-5, 100, 'sequential')).toBeNull();
    });

    it('each column has its own scale', () => {
        expect(columnMax([{ values: [10, -300] }, { values: [null, 100] }], 2)).toEqual([10, 300]);
    });

    it('legend: one hue in steps, or two hues around a grey zero', () => {
        expect(legendSwatches('sequential')).toEqual(['pos-0', 'pos-1', 'pos-2', 'pos-3', 'pos-4']);
        expect(legendSwatches('diverging')).toEqual(['neg-3', 'neg-1', 'zero', 'pos-1', 'pos-3']);
    });
});

describe('PeriodGrid', () => {
    const grid = (metric, extra = {}) => mount(PeriodGrid, { propsData: { ...byPeriod(metric), ...extra } });
    const rowOf = (w, name) => w.findAll('[data-test="row"]').wrappers.find((r) => r.text().includes(name));

    it('prints every value; the largest of a column takes the top step', () => {
        const w = grid('dspSpend');
        const cells = w.findAll('[data-test="cell"]').wrappers;
        expect(cells.every((c) => c.text().length > 0)).toBe(true);
        const apexNov = rowOf(w, 'Apex Demand').findAll('[data-test="cell"]').at(5);
        const brightNov = rowOf(w, 'BrightBid').findAll('[data-test="cell"]').at(5);
        const top = [apexNov, brightNov].find((c) => c.classes('shade--pos-4'));
        expect(top).toBeTruthy();
    });

    it('a company without an account on the metric side shows "—", unshaded', () => {
        const cells = rowOf(grid('dspSpend'), 'BlueOrbit').findAll('[data-test="cell"]').wrappers;
        cells.forEach((c) => {
            expect(c.text()).toBe('—');
            expect(c.classes()).toContain('is-none');
        });
    });

    it('net profit below zero shades in the negative hue', () => {
        const cells = rowOf(grid('netProfit'), 'Lumen Apps').findAll('[data-test="cell"]').wrappers;
        expect(cells[5].text()).toBe('−$500');
        expect(cells[5].classes().some((c) => c.startsWith('shade--neg-'))).toBe(true);
    });

    it('more than 13 columns: no grid, Switch to Month and Narrow the period', async () => {
        const w = grid('netProfit', { groupBy: 'week', guard: { tooMany: true, columns: 28 } });
        expect(w.find('[role="table"]').exists()).toBe(false);
        expect(w.find('[data-test="guard"]').text()).toContain("28 weeks don't fit. Switch to Month, or narrow the period.");
        const [month, narrow] = w.findAll('button').wrappers;
        await month.trigger('click');
        await narrow.trigger('click');
        expect(w.emitted('switch-to-month')).toHaveLength(1);
        expect(w.emitted('narrow-period')).toHaveLength(1);
    });
});
