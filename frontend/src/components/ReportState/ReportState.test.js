// @vitest-environment jsdom
// Redesign AC-3 (each state with the §4 copy and action) and AC-32 (forbidden with the cabinet link).
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ReportState from './ReportState.vue';

const render = (status, extra = {}) =>
    mount(ReportState, { propsData: { status, ...extra }, slots: { default: '<p class="data">Last good data</p>' } });
const text = (w) => w.text().replace(/\s+/g, ' ').trim();
const buttons = (w) => w.findAll('button, a').wrappers.map((b) => b.text().trim());

describe('ReportState', () => {
    it('loading: skeleton and polite screen-reader text with the period', () => {
        const w = render({ state: 'loading', periodLabel: 'Sep–Nov 2026' });
        const live = w.find('[aria-live="polite"]');
        expect(live.text()).toBe('Loading Sep–Nov 2026…');
        expect(w.find('.skeleton').attributes('aria-hidden')).toBe('true');
        expect(w.findAll('.skeleton__tr')).toHaveLength(8);
        expect(w.find('.data').exists()).toBe(false);
    });

    it('empty filters on the exchange: Clear filters, and Show loss-making only when it is off', async () => {
        const off = render({ state: 'empty', lossMakingShown: false });
        expect(text(off)).toContain('No companies match these filters.');
        expect(buttons(off)).toEqual(['Clear filters', 'Show loss-making']);
        await off.findAll('button').at(1).trigger('click');
        expect(off.emitted('show-loss-making')).toHaveLength(1);
        expect(buttons(render({ state: 'empty', lossMakingShown: true }))).toEqual(['Clear filters']);
    });

    it.each([
        ['buyer', 'No purchases in Sep–Nov 2026. Try a longer period.'],
        ['seller', 'No sales in Sep–Nov 2026. Try a longer period.'],
        ['both', 'No activity in Sep–Nov 2026.'],
    ])('empty %s cabinet copy', (context, copy) => {
        expect(text(render({ state: 'empty', periodLabel: 'Sep–Nov 2026' }, { context }))).toBe(copy);
    });

    it('no data for the period, with and without the data start', () => {
        const w = render({ state: 'no-data', periodLabel: 'Jan–Mar 2025', dataStartsLabel: 'Oct 2025' });
        expect(text(w)).toContain('No statistics for Jan–Mar 2025. Data starts in Oct 2025.');
        expect(buttons(w)).toEqual(['Use the earliest available period']);
        expect(text(render({ state: 'no-data', periodLabel: 'Jan–Mar 2025' }))).toContain('No statistics for Jan–Mar 2025.');
    });

    it('error: role=alert, Try again, the last data greyed "Out of date"', async () => {
        const w = render({ state: 'error', stale: true });
        const alert = w.find('[role="alert"]');
        expect(alert.text()).toContain("Couldn't load the report. Your filters are kept.");
        await alert.find('button').trigger('click');
        expect(w.emitted('retry')).toHaveLength(1);
        expect(w.find('.state__stale-tag').text()).toBe('Out of date');
        expect(w.find('.state__stale-body .data').exists()).toBe(true);
    });

    it('error without earlier data shows only the alert', () => {
        const w = render({ state: 'error' });
        expect(w.find('[role="alert"]').exists()).toBe(true);
        expect(w.find('.data').exists()).toBe(false);
    });

    it('forbidden: persona and company, link to the cabinet (AC-32)', () => {
        const w = render(
            { state: 'forbidden', forbidden: { persona: 'Buyer', company: 'Apex Demand', cabinetLabel: 'My purchases' } },
            { cabinetHref: '/cabinet/purchases' },
        );
        expect(text(w)).toContain('This report is not available for Buyer · Apex Demand.');
        const link = w.find('a');
        expect(link.text()).toBe('Go to My purchases');
        expect(link.attributes('href')).toBe('/cabinet/purchases');
    });

    it('ready renders the content', () => {
        expect(render({ state: 'ready' }).find('.data').exists()).toBe(true);
    });
});
