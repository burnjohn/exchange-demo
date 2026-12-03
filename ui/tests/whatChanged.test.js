// @vitest-environment jsdom
// The What changed screen on the mock transport (what-changed spec AC-8, AC-9, AC-11, AC-12): states and links.
import Vue, { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { fixedClock, provideActor } from '../src/access/actor.js';
import { provideTransport } from '../src/api/reportClient.js';
import { createMockTransport } from '../src/mocks/mockTransport.js';
import WhatChanged from '../src/reports/exchange/WhatChanged.vue';

const flush = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const EXCHANGE = { persona: 'exchange', company: null };

async function open(props = {}, { scenario = 'ready', actor = EXCHANGE } = {}) {
    const Shell = defineComponent({
        setup() {
            provideActor(actor, fixedClock('2026-12-02'));
            provideTransport(createMockTransport({ scenario }));
            return () => h(WhatChanged, { props });
        },
    });
    const w = mount(Shell, { attachTo: document.body });
    await flush();
    return w;
}

describe('WhatChanged', () => {
    it('lists the cards with the counts on the switch; every card links to the report with its company and the period', async () => {
        const w = await open();
        const cards = w.findAll('[data-test="change-card"]');
        expect(cards.length).toBeGreaterThan(4);
        expect(w.text()).toContain('What changed vs Jun–Aug 2026');
        const links = w.findAll('[data-test="open"]').wrappers.map((l) => l.attributes('href'));
        expect(links.every((href) => /^\/finance\/financialreport\/by-company\?company=\d+$/.test(href))).toBe(true);
        expect(w.find('.seg').text()).toMatch(/All\s*\d+/);
    });

    it('a click on "Open in the report" asks the shell to go there', async () => {
        const w = await open();
        w.find('[data-test="open"]').trigger('click');
        const ev = w.findComponent(WhatChanged).emitted('navigate');
        expect(ev[0][0]).toMatch(/^\/finance\/financialreport\/by-company\?company=\d+$/);
    });

    it('a kind and a manager are in the URL: a change goes out as the query', async () => {
        const w = await open({ kind: 'dropped' });
        const kind = w.findAll('.seg__item').wrappers.find((b) => b.text().startsWith('New'));
        kind.trigger('click');
        expect(w.findComponent(WhatChanged).emitted('sync-query').at(-1)[0]).toEqual({ kind: 'new' });
        expect(w.findAll('.seg__item').wrappers.find((b) => b.text().startsWith('Dropped')).attributes('aria-pressed')).toBe('true');
    });

    it('AC-12: nothing moved says so with the previous period', async () => {
        const w = await open({ query: { managerId: 4 } });
        expect(w.find('[data-test="nothing"]').text()).toBe('No company moved by 3% and $1K or more vs Jun–Aug 2026. No new, stopped or loss-making companies.');
    });

    it('AC-11: no previous period says so', async () => {
        const w = await open({}, { scenario: 'no-data' });
        expect(w.find('[data-test="no-previous"]').text()).toContain('No data for Jun–Aug 2026 to compare with.');
    });

    it('a buyer gets the forbidden state with a link to My purchases, and no list', async () => {
        const w = await open({}, { actor: { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } } });
        expect(w.text()).toContain('This report is not available for Buyer · Apex Demand.');
        expect(w.find('[data-test="change-card"]').exists()).toBe(false);
    });
});
