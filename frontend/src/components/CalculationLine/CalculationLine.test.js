// @vitest-environment jsdom
// Redesign AC-5: the calculation shows the report's own totals; the component never computes a line.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CalculationLine from './CalculationLine.vue';

const CANVAS = {
    bought: 1312900,
    boughtDelta: { kind: 'up', percent: 5.2, previous: 1248000 },
    sold: 938700,
    soldDelta: { kind: 'up', percent: 4.9, previous: 894800 },
    gross: 374200,
    margin: 28.5,
    marginDelta: { kind: 'down', percent: null, points: -0.3, previous: 28.8 },
    deduction: 105800,
    netProfit: 268400,
};

const rows = (w) => w.findAll('[role="row"]').wrappers.map((r) => r.findAll('[role="cell"]').wrappers.map((c) => c.text().replace(/\s+/g, ' ').trim()));

describe('CalculationLine', () => {
    it('renders the canvas lines in order', () => {
        expect(rows(mount(CalculationLine, { propsData: { calculation: CANVAS } }))).toEqual([
            ['', 'Bought from us', '$1,312.9K', '▲ up 5.2%'],
            ['−minus', 'Sold to us', '$938.7K', '▲ up 4.9%'],
            ['=equals', 'Gross profit (margin 28.5%, ▼ down 0.3 pp)', '$374.2K', ''],
            ['−minus', 'Revenue share and SWYM deals', '$105.8K', ''],
            ['=equals', 'Net profit', '$268.4K', ''],
        ]);
    });

    it('renders the given numbers even when they do not add up (no arithmetic in the component)', () => {
        const odd = { ...CANVAS, bought: 1000, sold: 1, gross: 7, deduction: 3, netProfit: 42 };
        const values = rows(mount(CalculationLine, { propsData: { calculation: odd } })).map((r) => r[2]);
        expect(values).toEqual(['$1.0K', '$1', '$7', '$3', '$42']);
    });

    it('a negative net profit has a true minus and the loss colour', () => {
        const w = mount(CalculationLine, { propsData: { calculation: { ...CANVAS, netProfit: -600 } } });
        const net = w.findAll('.calc__value').at(4);
        expect(net.text()).toBe('−$600');
        expect(net.classes()).toContain('calc__value--loss');
    });

    it('is a table with an accessible name', () => {
        const w = mount(CalculationLine, { propsData: { calculation: CANVAS } });
        expect(w.attributes('role')).toBe('table');
        expect(w.attributes('aria-label')).toBe('How net profit is calculated');
    });
});
