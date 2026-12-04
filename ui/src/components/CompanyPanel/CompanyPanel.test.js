// @vitest-environment jsdom
// Redesign AC-14 (panel contents), AC-15 (loss sentence instead of the split bar), AC-30 (counterparts).
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CompanyPanel from './CompanyPanel.vue';
import { apexPanel, brightBidPanel, lumenPanel } from './storyPanels.js';

const cells = (row) => row.findAll('[role="cell"]').wrappers.map((c) => c.text());
const make = (vm) => mount(CompanyPanel, { propsData: { ...vm, periodLabel: 'Sep – Nov 2026' } });

describe('CompanyPanel', () => {
    it('shows linked accounts, Sold / Bought / Net and net profit', () => {
        const w = make(brightBidPanel);
        expect(w.attributes('aria-label')).toBe('BrightBid details');
        expect(w.find('[data-test="accounts"]').text()).toContain('linked by J. Park on 12 Nov 2026');
        const figures = w.findAll('dd').wrappers.map((d) => d.text());
        expect(figures).toEqual(['$61.2K', '$228.4K', '+$167.2K']);
        expect(w.find('[data-test="profit"]').text()).toBe('$69.8K');
    });

    it('split bar in proportion to the given parts, with the sentence', () => {
        const w = make(brightBidPanel);
        const bar = w.find('[data-test="split-bar"]');
        expect(bar.exists()).toBe(true);
        expect(bar.findAll('span').at(0).attributes('style')).toContain(`width: ${((50300 / 69800) * 100).toFixed(1)}%`);
        expect(w.find('[data-test="split-text"]').text()).toBe('$50.3K on its purchases + $19.5K on its sales.');
    });

    it('a loss-making company: the sentence instead of the split bar, loss colour', () => {
        const w = make(lumenPanel);
        expect(w.find('[data-test="split-bar"]').exists()).toBe(false);
        expect(w.find('[data-test="split-text"]').text()).toMatch(/^Loss-making in this period:/);
        expect(w.find('[data-test="profit"]').classes()).toContain('is-loss');
        expect(w.find('[data-test="profit"]').text()).toBe('−$600');
    });

    it('one side: "—" for the missing side and the one-side sentence', () => {
        const w = make(apexPanel);
        expect(w.findAll('dd').wrappers.map((d) => d.text())).toEqual(['—', '$231.4K', '—']);
        expect(w.find('[data-test="split-text"]').text()).toBe('All of it on its purchases: it has no seller account.');
    });

    it('a 12-month mirrored chart and a row per selected month', () => {
        const w = make(brightBidPanel);
        expect(w.findAll('[data-test="bar-up"]')).toHaveLength(12);
        const rows = w.find('[data-test="months"]').findAll('[role="row"]');
        expect(rows).toHaveLength(4);
        expect(cells(rows.at(3))).toEqual(['Nov 2026', '$20.9K', '$78.5K', '$26.0K']);
    });

    it('counterparts per side: top 5 + Other (n) with volume and share', () => {
        const groups = make(brightBidPanel).findAll('[data-test="counterparts"]');
        expect(groups).toHaveLength(2);
        const rows = groups.at(0).findAll('[role="row"]');
        expect(rows).toHaveLength(6);
        expect(cells(rows.at(0))).toEqual(['BlueOrbit Media', '', '$59.4K', '26%']);
        expect(cells(rows.at(5))).toEqual(['Other (9)', '', '$57.2K', '25%']);
        expect(rows.at(5).classes()).toContain('cp__row--other');
    });

    it('AC-5: one Traffic link per side; a plain click is handed to the screen, a modified click is left to the browser', async () => {
        const trafficLinks = [
            { side: 'buyer', href: '/finance/financialreport/traffic?company=2&side=buyer' },
            { side: 'seller', href: '/finance/financialreport/traffic?company=2&side=seller' },
        ];
        const w = make({ ...brightBidPanel, trafficLinks });
        const links = w.findAll('a.panel__link');
        expect(links.wrappers.map((l) => [l.text(), l.attributes('href')])).toEqual([
            ['Traffic as a buyer', '/finance/financialreport/traffic?company=2&side=buyer'],
            ['Traffic as a seller', '/finance/financialreport/traffic?company=2&side=seller'],
        ]);
        await links.at(1).trigger('click');
        expect(w.emitted('navigate')).toEqual([[trafficLinks[1].href]]);
        w.element.addEventListener('click', (e) => e.preventDefault()); // jsdom cannot navigate: stop the browser's part after ours
        await links.at(0).trigger('click', { ctrlKey: true });
        expect(w.emitted('navigate')).toHaveLength(1);
    });

    it('AC-5: no links when the screen gives none', () => {
        expect(make(brightBidPanel).find('[data-test="traffic-links"]').exists()).toBe(false);
    });
});
