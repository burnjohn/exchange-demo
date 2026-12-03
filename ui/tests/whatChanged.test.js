// @vitest-environment jsdom
// The What changed screen on the mock transport (what-changed spec AC-8, AC-9, AC-11, AC-12): states and links.
import Vue, { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { fixedClock, provideActor } from '../src/access/actor.js';
import { provideTransport } from '../src/api/reportClient.js';
import { createMockTransport } from '../src/mocks/mockTransport.js';
import SelectField from '../src/components/SelectField/SelectField.vue';
import WhatChanged from '../src/reports/exchange/WhatChanged.vue';
import ExchangeTotals from '../src/reports/exchange/ExchangeTotals.vue';
import { parseChangesQuery } from '../src/reports/exchange/urlState.js';
import { exchangeHeader } from '../src/reports/screenHeader.js';

const flush = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const EXCHANGE = { persona: 'exchange', company: null };

async function open(props = {}, { scenario = 'ready', actor = EXCHANGE, screen = WhatChanged } = {}) {
    const Shell = defineComponent({
        setup() {
            provideActor(actor, fixedClock('2026-12-02'));
            provideTransport(createMockTransport({ scenario }));
            return () => h(screen, { props });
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

    it('year-ago AC-5: nothing moved names the year-ago period', async () => {
        const w = await open({ query: { compare: 'year' } }, { scenario: 'empty' });
        expect(w.find('[data-test="nothing"]').text()).toContain('No company moved by 3% and $1K or more vs Sep–Nov 2025.');
    });

    it('year-ago AC-10: the Totals link "What changed since …" opens the previous-period comparison', async () => {
        const w = await open({}, { screen: ExchangeTotals });
        const link = w.find('[data-test="what-changed-link"]');
        expect(link.exists()).toBe(true);
        link.trigger('click');
        const href = w.findComponent(ExchangeTotals).emitted('navigate').at(-1)[0];
        expect(href).not.toContain('compare');
        const query = Object.fromEntries(new URL(href, 'http://x').searchParams);
        expect(parseChangesQuery(query).query.compare).toBeUndefined();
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

    it('year-ago AC-1: "Compare with" offers both baselines with their months, Previous period is the default', async () => {
        const w = await open();
        const field = w.findAll('.field').wrappers.find((f) => f.text().includes('Compare with'));
        expect(field).toBeTruthy();
        expect(field.text()).toContain('Previous period (Jun–Aug 2026)');
        const select = w.findAllComponents(SelectField).wrappers.find((c) => c.props('label') === 'Compare with');
        expect(select.props('tip')).toBeTruthy();
        expect(select.props('options').map((o) => o.label)).toEqual(['Previous period (Jun–Aug 2026)', 'Same period last year (Sep–Nov 2025)']);
    });

    it('year-ago AC-1, AC-5, AC-7, AC-8: switching the baseline reloads, names Sep–Nov 2025, says what is not compared and goes to the URL; kind and manager stay', async () => {
        const w = await open({ kind: 'dropped' });
        const select = w.findAllComponents(SelectField).wrappers.find((c) => c.props('label') === 'Compare with');
        select.vm.$emit('change', 'year');
        await flush();
        const screen = w.findComponent(WhatChanged);
        expect(screen.emitted('sync-query').at(-1)[0]).toEqual({ compare: 'year', kind: 'dropped' });
        expect(w.text()).toContain('What changed vs Sep–Nov 2025');
        expect(w.text()).toContain('against their own same period last year');
        expect(w.find('[data-test="partial-baseline"]').text()).toBe('Data from 1 Oct 2025: Sep 2025 is not compared');
        expect(w.find('[data-test="no-previous"]').exists()).toBe(false);
        expect(w.findAll('[data-test="change-card"]').length).toBeGreaterThan(0);
        // AC-9: the link to the report never carries the baseline
        const links = w.findAll('[data-test="open"]').wrappers.map((l) => l.attributes('href'));
        expect(links.every((href) => /^\/finance\/financialreport\/by-company\?company=\d+$/.test(href))).toBe(true);
    });

    it('year-ago AC-8: opening compare=year reproduces the screen', async () => {
        const w = await open({ query: { compare: 'year' } });
        expect(w.text()).toContain('What changed vs Sep–Nov 2025');
        expect(w.find('[data-test="partial-baseline"]').exists()).toBe(true);
    });

    it('year-ago AC-6: no data a year ago says so; no partial notice', async () => {
        const w = await open({ query: { compare: 'year' } }, { scenario: 'no-data' });
        expect(w.find('[data-test="no-previous"]').text()).toContain('No data for Sep–Nov 2025 to compare with.');
        expect(w.find('[data-test="partial-baseline"]').exists()).toBe(false);
    });

    it('year-ago AC-11: the exchange nav lists What changed after Financial report, current on that screen; cabinets do not get it', () => {
        const labels = (header) => header.nav.map((n) => n.label);
        const nav = exchangeHeader(EXCHANGE, 'changes');
        expect(labels(nav).slice(0, 2)).toEqual(['Financial report', 'What changed']);
        expect(nav.nav.filter((n) => n.current).map((n) => n.label)).toEqual(['What changed']);
        expect(exchangeHeader(EXCHANGE, 'report').nav.filter((n) => n.current).map((n) => n.label)).toEqual(['Financial report']);
        for (const persona of ['buyer', 'seller', 'both']) {
            expect(labels(exchangeHeader({ persona, company: { id: 1, name: 'X' } }, 'changes'))).not.toContain('What changed');
        }
    });
});
