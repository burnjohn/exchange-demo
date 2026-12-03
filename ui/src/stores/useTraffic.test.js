// @vitest-environment jsdom
// Traffic store (spec 2026-12-03-traffic-charts-v2 AC-1 … AC-4, AC-6, AC-7, AC-24, AC-26, AC-27): the requests are the ones the
// fixtures answer (a wrong one is a 404), the view model carries the four cards, and a cabinet never gets the exchange's card.
import Vue, { defineComponent, h, nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { fixedClock, provideActor } from '../access/actor.js';
import { createReportClient, provideTransport } from '../api/reportClient.js';
import { createMockTransport } from '../mocks/mockTransport.js';
import { useReferenceStore } from './reference.js';
import { companyOptions, loadTraffic, loadTrafficLabels, resolveTrafficPeriod, trafficCall, trafficFilters, trafficPeriodOptions } from './traffic.js';
import { useTraffic } from './useTraffic.js';

Vue.config.productionTip = false;
Vue.config.devtools = false;

const today = '2026-12-02';
const EXCHANGE = { persona: 'exchange', company: null };
const APEX = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };
const STREAMNEST = { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } };
const BRIGHTBID = { persona: 'both', company: { id: 2, name: 'BrightBid' } };
const client = (actor, scenario, spy) => {
    const transport = createMockTransport({ scenario });
    return createReportClient(spy ? { run: (...args) => { spy.push(args); return transport.run(...args); } } : transport, () => actor);
};
/** Country and device names through the reference store, from the mock's `reference(name)` (the app uses `getReference`). */
const labelsOf = (scenario) => {
    setActivePinia(createPinia());
    const transport = createMockTransport({ scenario });
    const reference = useReferenceStore();
    return () => loadTrafficLabels(reference, (name) => transport.reference(name));
};
const load = (actor, filters, extra = {}, scenario, spy) => loadTraffic(client(actor, scenario, spy), { actor, today, filters: trafficFilters(today, filters), labels: labelsOf(), ...extra });

describe('the Traffic request of each actor (AC-3, AC-23, AC-26)', () => {
    const range = { from: '2026-09-01', to: '2026-11-30' };
    const call = (actor, filters, side) => trafficCall(actor, range, { measure: 'money', company: '', managerId: null, side, ...filters });

    it('the exchange sends a company and its side together, and the account manager', () => {
        expect(call(EXCHANGE, {}).request).toEqual({ period: range, measure: 'money' });
        expect(call(EXCHANGE, { company: '1:buyer' }).request).toEqual({ period: range, measure: 'money', companyId: 1, side: 'buyer' });
        expect(call(EXCHANGE, { managerId: 1, measure: 'impressions' }).request).toEqual({ period: range, measure: 'impressions', managerId: 1 });
        expect(call(EXCHANGE, { company: '1:nowhere' }).request).toEqual({ period: range, measure: 'money' });
    });

    it('a buyer or seller sends the period and the measure only, whatever the filters say', () => {
        expect(call(APEX, { company: '1:buyer', managerId: 1 }).request).toEqual({ period: range, measure: 'money' });
        expect(call(STREAMNEST, { company: '1:buyer', managerId: 1 }, 'buyer')).toEqual({ request: { period: range, measure: 'money' } });
    });

    it('a company on both sides always says which side it reads, seller first, and runs as that side', () => {
        expect(call(BRIGHTBID, {})).toEqual({ request: { period: range, measure: 'money', side: 'seller' }, options: { as: 'seller' } });
        expect(call(BRIGHTBID, {}, 'buyer')).toEqual({ request: { period: range, measure: 'money', side: 'buyer' }, options: { as: 'buyer' } });
    });
});

describe('periods of Traffic', () => {
    it('offers the month so far beside the usual ones; it runs from the first day to today', () => {
        expect(trafficPeriodOptions(today).map((p) => p.label)).toEqual(['Sep–Nov 2026', 'Last 6 months', 'Year to date', 'December so far']);
        expect(resolveTrafficPeriod('this-month', today)).toMatchObject({ from: '2026-12-01', to: '2026-12-02', label: 'December so far' });
        expect(resolveTrafficPeriod('sep-nov-2026', today)).toMatchObject({ from: '2026-09-01', to: '2026-11-30' });
    });

    it('a period the screen does not offer falls back to the default', () => {
        expect(trafficFilters(today, { period: 'last-century' }).period).toBe('sep-nov-2026');
    });
});

