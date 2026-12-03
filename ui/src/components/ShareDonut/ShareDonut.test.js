// @vitest-environment jsdom
// Share chart spec AC-1, AC-6, AC-7, AC-9, AC-11 for the kit component.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ShareDonut from './ShareDonut.vue';
import { arcPaths } from './donut.js';
import { boughtMeasure, boughtSlices, boughtTotal, fewSlices, soldMeasure } from './shareStory.js';

const make = (props = {}) => mount(ShareDonut, {
    attachTo: document.body,
    propsData: { slices: boughtSlices, total: boughtTotal, n: 14, measure: boughtMeasure, periodLabel: 'Sep–Nov 2026', emptyText: 'No purchases from buyers in Sep–Nov 2026. Try a longer period.', ...props },
});

describe('ShareDonut', () => {
    it('AC-11: the donut is an image that names every slice with its share; the legend table says the same', () => {
        const w = make();
        const svg = w.find('svg');
        expect(svg.attributes('role')).toBe('img');
        expect(svg.attributes('aria-label')).toMatch(/^Bought from us by buyer, Sep–Nov 2026: Apex Demand 17\.6%, BrightBid 17\.4%/);
        expect(svg.attributes('aria-label')).toMatch(/Other \(8 buyers\) 18\.4%$/);
        expect(w.findAll('[data-test="legend-row"]')).toHaveLength(7);
        expect(w.find('[role="table"]').attributes('aria-label')).toBe('Bought from us by buyer, Sep–Nov 2026');
    });

    it('AC-6: amount, share with 1 decimal and the change in pp; "New this period" without a previous value; the Total row', () => {
        const rows = make().findAll('[data-test="legend-row"]');
        expect(rows.at(0).text()).toContain('$231.4K');
        expect(rows.at(0).text()).toContain('17.6%');
        expect(rows.at(0).text()).toContain('▲ 0.5 pp');
        expect(rows.at(2).text()).toContain('▼ 0.2 pp');
        expect(make({ slices: fewSlices, n: 2 }).text()).toContain('New this period');
        expect(make().text()).toContain('Total, 14 buyers');
        expect(make().text()).toContain('$1,312.9K');
    });

    it('AC-7: focusing a legend row dims the other slices, shows it in the centre and writes one sentence to the live region', async () => {
        const w = make();
        expect(w.find('[data-test="readout"]').attributes('aria-live')).toBe('polite');
        expect(w.find('[data-test="readout"]').text()).toBe('Largest buyer: Apex Demand: bought $231.4K, 17.6% of $1,312.9K');
        w.findAll('.lg__name').at(1).element.focus();
        await w.vm.$nextTick();
        expect(w.find('[data-test="readout"]').text()).toBe('BrightBid: bought $228.4K, 17.4% of $1,312.9K');
        expect(w.find('.share__centre').text()).toContain('17.4%');
        const opacity = w.findAll('path').wrappers.map((p) => p.attributes('style').match(/opacity:\s*([\d.]+)/)[1]);
        expect(opacity).toEqual(['0.35', '1', '0.35', '0.35', '0.35', '0.35', '0.35']);
        w.findAll('.lg__name').at(1).element.blur();
        await w.vm.$nextTick();
        expect(w.find('.share__centre').text()).toContain('$1,312.9K');
    });

    it('sellers use the sold ramp and the seller words', () => {
        const w = make({ slices: fewSlices, n: 2, measure: soldMeasure });
        expect(w.findAll('path').at(0).attributes('style')).toContain('--color-share-s1');
        expect(w.text()).toContain('Total, 2 sellers');
        expect(w.find('[data-test="readout"]').text()).toMatch(/sold \$190\.6K/);
    });

    it('AC-9: nothing in the period → the empty text, no chart', () => {
        const w = make({ slices: [], total: 0, n: 0 });
        expect(w.find('svg').exists()).toBe(false);
        expect(w.find('[data-test="empty"]').text()).toBe('No purchases from buyers in Sep–Nov 2026. Try a longer period.');
    });

    it('the note under the legend says what the Total leaves out', () => {
        expect(make({ totalNote: 'Total excludes loss-making companies hidden by the filter.' }).find('[data-test="total-note"]').text()).toMatch(/excludes loss-making/);
        expect(make().find('[data-test="total-note"]').exists()).toBe(false);
    });
});

describe('arcPaths', () => {
    it('one path per value, none for zero; a lone slice still draws; a tiny slice is at least 1° wide', () => {
        expect(arcPaths([0, 5]).map(Boolean)).toEqual([false, true]);
        expect(arcPaths([1]).length).toBe(1);
        const [big, tiny] = arcPaths([100000, 1]);
        expect(big).toMatch(/^M/);
        const end = (d) => d.match(/A124 124 0 \d 1 ([\d.]+) ([\d.]+)/).slice(1).map(Number);
        const start = (d) => d.match(/^M([\d.]+) ([\d.]+)/).slice(1).map(Number);
        const [sx, sy] = start(tiny);
        const [ex, ey] = end(tiny);
        expect(Math.hypot(ex - sx, ey - sy)).toBeGreaterThan(1.5);
    });
});
