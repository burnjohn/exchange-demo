// @vitest-environment jsdom
// Store composables: state per transport scenario, persona and company from the injected actor (spec AC-14, AC-15).
import Vue, { defineComponent, h, nextTick } from 'vue';
import { describe, expect, it } from 'vitest';
import { fixedClock, provideActor } from '../access/actor.js';
import { provideTransport } from '../api/reportClient.js';
import { createMockTransport } from '../mocks/mockTransport.js';
import { useBothCabinet } from './useBothCabinet.js';
import { useBuyerCabinet } from './useBuyerCabinet.js';
import { useCompanyPanel } from './useCompanyPanel.js';
import { useExchangeByPeriod } from './useExchangeByPeriod.js';
import { useExchangeTotals } from './useExchangeTotals.js';
import { useSellerCabinet } from './useSellerCabinet.js';

Vue.config.productionTip = false;
Vue.config.devtools = false;

const EXCHANGE = { persona: 'exchange', company: null };
const APEX = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };
const STREAMNEST = { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } };
const BRIGHTBID = { persona: 'both', company: { id: 2, name: 'BrightBid' } };

/** Mounts `use()` under a data layer (actor, fixed clock, transport) and returns what it returned. */
function mountStore(use, { actor = EXCHANGE, transport = createMockTransport() } = {}) {
    let store;
    const Screen = defineComponent({ setup() { store = use(); return () => h('i'); } });
    const Shell = defineComponent({
        setup() { provideActor(actor, fixedClock('2026-12-02')); provideTransport(transport); return () => h(Screen); },
    });
    const vm = new Vue({ render: () => h(Shell) }).$mount();
    return { store, destroy: () => vm.$destroy() };
}

const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); await nextTick(); };

describe('store composables (spec AC-14, AC-15)', () => {
    it('useExchangeTotals: loading first, then ready with the view model', async () => {
        const { store, destroy } = mountStore(() => useExchangeTotals());
        expect(store.model.value.status).toEqual({ state: 'loading', periodLabel: 'Sep–Nov 2026' });
        await settle();
        expect(store.model.value.status.state).toBe('ready');
        expect(store.model.value.hero.netProfit).toBe(268400);
        destroy();
    });

    for (const [scenario, state] of [['loading', 'loading'], ['empty', 'empty'], ['no-data', 'no-data'], ['error', 'error']]) {
        it(`scenario ${scenario} → state ${state} on every screen`, async () => {
            const cases = [
                [() => useExchangeTotals(), EXCHANGE], [() => useExchangeByPeriod(), EXCHANGE], [() => useCompanyPanel(2), EXCHANGE],
                [() => useBuyerCabinet(), APEX], [() => useSellerCabinet(), STREAMNEST], [() => useBothCabinet(), BRIGHTBID]];
            for (const [use, actor] of cases) {
                const { store, destroy } = mountStore(use, { actor, transport: createMockTransport({ scenario }) });
                await settle();
                expect(store.model.value.status.state, `${use} as ${actor.persona}`).toBe(state);
                destroy();
            }
        });
    }

    it('forbidden: the exchange screens opened as buyer, seller or both', async () => {
        for (const [actor, label] of [[APEX, 'My purchases'], [STREAMNEST, 'My sales'], [BRIGHTBID, 'My numbers']]) {
            for (const use of [() => useExchangeTotals(), () => useExchangeByPeriod()]) {
                const { store, destroy } = mountStore(use, { actor });
                await settle();
                expect(store.model.value.status).toMatchObject({
                    state: 'forbidden', forbidden: { company: actor.company.name, cabinetLabel: label },
                });
                destroy();
            }
        }
    });

    it('persona and company come from the actor: same store, other actor, other cabinet', async () => {
        const apex = mountStore(() => useBuyerCabinet(), { actor: APEX });
        const both = mountStore(() => useBothCabinet(), { actor: BRIGHTBID });
        await settle();
        expect(apex.store.model.value.header).toMatchObject({ personaLabel: 'Buyer', company: 'Apex Demand' });
        expect(both.store.model.value.header).toMatchObject({ persona: 'both', company: 'BrightBid' });
        apex.destroy();
        both.destroy();
    });

    it('an error after good data keeps the data, marked stale', async () => {
        let scenario = 'ready';
        const transport = { run: (...args) => createMockTransport({ scenario }).run(...args) };
        const { store, destroy } = mountStore(() => useBuyerCabinet(), { actor: APEX, transport });
        await settle();
        scenario = 'error';
        await store.reload();
        expect(store.model.value.status).toMatchObject({ state: 'error', stale: true });
        expect(store.model.value.hero.value).toBe(231400);
        destroy();
    });

    it('changing a filter reloads (Show loss-making on), expanding a row loads its endpoints', async () => {
        const { store, destroy } = mountStore(() => useExchangeTotals());
        await settle();
        expect(store.filters.showLossMaking).toBe(false);
        expect(store.model.value.rows.map((r) => r.name)).not.toContain('Lumen Apps');
        await store.expand(2);
        expect(store.model.value.rows.find((r) => r.id === 2).endpoints).toHaveLength(3);
        store.filters.showLossMaking = true;
        await settle();
        expect(store.model.value.rows.map((r) => r.name)).toContain('Lumen Apps');
        destroy();
    });

    it('By period: switching the metric reloads the grid', async () => {
        const { store, destroy } = mountStore(() => useExchangeByPeriod());
        await settle();
        expect(store.model.value.metric).toBe('netProfit');
        store.metric.value = 'sspSpend';
        await settle();
        expect(store.model.value.metric).toBe('sspSpend');
        expect(store.model.value.rows[0].name).toBe('BlueOrbit Media');
        destroy();
    });
});