describe('the whole exchange (AC-1, AC-8 … AC-20)', () => {
    it('has the four cards: funnel, heatmap, countries and devices, margin and concentration', async () => {
        const vm = await load(EXCHANGE, {});
        expect(vm.status).toEqual({ state: 'ready', periodLabel: 'Sep–Nov 2026' });
        expect(vm.side).toBe('exchange');
        expect(vm.funnel.rows.map((r) => r.label)).toEqual(['Requests', 'Bids', 'Wins', 'Impressions', 'Clicks']);
        expect(vm.funnel.lead).toBe('Each step against the one before it. Change against Jun–Aug 2026.');
        expect(vm.funnel.rows[2].rateText).toBe('48.1%');
        expect(vm.heatmap.rows).toHaveLength(7);
        expect(vm.heatmap.title).toBe('Net profit by hour and weekday');
        expect(vm.countries.lead).toBe('8 largest, the rest in Other. Bars add up to $268.4K.');
        expect(vm.countries.rows.at(-1).label).toBe('Other (6 countries)');
        expect(vm.devices.rows.map((r) => r.label)).toEqual(['Connected TV', 'Phone', 'Desktop', 'Mobile / tablet']);
        expect(vm.concentration.title).toBe('Margin and concentration, Dec 2025 – Nov 2026');
        expect(vm.concentration.lead).toContain('Whole exchange');
        expect(vm.partialNote).toBe('');
        expect(vm.empty).toBe(false);
    });

    it('impressions: the lead says impressions', async () => {
        const vm = await load(EXCHANGE, { measure: 'impressions' });
        expect(vm.countries.lead).toBe('8 largest, the rest in Other. Bars add up to 547M impressions.');
        expect(vm.heatmap.title).toBe('Impressions by hour and weekday');
    });

    it('a company\'s side: the funnel is the buyer\'s, the labels are about "it", the 12 months stay exchange-wide (AC-4)', async () => {
        const companies = [{ value: '1:buyer', label: 'Apex Demand · as a buyer', name: 'Apex Demand' }];
        const vm = await load(EXCHANGE, { company: '1:buyer' }, { companies });
        expect(vm.side).toBe('buyer');
        expect(vm.funnel.rows.map((r) => r.label)).toEqual(['Bid requests sent to it', 'Its bids', 'Wins', 'Impressions', 'Clicks']);
        expect(vm.funnel.sentence).toMatch(/^Apex Demand wins 47\.2% of its bids/);
        expect(vm.funnel.tone).toBe('bought');
        expect(vm.concentration.lead).toContain('whatever company or account manager is picked above');
    });

    it('an account manager: the exchange funnel of that manager\'s accounts', async () => {
        const vm = await load(EXCHANGE, { managerId: 1 });
        expect(vm.side).toBe('exchange');
        expect(vm.funnel.rows).toHaveLength(5);
    });

    it('a new seller: the changes read New and the lead says there is nothing to compare with (AC-10)', async () => {
        const vm = await load({ persona: 'seller', company: STREAMNEST.company }, {});
        expect(vm.hasPrevious).toBe(false);
        expect(vm.funnel.rows.map((r) => r.change.text)).toEqual(['New', 'New', 'New', 'New']);
        expect(vm.funnel.lead).toBe('Each step against the one before it. Nothing to compare with in Jun–Aug 2026.');
    });

    it('the month so far is partial: it names its days (AC-24)', async () => {
        const vm = await load(EXCHANGE, { period: 'this-month' });
        expect(vm.partialNote).toBe('Dec so far: Dec 1–2. Changes compare the same 2 days of the previous period (Nov 1–2).');
        expect(vm.periodLabel).toBe('Dec 1–2');
    });

    it('nothing in the period is the empty state with its sentence (AC-24)', async () => {
        const companies = [{ value: '114:seller', label: 'Kiwi Local · as a seller', name: 'Kiwi Local' }];
        const vm = await load(EXCHANGE, { company: '114:seller' }, { companies });
        expect(vm.empty).toBe(true);
        expect(vm.emptyText).toBe('No traffic in Sep–Nov 2026 for Kiwi Local as a seller.');
    });

    it('a loss-making hour is in the grid (AC-14)', async () => {
        const vm = await load(EXCHANGE, { company: '106:seller' });
        expect(vm.heatmap.hasLoss).toBe(true);
        expect(vm.heatmap.rows[6].cells[5].loss).toBe(true);
    });

    it('device and country names come from the reference lists, for every actor (AC-18, AC-19)', async () => {
        for (const actor of [EXCHANGE, APEX, STREAMNEST, BRIGHTBID]) {
            const vm = await load(actor, {});
            expect(vm.devices.rows.every((r) => !r.label.startsWith('Other device')), actor.persona).toBe(true);
            expect(vm.countries.rows.map((r) => r.label), actor.persona).not.toContain('USA');
        }
        const exchange = await load(EXCHANGE, {});
        expect(exchange.devices.rows[0].label).toBe('Connected TV');
        expect(exchange.countries.rows[0].label).toBe('United States');
    });

    it('labels fall back when a reference list fails: devices "Other device (n)", countries the code, and the failure is not remembered (AC-18, AC-19)', async () => {
        setActivePinia(createPinia());
        const reference = useReferenceStore();
        const failing = () => loadTrafficLabels(reference, () => Promise.reject(new Error('down')));
        const vm = await loadTraffic(client(EXCHANGE), { actor: EXCHANGE, today, filters: trafficFilters(today, {}), labels: failing });
        expect(vm.devices.rows[0].label).toMatch(/^Other device \(\d\)$/);
        expect(vm.countries.rows[0].label).toBe('USA');
        const retry = vi.fn((name) => createMockTransport().reference(name));
        await loadTrafficLabels(reference, retry);
        expect(retry).toHaveBeenCalledTimes(2);
    });

    it('without a labels reader the fallback labels show', async () => {
        const vm = await loadTraffic(client(EXCHANGE), { actor: EXCHANGE, today, filters: trafficFilters(today, {}) });
        expect(vm.countries.rows[0].label).toBe('USA');
    });

    it('errors reach the screen (AC-24)', async () => {
        await expect(load(EXCHANGE, {}, {}, 'error')).rejects.toMatchObject({ status: 500 });
    });
});

