// @vitest-environment jsdom
// Redesign S6 (AC-40–AC-42): Financial overview, Profit by and ARPC on the kit. The data layer keeps the
// parameters in the URL and sends the config's request through the one report client; the screen renders the
// kit filter row, table and charts from the config's view.
import Vue, { defineComponent, h, nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api', () => ({
    getReference: vi.fn(async (name) => {
        if (name === 'managers') {
            return [
                { id: 2, name: 'Ann', account_list_ssp: [1], account_list_dsp: [1], bizdev_list_ssp: [], bizdev_list_dsp: [] },
                { id: 6, name: 'Bob', account_list_ssp: [], account_list_dsp: [], bizdev_list_ssp: [1], bizdev_list_dsp: [1] },
            ];
        }
        if (name === 'dsp-companies' || name === 'ssp-companies') return { data: [{ id: 17, name: 'Apex Demand' }] };
        return [];
    }),
    getMe: vi.fn(),
    getActor: vi.fn(() => ({ persona: 'exchange', companyId: null })),
    setActor: vi.fn(),
    loadActor: vi.fn(),
}));

import { fixedClock, provideActor } from '../src/access/actor.js';
import { useAccessStore } from '../src/access/store.js';
import { provideTransport } from '../src/api/reportClient.js';
import financialOverview from '../src/reports/financialOverview';
import profitBy from '../src/reports/profitBy';
import arpc from '../src/reports/arpc';
import ReportScreen from '../src/reports/ReportScreen.vue';
import { reportError, useConfigReport } from '../src/stores/useConfigReport.js';

Vue.config.productionTip = false;
Vue.config.devtools = false;

const EXCHANGE = { persona: 'exchange', company: null };
const CTX = () => ({ persona: 'exchange', capabilities: ['financial-overview', 'profit-by', 'arpc', 'export'] });

const OVERVIEW_ROWS = [
    { dspCompanyName: 'Apex Demand', dspCompanyStatus: 'active', potentialDsp: 'high', dspSalesManager: 'Bob', dspAccountManager: 'Ann', '2026-11__sspSpend': 80, '2026-11__dspSpend': 100, '2026-11__netProfit': 15, '2026-11__netProfit_percent': 0, sspSpendTotal: 80, dspSpendTotal: 100, profitTotal: 20, netProfitTotal: 15 },
    { dspCompanyName: 'Total', '2026-11__sspSpend': 80, '2026-11__dspSpend': 100, '2026-11__netProfit': 15, sspSpendTotal: 80, dspSpendTotal: 100, profitTotal: 20, netProfitTotal: 15 },
];

/** A transport that records calls and answers every report with `rows`. */
function recordingTransport(rows = OVERVIEW_ROWS, { fail = null } = {}) {
    const calls = [];
    const exports = [];
    return {
        calls,
        exports,
        async run(name, request, actor) {
            calls.push({ name, request, actor });
            if (fail) throw fail;
            return { data: name === 'arpc' && request.dimensions.includes('potential') && !rows.some((r) => 'potential' in r) ? [] : rows };
        },
        async export(name, request, actor, format) {
            exports.push({ name, request, format });
            return { blob: new Blob(['x']), fileName: `${name}.${format}` };
        },
    };
}

function shell(child, transport) {
    return defineComponent({
        setup() {
            provideActor(EXCHANGE, fixedClock('2026-12-02'));
            provideTransport(transport);
            return () => h(child);
        },
    });
}

function mountStore(config, transport, url = {}) {
    let store;
    const Screen = defineComponent({ setup() { store = useConfigReport(config, CTX, url); return () => h('i'); } });
    const vm = new Vue({ pinia: createPinia(), render: () => h(shell(Screen, transport)) }).$mount();
    return { store, destroy: () => vm.$destroy() };
}

const settle = async () => {
    for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
    await nextTick();
};

beforeEach(() => setActivePinia(createPinia()));

