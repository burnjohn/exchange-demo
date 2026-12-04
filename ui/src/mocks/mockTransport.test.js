import { describe, expect, it } from 'vitest';
import { FIXTURES, fixture } from './fixtures/index.js';
import { createMockTransport, SCENARIOS } from './mockTransport.js';

/** The actor the report client sends for a fixture (a both-sided cabinet runs as one side). */
function callerOf(f) {
    if (f.actor.persona !== 'both') return f.actor;
    return { persona: f.caseId.endsWith('-sold') || f.caseId.endsWith('-seller') ? 'seller' : 'buyer', company: f.actor.company, cabinet: 'both' };
}
const run = (t, f, request = f.request, actor = callerOf(f)) => t.run(f.report, request, actor);
const EXCHANGE = { persona: 'exchange', company: null };
const APEX = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };

describe('mock transport: fixture pick (spec AC-9, AC-15)', () => {
    it('answers every fixture request with its response, as a copy', async () => {
        const t = createMockTransport();
        for (const f of FIXTURES) await expect(run(t, f), f.file).resolves.toEqual(f.response);
        const f = fixture('exchange-totals');
        (await run(t, f)).data[0].netProfit = 'changed';
        expect(f.response.data[0].netProfit).toBe('268400.00');
    });

    it('matches by report, actor and request: key order and empty values do not matter', async () => {
        const f = fixture('exchange-totals');
        const reordered = Object.fromEntries(Object.entries(f.request).reverse());
        await expect(run(createMockTransport(), f, { ...reordered, filters: [], orderField: null })).resolves.toEqual(f.response);
    });

    it('another company never gets a fixture made for Apex Demand', async () => {
        const f = fixture('buyer-apex-totals');
        await expect(run(createMockTransport(), f, f.request, { persona: 'buyer', company: { id: 3, name: 'Falcon Programmatic' } }))
            .rejects.toMatchObject({ status: 404 });
    });

    it('a request without a fixture is a 404 that names the request', async () => {
        const f = fixture('exchange-totals');
        await expect(run(createMockTransport(), f, { ...f.request, dateFrom: '2025-01-01' }, EXCHANGE))
            .rejects.toMatchObject({ status: 404, body: { message: expect.stringContaining('2025-01-01') } });
    });

    it('a metric filter is applied to the unfiltered fixture ("Show loss-making" off)', async () => {
        const f = fixture('exchange-companies');
        const page = await run(createMockTransport(), f, { ...f.request, filters: [{ name: 'netProfit', operator: '>', value: 0 }] });
        const names = page.data.map((r) => r.companyName);
        expect(names).not.toContain('Lumen Apps');
        expect(names).not.toContain('Glide Media Buying');
        expect(page.total).toBe(page.data.length);
        expect(page.total).toBeLessThan(f.response.total);
    });
});

describe('mock transport: persona rules of the server (spec AC-9)', () => {
    const apexTotals = fixture('buyer-apex-totals');

    it('buyer or seller asking for an exchange-only report gets 403', async () => {
        const t = createMockTransport();
        await expect(t.run('profit-by', apexTotals.request, APEX)).rejects.toMatchObject({ status: 403 });
        await expect(t.run('arpc', apexTotals.request, { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } }))
            .rejects.toMatchObject({ status: 403 });
    });

    it('buyer asking for a metric, dimension or filter outside its set gets 422 with the field path', async () => {
        const t = createMockTransport();
        const ex = fixture('exchange-totals');
        await expect(t.run('by-company', ex.request, APEX)).rejects.toMatchObject({
            status: 422, body: { errors: { 'metrics.1': [expect.stringContaining('sspSpend')], 'metrics.5': [expect.any(String)] } },
        });
        await expect(t.run('by-company', fixture('exchange-companies').request, APEX))
            .rejects.toMatchObject({ status: 422, body: { errors: { 'dimensions.0': [expect.stringContaining('companyId')] } } });
        await expect(t.run('by-company', { ...apexTotals.request, filters: [{ name: 'netProfit', operator: '>', value: 0 }] }, APEX))
            .rejects.toMatchObject({ status: 422, body: { errors: { 'filters.0.name': [expect.any(String)] } } });
    });

    it('seller asking for the buyer side gets 422', async () => {
        await expect(createMockTransport().run('by-company', apexTotals.request, { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } }))
            .rejects.toMatchObject({ status: 422 });
    });

    it('no actor, a UI-only persona or a buyer without a company is 401', async () => {
        const t = createMockTransport();
        await expect(t.run('by-company', apexTotals.request, undefined)).rejects.toMatchObject({ status: 401 });
        await expect(t.run('by-company', apexTotals.request, { persona: 'both', company: APEX.company })).rejects.toMatchObject({ status: 401 });
        await expect(t.run('by-company', apexTotals.request, { persona: 'buyer', company: null })).rejects.toMatchObject({ status: 401 });
    });
});

