// @vitest-environment jsdom
// Redesign AC-6 (one $0 axis, one scale, selected months emphasised), AC-7 (readout), AC-23 (current month out).
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MirroredBarChart from './MirroredBarChart.vue';
import { floorNice, mirroredScale, sideScale, ticks } from '../charts/scale.js';
import { exchangeMonths, streamNestMonths } from '../charts/storyMonths.js';

const px = (w) => parseFloat(w.attributes('style').match(/height:\s*([\d.]+)px/)[1]);

describe('chart scale', () => {
    it('round steps and ticks from $0', () => {
        expect(floorNice(223600)).toBe(200000);
        expect(floorNice(39.9)).toBe(20);
        expect(ticks(447200)).toEqual([200000, 400000]);
    });

    it('one-sided axis tops at a round tick above the largest value', () => {
        const s = sideScale([0, 18200, 29800], 180);
        expect(s.max).toBe(30000);
        expect(s.ticks).toEqual([10000, 20000, 30000]);
        expect(s.scale).toBeCloseTo(180 / 30000);
    });

    it('mirrored: one scale for both halves', () => {
        const g = mirroredScale(exchangeMonths, 262);
        expect(g.up / 447200).toBeCloseTo(g.down / 319400, 4);
        expect(g.ticksUp).toEqual([200000, 400000]);
        expect(g.ticksDown).toEqual([200000]);
    });
});

describe('MirroredBarChart', () => {
    const w = mount(MirroredBarChart, { propsData: { months: exchangeMonths } });
    const ups = w.findAll('[data-test="bar-up"]').wrappers;
    const downs = w.findAll('[data-test="bar-down"]').wrappers;

    it('bar heights are proportional to the values on one dollar scale', () => {
        const scale = px(ups[11]) / 447200;
        exchangeMonths.forEach((m, i) => {
            expect(px(ups[i])).toBeCloseTo(m.bought * scale, 0);
            expect(px(downs[i])).toBeCloseTo(m.sold * scale, 0);
        });
    });

    it('the axis starts at $0, at the line between the halves', () => {
        const zero = w.find('[data-test="zero"]');
        expect(zero.text()).toBe('$0');
        const up = parseFloat(w.find('.mchart__up').attributes('style').match(/height:\s*([\d.]+)px/)[1]);
        expect(parseFloat(zero.attributes('style').match(/top:\s*(-?[\d.]+)px/)[1])).toBe(up - 8);
    });

    it('emphasises the months of the selected period', () => {
        const cols = w.findAll('[data-test="month"]').wrappers;
        expect(cols.filter((c) => c.classes('is-selected')).map((c) => c.attributes('aria-label').slice(0, 8))).toEqual([
            'Sep 2026',
            'Oct 2026',
            'Nov 2026',
        ]);
    });

    it('months are buttons; focus writes the readout', async () => {
        const readout = w.find('[aria-live="polite"]');
        expect(readout.text()).toBe('Nov 2026: bought $447.2K, sold $319.4K, gross $127.8K, net profit $94.5K');
        const k = mount(MirroredBarChart, { propsData: { months: exchangeMonths }, attachTo: document.body });
        k.findAll('button').at(0).element.focus();
        await k.vm.$nextTick();
        expect(k.find('[aria-live="polite"]').text()).toBe('Dec 2025: bought $362.0K, sold $262.0K, gross $100.0K, net profit $74.0K');
        k.destroy();
    });

    it('a missing side draws no bar', () => {
        const seller = mount(MirroredBarChart, { propsData: { months: streamNestMonths } });
        seller.findAll('[data-test="bar-up"]').wrappers.forEach((b) => expect(px(b)).toBe(0));
    });

    it('the current month is a sentence, not a column', () => {
        const p = mount(MirroredBarChart, {
            propsData: { months: exchangeMonths, partialMonth: { label: 'December', value: 98400 } },
        });
        expect(p.findAll('button')).toHaveLength(12);
        expect(p.find('[data-test="partial"]').text()).toBe(
            'December so far: $98.4K. Not in the chart until the month is complete.',
        );
    });
});