describe('useConfigReport: parameters, URL and request (AC-41, AC-42)', () => {
    it.each([[financialOverview], [profitBy], [arpc]])('%#: an old URL restores the parameters and runs the same request right away', async (config) => {
        const first = Object.keys(config.defaults())[0];
        const value = config.name === 'arpc' ? '2026-02' : config.name === 'profit-by' ? 'DSP' : '2026-02-02';
        const query = { [first]: value };
        const transport = recordingTransport();
        const published = [];
        const { store, destroy } = mountStore(config, transport, { query, onQuery: (q) => published.push(q) });
        expect(store.params.value[first]).toBe(value);
        store.open();
        await settle();
        const run = transport.calls.find((call) => call.name === config.name);
        expect(run.request).toEqual(config.buildRequest(store.params.value, CTX(), config.toggles(CTX())));
        expect(run.actor).toEqual(EXCHANGE);
        expect(published.at(-1)[first]).toBe(value);
        expect(store.status.value).toBe('ok');
        destroy();
    });

    it('a URL without parameters runs on the defaults (the last three full months)', async () => {
        const transport = recordingTransport();
        const { store, destroy } = mountStore(financialOverview, transport, { query: {} });
        store.open();
        await settle();
        const runs = transport.calls.filter((c) => c.name === 'financial-overview');
        expect(runs).toHaveLength(1);
        expect(runs[0].request).toEqual(financialOverview.buildRequest(financialOverview.defaults(), CTX(), financialOverview.toggles(CTX())));
        expect(store.status.value).toBe('ok');
        destroy();
    });

    it('a change of side clears the side filters, as the config says', () => {
        const { store, destroy } = mountStore(financialOverview, recordingTransport());
        store.set('company', ['17']);
        store.set('type', 'ssp');
        expect(store.params.value.company).toEqual([]);
        destroy();
    });

    it('exports the request the screen ran, in the chosen format', async () => {
        const transport = recordingTransport();
        const { store, destroy } = mountStore(financialOverview, transport, { query: { dateFrom: '2026-11-01' } });
        globalThis.URL.createObjectURL = vi.fn(() => 'blob:x');
        globalThis.URL.revokeObjectURL = vi.fn();
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        await store.download('csv');
        expect(transport.exports[0]).toEqual({ name: 'financial-overview', format: 'csv', request: store.toggles && financialOverview.buildRequest(store.params.value, CTX(), store.toggles.value) });
        destroy();
    });

    it('a refused request becomes an error with the reasons the API gave', async () => {
        const fail = { status: 422, body: { message: 'Invalid', errors: { dateFrom: ['dateFrom is required'] } } };
        const { store, destroy } = mountStore(financialOverview, recordingTransport([], { fail }));
        await store.run();
        expect(store.status.value).toBe('error');
        expect(store.error.value).toEqual({ status: 422, message: 'This report cannot be run with these parameters.', reasons: ['dateFrom is required'] });
        destroy();
    });

    it('maps transport failures to messages', () => {
        expect(reportError({ status: 0, body: {} }).message).toBe('Cannot reach the API.');
        expect(reportError({ status: 500, body: { message: 'Boom' } }).message).toBe('Boom');
        expect(reportError(null).message).toBe('The report could not be loaded.');
    });

    it('General ARPC: Σ spend / Σ companies per month and priority, from its own request', async () => {
        const rows = [{ dateMonth: '2026-01', potential: 'high', dspSpend: 300, uniqueCompaniesCount: 3 }];
        const { store, destroy } = mountStore(arpc, recordingTransport(rows));
        await store.loadGeneral('account_manager');
        expect(store.general.value).toEqual({ '2026-01_high': 100 });
        destroy();
    });
});

describe('ReportScreen (AC-40)', () => {
    async function mountScreen(config, query, transport = recordingTransport()) {
        const pinia = createPinia();
        setActivePinia(pinia);
        const access = useAccessStore();
        access.me = { persona: 'exchange', company: null, capabilities: CTX().capabilities, personaSwitcherEnabled: true };
        access.loaded = true;
        const Shell = shell(defineComponent({ render: () => h(ReportScreen, { props: { config, query } }) }), transport);
        const wrapper = mount(Shell, { pinia, attachTo: document.body });
        await settle();
        return { wrapper, transport };
    }

    it('Financial overview: kit header with the report marked, filter row, table with a Total row', async () => {
        const { wrapper, transport } = await mountScreen(financialOverview, { dateFrom: '2026-11-01', dateTo: '2026-11-30' });
        expect(wrapper.find('[aria-current="page"]').text()).toBe('Financial overview');
        expect(wrapper.find('form[aria-label="Filters"]').exists()).toBe(true);
        expect(wrapper.findAll('.range').length).toBeGreaterThanOrEqual(1);
        expect(transport.calls.some((c) => c.name === 'financial-overview')).toBe(true);
        // The last table is the report; General ARPC sits above it.
        const table = wrapper.findAll('.dt__table').wrappers.at(-1);
        expect(table.exists()).toBe(true);
        expect(table.find('tbody').text()).toContain('Apex Demand');
        expect(table.find('tfoot').text()).toContain('Total');
        expect(wrapper.text()).toContain('Export Excel');
        wrapper.destroy();
    });

    it('opens with data; Generate runs the request again; charts open on demand', async () => {
        const { wrapper, transport } = await mountScreen(financialOverview, {});
        expect(transport.calls.filter((c) => c.name === 'financial-overview')).toHaveLength(1);
        await wrapper.find('form[aria-label="Filters"]').trigger('submit');
        await settle();
        expect(transport.calls.filter((c) => c.name === 'financial-overview')).toHaveLength(2);
        const toggle = wrapper.findAll('button').filter((b) => b.text() === 'Show charts').at(0);
        await toggle.trigger('click');
        expect(wrapper.find('.trend').exists()).toBe(true);
        expect(wrapper.find('.share').exists()).toBe(true);
        wrapper.destroy();
    });

    it('an error shows the alert with Try again, and Try again runs the request again', async () => {
        const fail = { status: 500, body: { message: 'Server error' } };
        const { wrapper, transport } = await mountScreen(profitBy, { side: 'DSP' }, recordingTransport([], { fail }));
        expect(wrapper.find('[role="alert"]').text()).toContain('Server error');
        const before = transport.calls.length;
        await wrapper.findAll('button').filter((b) => b.text() === 'Try again').at(0).trigger('click');
        await settle();
        expect(transport.calls.length).toBe(before + 1);
        wrapper.destroy();
    });

    it('ARPC: no export, no column settings, the General ARPC card above the filtered one', async () => {
        const { wrapper } = await mountScreen(arpc, { from: '2026-11', to: '2026-11' });
        expect(wrapper.text()).toContain('General ARPC');
        expect(wrapper.text()).toContain('Filtered ARPC');
        expect(wrapper.text()).not.toContain('Export Excel');
        expect(wrapper.text()).not.toContain('Columns');
        wrapper.destroy();
    });
});