describe('mock transport: scenarios (spec AC-14)', () => {
    const totals = fixture('exchange-totals');
    const months = fixture('exchange-months');

    it('knows the scenarios and refuses others', () => {
        expect(SCENARIOS).toEqual(['ready', 'loading', 'empty', 'no-data', 'error']);
        expect(() => createMockTransport({ scenario: 'forbidden' })).toThrow(/Unknown scenario/);
    });

    it('loading never resolves', async () => {
        const settled = await Promise.race([run(createMockTransport({ scenario: 'loading' }), totals).then(() => 'settled'),
            new Promise((r) => setTimeout(() => r('pending'), 30))]);
        expect(settled).toBe('pending');
    });

    it('error rejects with 500', async () => {
        await expect(run(createMockTransport({ scenario: 'error' }), totals)).rejects.toEqual({ status: 500, body: { message: 'Server Error' } });
    });

    it('no-data empties every answer; empty keeps the history (date dimension only) and empties the rest', async () => {
        const noData = createMockTransport({ scenario: 'no-data' });
        await expect(run(noData, months)).resolves.toMatchObject({ data: [], total: 0 });
        const empty = createMockTransport({ scenario: 'empty' });
        await expect(run(empty, totals)).resolves.toMatchObject({ data: [], total: 0 });
        await expect(run(empty, fixture('exchange-companies'))).resolves.toMatchObject({ data: [], total: 0 });
        await expect(run(empty, months)).resolves.toEqual(months.response);
        await expect(run(empty, fixture('exchange-sparklines'))).resolves.toMatchObject({ data: [] });
        await expect(run(empty, fixture('exchange-by-period-month', 2))).resolves.toEqual(fixture('exchange-by-period-month', 2).response);
        await expect(run(empty, fixture('exchange-by-period-month', 1))).resolves.toMatchObject({ data: [] });
    });

    it('scenarios keep the persona rules: a buyer still gets 422 for exchange metrics when empty', async () => {
        await expect(createMockTransport({ scenario: 'empty' }).run('by-company', totals.request, APEX)).rejects.toMatchObject({ status: 422 });
    });
});

describe('mock transport: What changed and the week, filter and both-sided rules', () => {
    const changes = fixture('changes-all');
    const t = createMockTransport();

    it('company-changes is exchange only: 403 for a buyer and a seller, not 422', async () => {
        await expect(t.run('company-changes', changes.request, APEX)).rejects.toMatchObject({ status: 403 });
        await expect(t.run('company-changes', changes.request, { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } }))
            .rejects.toMatchObject({ status: 403 });
    });

    it('a kind is answered from the same request without it: items of the kind, counts of all kinds', async () => {
        const page = await t.run('company-changes', { ...changes.request, kind: 'dropped' }, EXCHANGE);
        expect(page.items.length).toBe(changes.response.counts.dropped);
        expect(page.items.every((i) => i.kind === 'dropped')).toBe(true);
        expect(page.counts).toEqual(changes.response.counts);
        await expect(t.run('company-changes', { ...changes.request, kind: 'dropped', manager: 1 }, EXCHANGE)).resolves.toMatchObject({
            items: fixture('changes-manager').response.items.filter((i) => i.kind === 'dropped'),
        });
    });

    it('an unknown period is a 404 that names the request', async () => {
        await expect(t.run('company-changes', { ...changes.request, period: { from: '2020-01-01', to: '2020-03-31' } }, EXCHANGE))
            .rejects.toMatchObject({ status: 404, body: { message: expect.stringContaining('2020-01-01') } });
    });

    it('scenarios: empty lists nothing and keeps the previous period; no-data says it has no data; error and loading as ever', async () => {
        const empty = await createMockTransport({ scenario: 'empty' }).run('company-changes', changes.request, EXCHANGE);
        expect(empty.items).toEqual([]);
        expect(Object.values(empty.counts)).toEqual([0, 0, 0, 0, 0]);
        expect(empty.previousPeriod).toEqual(changes.response.previousPeriod);
        const none = await createMockTransport({ scenario: 'no-data' }).run('company-changes', changes.request, EXCHANGE);
        expect(none.previousPeriod).toEqual({ ...changes.response.previousPeriod, hasData: false });
        await expect(createMockTransport({ scenario: 'error' }).run('company-changes', changes.request, EXCHANGE)).rejects.toMatchObject({ status: 500 });
    });

    it('the loss-making filter leaves a Total as it is and filters a company list', async () => {
        const totals = fixture('exchange-by-period-month', 2);
        const filter = [{ name: 'netProfit', operator: '>', value: 0 }];
        await expect(t.run('by-company', { ...totals.request, filters: filter }, EXCHANGE)).resolves.toEqual(totals.response);
        const plain = fixture('exchange-by-period-month', 1);
        const page = await t.run('by-company', { ...plain.request, filters: filter }, EXCHANGE);
        expect(page).toEqual(fixture('exchange-by-period-filtered', 1).response);
    });

    it('a week request is history: it stays in the empty scenario', async () => {
        const week = fixture('exchange-by-period-week', 1);
        await expect(run(createMockTransport({ scenario: 'empty' }), week)).resolves.toEqual(week.response);
    });

    it('a both-sided company may ask netBoughtSold as buyer and as seller; a buyer-only company may not', async () => {
        const net = fixture('both-brightbid-net', 1);
        const brightbid = { persona: 'buyer', cabinet: 'both', company: net.actor.company };
        await expect(t.run('by-company', net.request, brightbid)).resolves.toEqual(net.response);
        await expect(t.run('by-company', net.request, { ...brightbid, persona: 'seller' })).resolves.toEqual(net.response);
        await expect(t.run('by-company', net.request, APEX)).rejects.toMatchObject({
            status: 422, body: { errors: { 'metrics.0': [expect.stringContaining('netBoughtSold')] } },
        });
    });
});

