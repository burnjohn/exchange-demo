// @vitest-environment jsdom
// Redesign AC-26: the header of every screen shows the persona and the company; nav per persona.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppHeader from './AppHeader.vue';

const header = (props) => mount(AppHeader, { propsData: { nav: [], ...props } });

describe('AppHeader', () => {
    it.each([
        ['buyer', 'Buyer', 'Apex Demand', ['Buyer']],
        ['seller', 'Seller', 'StreamNest TV', ['Seller']],
        ['both', 'Both sides', 'BrightBid', ['Buyer', 'Seller']],
    ])('%s cabinet shows the company and its side pills', (persona, personaLabel, company, pills) => {
        const w = header({ persona, personaLabel, company });
        const brand = w.find('.brand');
        expect(brand.find('.brand__name').text()).toBe(company);
        expect(brand.findAll('.pill').wrappers.map((p) => p.text())).toEqual(pills);
        expect(brand.attributes('aria-label')).toBeUndefined();
        expect(w.find('nav').attributes('aria-label')).toBe('Cabinet');
    });

    it('exchange shows "Exchange" and the reports nav', () => {
        const w = header({
            persona: 'exchange',
            personaLabel: 'Exchange',
            nav: [
                { label: 'Financial report', to: '/a', current: true },
                { label: 'ARPC', to: '/b', current: false },
            ],
        });
        expect(w.find('.brand__name').text()).toBe('Exchange');
        expect(w.find('.brand .pill').exists()).toBe(false);
        expect(w.find('nav').attributes('aria-label')).toBe('Reports');
        const links = w.findAll('nav a');
        expect(links.at(0).attributes('aria-current')).toBe('page');
        expect(links.at(1).attributes('aria-current')).toBeUndefined();
    });

    it('year-ago AC-11: the exchange nav keeps its order and marks What changed as the current page', () => {
        const w = header({
            persona: 'exchange',
            personaLabel: 'Exchange',
            nav: [
                { label: 'Financial report', to: '/a', current: false },
                { label: 'What changed', to: '/w', current: true },
                { label: 'ARPC', to: '/b', current: false },
            ],
        });
        expect(w.findAll('nav a').wrappers.map((a) => a.text())).toEqual(['Financial report', 'What changed', 'ARPC']);
        expect(w.findAll('nav a[aria-current="page"]').wrappers.map((a) => a.text())).toEqual(['What changed']);
    });

    it('routed links emit navigate instead of loading a page', async () => {
        const w = header({ persona: 'buyer', personaLabel: 'Buyer', company: 'Apex Demand', routed: true, nav: [{ label: 'My purchases', to: '/me/purchases', current: true }] });
        await w.find('nav a').trigger('click');
        expect(w.emitted('navigate')).toEqual([['/me/purchases']]);
    });

    it('View as is optional and comes with the Demo tag', () => {
        expect(header({ persona: 'buyer', personaLabel: 'Buyer', company: 'Apex Demand' }).text()).not.toContain('Demo');
        const w = header({
            persona: 'buyer',
            personaLabel: 'Buyer',
            company: 'Apex Demand',
            viewAs: { value: 'buyer', options: [{ value: 'exchange', label: 'Exchange', href: '#e' }, { value: 'buyer', label: 'Buyer', href: '#b' }] },
        });
        expect(w.text()).toContain('View as');
        expect(w.text()).toContain('Demo');
    });
});
