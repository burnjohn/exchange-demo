// @vitest-environment jsdom
// "Your traffic" of a cabinet (traffic spec 2026-12-03-traffic-charts-v2 AC-6, AC-7, AC-23, AC-26, AC-27): the actor's own side only,
// the cabinet's period, the measure and (for a company on both sides) the side the person switches.
import Vue, { defineComponent, h, nextTick, reactive } from 'vue';
import { describe, expect, it } from 'vitest';
import { fixedClock, provideActor } from '../access/actor.js';
import { provideTransport } from '../api/reportClient.js';
import { createMockTransport } from '../mocks/mockTransport.js';
import { useCabinetTraffic } from './useCabinetTraffic.js';

Vue.config.productionTip = false;
Vue.config.devtools = false;

const APEX = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };
const STREAMNEST = { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } };
const BRIGHTBID = { persona: 'both', company: { id: 2, name: 'BrightBid' } };

/** Mounts the store under a data layer; every traffic request the mock transport sees is recorded. */
function mountStore(actor, options, scenario) {
    const seen = [];
    const transport = createMockTransport({ scenario });
    const spy = Object.freeze({ ...transport, reference: transport.reference, run: (name, request, who) => { seen.push({ name, request, who }); return transport.run(name, request, who); } });
    const period = reactive({ value: 'sep-nov-2026' });
    let store;
    const Screen = defineComponent({ setup() { store = useCabinetTraffic({ period: () => period.value, ...options }); return () => h('i'); } });
    const Shell = defineComponent({
        setup() { provideActor(actor, fixedClock('2026-12-02')); provideTransport(spy); return () => h(Screen); },
    });
    const vm = new Vue({ render: () => h(Shell) }).$mount();
    return { store, period, traffic: () => seen.filter((s) => s.name === 'traffic'), destroy: () => vm.$destroy() };
}
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); await nextTick(); };

describe('a buyer or seller cabinet (AC-6, AC-26, AC-27)', () => {
    it('a buyer asks for its own period and measure only: no company, side or manager, and gets no concentration', async () => {
        const { store, traffic, destroy } = mountStore(APEX, { side: 'buyer' });
        expect(store.model.value.status.state).toBe('loading');
        await settle();
        expect(traffic().map((t) => t.request)).toEqual([{ period: { from: '2026-09-01', to: '2026-11-30' }, measure: 'money' }]);
        const vm = store.model.value;
        expect(vm.status.state).toBe('ready');
        expect(vm.side).toBe('buyer');
        expect(vm.concentration).toBeNull();
        expect(vm.funnel.rows.map((r) => r.step)).toEqual(['requests', 'bids', 'wins', 'impressions', 'clicks']);
        expect(store.sideOptions).toBeNull();
        expect(store.measureOptions.value.map((o) => o.label)).toEqual(['Your spend', 'Impressions']);
        destroy();
    });

    it('a new seller has no Wins step and the measure switch says "Your revenue"', async () => {
        const { store, destroy } = mountStore(STREAMNEST, { side: 'seller' });
        await settle();
        expect(store.model.value.funnel.rows.map((r) => r.step)).toEqual(['requests', 'bids', 'impressions', 'clicks']);
        expect(store.measureOptions.value.map((o) => o.label)).toEqual(['Your revenue', 'Impressions']);
        destroy();
    });

    it('the measure is asked again, and so is a new period of the cabinet', async () => {
        const { store, period, traffic, destroy } = mountStore(APEX, { side: 'buyer', initial: { measure: 'impressions' } });
        await settle();
        expect(traffic()[0].request.measure).toBe('impressions');
        expect(store.model.value.countries.title).toBe('Impressions by country');
        store.state.measure = 'money';
        await settle();
        expect(store.model.value.countries.title).toBe('Your spend by country');
        period.value = 'last-6-months';
        await settle();
        expect(traffic().length).toBeGreaterThanOrEqual(3);
        destroy();
    });

    it('an error reaches the section, not the page', async () => {
        const { store, destroy } = mountStore(APEX, { side: 'buyer' }, 'error');
        await settle();
        expect(store.model.value.status.state).toBe('error');
        destroy();
    });

    it('country and device names come from the reference lists', async () => {
        const { store, destroy } = mountStore(STREAMNEST, { side: 'seller' });
        await settle();
        expect(store.model.value.countries.rows[0].label).toBe('United Kingdom');
        expect(store.model.value.devices.rows.every((r) => !r.label.startsWith('Other device'))).toBe(true);
        destroy();
    });
});

describe('a company on both sides (AC-7, AC-23)', () => {
    it('opens as a seller, always sends the side, and switches to the buyer side', async () => {
        const { store, traffic, destroy } = mountStore(BRIGHTBID, {});
        await settle();
        expect(store.state.side).toBe('seller');
        expect(store.sideOptions.map((o) => o.label)).toEqual(['As a seller', 'As a buyer']);
        expect(store.model.value.side).toBe('seller');
        store.state.side = 'buyer';
        await settle();
        expect(store.model.value.side).toBe('buyer');
        expect(store.model.value.funnel.rows.map((r) => r.step)).toContain('wins');
        expect(store.measureOptions.value[0].label).toBe('Your spend');
        expect(traffic().map((t) => t.request.side)).toEqual(['seller', 'buyer']);
        expect(traffic().every((t) => t.request.companyId === undefined && t.request.managerId === undefined)).toBe(true);
        destroy();
    });

    it('opens on the side and measure of the URL', async () => {
        const { store, traffic, destroy } = mountStore(BRIGHTBID, { initial: { side: 'buyer', measure: 'impressions' } });
        await settle();
        expect(traffic().map((t) => [t.request.side, t.request.measure])).toEqual([['buyer', 'impressions']]);
        expect(store.model.value.side).toBe('buyer');
        destroy();
    });
});