describe('mock transport: traffic (spec AC-24, AC-26)', () => {
    const t = createMockTransport();
    const apex = fixture('traffic-buyer-apex', 1);
    const stream = fixture('traffic-seller-streamnest', 1);
    const STREAMNEST = { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } };
    const BRIGHTBID = { persona: 'seller', cabinet: 'both', company: { id: 2, name: 'BrightBid' } };

    it('is open to a buyer and a seller, each with its own fixture', async () => {
        await expect(t.run('traffic', apex.request, APEX)).resolves.toEqual(apex.response);
        await expect(t.run('traffic', stream.request, STREAMNEST)).resolves.toEqual(stream.response);
    });

    it('a buyer or seller that sends companyId, managerId or side gets 422 and no data; so does a one-sided company with a side', async () => {
        for (const extra of [{ companyId: 3 }, { managerId: 1 }, { side: 'buyer' }, { companyId: 3, side: 'buyer' }]) {
            await expect(t.run('traffic', { ...apex.request, ...extra }, APEX)).rejects.toMatchObject({ status: 422 });
        }
        await expect(t.run('traffic', { ...stream.request, side: 'seller' }, STREAMNEST)).rejects.toMatchObject({
            status: 422, body: { errors: { side: [expect.any(String)] } },
        });
    });

    it('a company on both sides sends side, and only side', async () => {
        const seller = fixture('traffic-both-brightbid-seller', 1);
        await expect(t.run('traffic', seller.request, BRIGHTBID)).resolves.toEqual(seller.response);
        await expect(t.run('traffic', { ...seller.request, managerId: 1 }, BRIGHTBID)).rejects.toMatchObject({ status: 422 });
        await expect(t.run('traffic', { ...seller.request, companyId: 3 }, BRIGHTBID)).rejects.toMatchObject({ status: 422 });
    });

    it('the exchange sends companyId and side together; one without the other is 422', async () => {
        const company = fixture('traffic-exchange-company', 1);
        await expect(t.run('traffic', company.request, EXCHANGE)).resolves.toEqual(company.response);
        const { side, ...noSide } = company.request;
        expect(side).toBe('buyer');
        await expect(t.run('traffic', noSide, EXCHANGE)).rejects.toMatchObject({ status: 422 });
        await expect(t.run('traffic', { period: company.request.period, measure: 'money', side: 'buyer' }, EXCHANGE)).rejects.toMatchObject({ status: 422 });
    });

    it('scenarios: empty and no-data zero the counts and lists, loading and error as ever', async () => {
        const exchange = fixture('traffic-exchange', 1);
        for (const scenario of ['empty', 'no-data']) {
            const r = await createMockTransport({ scenario }).run('traffic', exchange.request, EXCHANGE);
            expect(r.funnel.every((s) => s.count === 0 && s.previous === 0)).toBe(true);
            expect([r.total, r.previousTotal, r.countries.length, r.devices.length, r.other]).toEqual([0, 0, 0, 0, null]);
            expect(r.heatmap.values.flat().every((v) => v === 0)).toBe(true);
            expect(r.heatmap.daysPerWeekday).toEqual(exchange.response.heatmap.daysPerWeekday);
            expect(r.concentration).toEqual(exchange.response.concentration);
        }
        await expect(createMockTransport({ scenario: 'error' }).run('traffic', exchange.request, EXCHANGE)).rejects.toMatchObject({ status: 500 });
    });

    it('a request without a fixture is a 404; the device-types list answers as a call', async () => {
        await expect(t.run('traffic', { ...fixture('traffic-exchange', 1).request, measure: 'impressions', managerId: 9 }, EXCHANGE))
            .rejects.toMatchObject({ status: 404 });
        await expect(t.run('reference/device-types', {}, EXCHANGE)).resolves.toHaveLength(7);
    });
});
