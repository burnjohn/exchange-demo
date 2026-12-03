// @vitest-environment jsdom
// Redesign AC-8 (bars on one scale), AC-9 ("—" for a missing side), AC-10 (loss), AC-11 (Total row),
// AC-27 (select and expand), AC-29 (one endpoint note).
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CompanyTable from './CompanyTable.vue';
import { SPARK_MONTHS, companyRows, companyTotal } from './storyRows.js';

const make = (props = {}) =>
    mount(CompanyTable, { propsData: { rows: companyRows, total: companyTotal, sparkMonths: SPARK_MONTHS, ...props } });
const rowOf = (w, name) => w.findAll('[data-test="row"]').wrappers.find((r) => r.text().includes(name));
const pct = (el) => parseFloat(el.attributes('style').match(/width:\s*([\d.]+)%/)[1]);

describe('CompanyTable', () => {
    it('bars of both sides share one scale: the largest value fills its column', () => {
        const w = make();
        expect(pct(rowOf(w, 'Apex Demand').find('[data-test="bar-bought"]'))).toBe(100);
        expect(pct(rowOf(w, 'BlueOrbit').find('[data-test="bar-sold"]'))).toBeCloseTo((190600 / 231400) * 100, 1);
        expect(pct(rowOf(w, 'BrightBid').find('[data-test="bar-sold"]'))).toBeCloseTo((61200 / 231400) * 100, 1);
    });

    it('a side without an account is "—", never $0, with no bar', () => {
        const apex = rowOf(make(), 'Apex Demand');
        expect(apex.find('.v--sold').text()).toBe('—');
        expect(pct(apex.find('[data-test="bar-sold"]'))).toBe(0);
        expect(apex.text()).not.toContain('$0');
    });

    it('a loss-making row: true minus in the loss colour and the Loss badge', () => {
        const lumen = rowOf(make(), 'Lumen Apps');
        const profit = lumen.find('[data-test="profit"]');
        expect(profit.text()).toBe('−$600');
        expect(profit.classes()).toContain('loss');
        expect(lumen.text()).toContain('Loss-making in this period');
    });

    it('Total row: Σ sold, Σ bought, net profit and "—" for Net; overlap footnote', () => {
        const w = make();
        const total = w.find('[data-test="total"]');
        expect(total.text()).toContain('Total, 24 companies');
        expect(total.text()).toContain('$938.7K');
        expect(total.text()).toContain('$1,312.9K');
        expect(total.find('.td--dash').text()).toContain('—');
        expect(w.find('[data-test="overlap"]').text()).toContain('Total is computed once from all deals.');
    });

    it('the row button reports selection and expansion; endpoint rows only when expanded', async () => {
        const w = make({ selectedId: 1, expandedId: 1 });
        const btn = rowOf(w, 'BrightBid').find('button.rowbtn');
        expect(btn.attributes('aria-pressed')).toBe('true');
        expect(btn.attributes('aria-expanded')).toBe('true');
        expect(w.findAll('[data-test="endpoint"]')).toHaveLength(3);
        await rowOf(w, 'Apex Demand').find('button.rowbtn').trigger('click');
        expect(w.emitted('select')).toEqual([[2]]);
        await w.setProps({ expandedId: null });
        expect(w.findAll('[data-test="endpoint"]')).toHaveLength(0);
        expect(btn.attributes('aria-expanded')).toBe('false');
    });

    it('one endpoint: "One endpoint: same as the company row."', () => {
        const w = make({ expandedId: 10 });
        expect(w.findAll('[data-test="endpoint"]')).toHaveLength(1);
        expect(w.find('[data-test="sub-note"]').text()).toBe('One endpoint: same as the company row.');
    });

    it('sparkline words name the low and high months', () => {
        const svg = rowOf(make(), 'Lumen Apps').find('svg[role="img"]');
        expect(svg.attributes('aria-label')).toBe(
            'Lumen Apps net profit, Dec 2025 to Nov 2026, low −$500 in Nov, high $2.1K in Dec',
        );
    });
});