describe('cabinets (AC-6, AC-7, AC-26, AC-27)', () => {
    it('a buyer: its own funnel with Wins, its spend, never the exchange card', async () => {
        const spy = [];
        const vm = await load(APEX, {}, {}, undefined, spy);
        expect(vm.side).toBe('buyer');
        expect(vm.funnel.rows.map((r) => r.label)).toEqual(['Bid requests sent to you', 'Your bids', 'Wins', 'Impressions', 'Clicks']);
        expect(vm.heatmap.title).toBe('Your spend by hour and weekday');
        expect(vm.concentration).toBeNull();
        expect(spy.find(([name]) => name === 'traffic')[1]).toEqual({ period: { from: '2026-09-01', to: '2026-11-30' }, measure: 'money' });
    });

    it('a new seller: four steps, no Wins, "New", its revenue', async () => {
        const vm = await load(STREAMNEST, {});
        expect(vm.funnel.rows.map((r) => r.step)).toEqual(['requests', 'bids', 'impressions', 'clicks']);
        expect(vm.heatmap.title).toBe('Your revenue by hour and weekday');
        expect(vm.concentration).toBeNull();
        expect(vm.emptyText).toBe('No traffic in Sep–Nov 2026.');
    });

    it('the view model of a cabinet holds nothing of the exchange, even when a response carried it (AC-27)', async () => {
        const transport = createMockTransport();
        const rich = await transport.run('traffic', { period: { from: '2026-09-01', to: '2026-11-30' }, measure: 'money' }, EXCHANGE);
        const spoofed = { run: async (name, request, actor) => (name === 'traffic' ? { ...(await transport.run(name, request, actor)), concentration: rich.concentration } : transport.run(name, request, actor)) };
        const vm = await loadTraffic(createReportClient(spoofed, () => APEX), { actor: APEX, today, filters: trafficFilters(today, {}) });
        expect(vm.concentration).toBeNull();
        expect(JSON.stringify(vm)).not.toMatch(/margin|top5|Top 5/i);
    });

    it('a company on both sides sends its side every time: seller first, then buyer, each from its own fixture', async () => {
        const spy = [];
        const seller = await load(BRIGHTBID, {}, {}, undefined, spy);
        const buyer = await loadTraffic(client(BRIGHTBID, undefined, spy), { actor: BRIGHTBID, today, filters: trafficFilters(today, {}), side: 'buyer' });
        expect(seller.side).toBe('seller');
        expect(buyer.side).toBe('buyer');
        expect(spy.filter(([name]) => name === 'traffic').map(([, request]) => request.side)).toEqual(['seller', 'buyer']);
        expect(seller.emptyText).toBe('No traffic in Sep–Nov 2026 as a seller.');
    });
});

describe('company options (AC-3)', () => {
    it('lists a company on both sides twice, ordered by name, buyer first', () => {
        const options = companyOptions([
            { companyId: 2, companyName: 'BrightBid', companySides: 'buyer,seller' },
            { companyId: 1, companyName: 'Apex Demand', companySides: 'buyer' },
            { companyId: 104, companyName: 'StreamNest TV', companySides: 'seller' },
        ]);
        expect(options.map((o) => [o.value, o.label])).toEqual([
            ['1:buyer', 'Apex Demand · as a buyer'], ['2:buyer', 'BrightBid · as a buyer'], ['2:seller', 'BrightBid · as a seller'], ['104:seller', 'StreamNest TV · as a seller'],
        ]);
    });

    it('leaves out company-less accounts: no "null:buyer" option', () => {
        const options = companyOptions([
            { companyId: null, companyName: 'Orphan account', companySides: 'buyer' },
            { companyId: 1, companyName: 'Apex Demand', companySides: 'buyer' },
        ]);
        expect(options.map((o) => o.value)).toEqual(['1:buyer']);
    });
});

/** Mounts `useTraffic` under a data layer. */
function mountStore(actor, initial, scenario) {
    let store;
    const Screen = defineComponent({ setup() { store = useTraffic(initial); return () => h('i'); } });
    const Shell = defineComponent({
        setup() { provideActor(actor, fixedClock(today)); provideTransport(createMockTransport({ scenario })); return () => h(Screen); },
    });
    const vm = new Vue({ render: () => h(Shell) }).$mount();
    return { store, destroy: () => vm.$destroy() };
}
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); await nextTick(); };

describe('useTraffic (AC-24)', () => {
    it('loading, then ready; the company list arrives with a company on both sides listed twice', async () => {
        const { store, destroy } = mountStore(EXCHANGE, {});
        expect(store.model.value.status.state).toBe('loading');
        await settle();
        expect(store.model.value.status.state).toBe('ready');
        const labels = store.companyOptions().map((o) => o.label);
        expect(labels[0]).toBe('All companies');
        expect(labels).toContain('BrightBid · as a buyer');
        expect(labels).toContain('BrightBid · as a seller');
        destroy();
    });

    it('changing a filter asks again; the last good data stays until the answer is in', async () => {
        const { store, destroy } = mountStore(EXCHANGE, {});
        await settle();
        store.filters.measure = 'impressions';
        await nextTick();
        expect(store.model.value.status.refreshing).toBe(true);
        await settle();
        expect(store.model.value.countries.title).toBe('Impressions by country');
        destroy();
    });

    it('a picked company from the URL is named in the empty sentence even before the list is read', async () => {
        const { store, destroy } = mountStore(EXCHANGE, { company: '114:seller' });
        await settle();
        expect(store.model.value.empty).toBe(true);
        expect(store.model.value.emptyText).toBe('No traffic in Sep–Nov 2026 for Company 114 as a seller.');
        expect(store.companyOptions().map((o) => o.value)).toContain('114:seller');
        destroy();
    });

    for (const [name, actor] of [['buyer', APEX], ['seller', STREAMNEST], ['both', BRIGHTBID]]) {
        it(`${name} opening the exchange screen is forbidden (AC-26)`, async () => {
            const { store, destroy } = mountStore(actor, {});
            await settle();
            expect(store.model.value.status.state).toBe('forbidden');
            destroy();
        });
    }

    for (const [scenario, state] of [['loading', 'loading'], ['error', 'error']]) {
        it(`scenario ${scenario} → ${state}`, async () => {
            const { store, destroy } = mountStore(EXCHANGE, {}, scenario);
            await settle();
            expect(store.model.value.status.state).toBe(state);
            destroy();
        });
    }
});
