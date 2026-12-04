// Traffic fixtures (spec 2026-12-03-traffic-charts-v2): AC-8, AC-16, AC-17, AC-18, AC-24, AC-26, AC-27 as the shapes the
// fixtures must have. The screens' unit tests and stories rely on these invariants.
import { describe, expect, it } from 'vitest';
import { FUNNEL_STEPS, TRAFFIC_COUNTRY_ROWS, trafficFieldsFor } from '../../src/api/contract.js';
import { FIXTURES, fixture } from '../../src/mocks/fixtures/index.js';
import { cents, company, one } from './helpers.js';

const traffic = FIXTURES.filter((f) => f.report === 'traffic');
const sum = (list, key = 'value') => list.reduce((s, x) => s + x[key], 0);
const weekdays = (from, to) => {
    const out = [0, 0, 0, 0, 0, 0, 0];
    for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86400000) out[(new Date(t).getUTCDay() + 6) % 7] += 1;
    return out;
};
/** Every key of a value, recursively. */
const keysOf = (value) => (Array.isArray(value) ? value.flatMap(keysOf)
    : value && typeof value === 'object' ? Object.entries(value).flatMap(([k, v]) => [k, ...keysOf(v)]) : []);

describe('traffic fixtures: the cases exist', () => {
    it('every case of the plan has its fixture, and the money and impressions variants of the main ones', () => {
        const ids = new Set(traffic.map((f) => f.caseId));
        expect([...ids].sort()).toEqual([
            'traffic-both-brightbid-buyer', 'traffic-both-brightbid-seller', 'traffic-buyer-apex', 'traffic-empty', 'traffic-exchange',
            'traffic-exchange-company', 'traffic-exchange-manager', 'traffic-loss-hour', 'traffic-many-countries', 'traffic-partial',
            'traffic-seller-streamnest',
        ]);
        for (const id of ['traffic-exchange', 'traffic-exchange-company', 'traffic-exchange-manager', 'traffic-buyer-apex',
            'traffic-seller-streamnest', 'traffic-both-brightbid-seller', 'traffic-both-brightbid-buyer']) {
            expect(fixture(id, 1).request.measure).toBe('money');
            expect(fixture(id, 2).request.measure).toBe('impressions');
        }
    });
});

describe('every traffic fixture', () => {
    for (const f of traffic) {
        const r = f.response;

        it(`${f.file}: bars add up to the total (AC-17), the heatmap too, and the previous period likewise`, () => {
            expect(sum(r.countries) + (r.other ? r.other.value : 0), 'countries + other').toBe(r.total);
            expect(sum(r.devices), 'devices').toBe(r.total);
            expect(r.heatmap.values.flat().reduce((s, v) => s + v, 0), 'heatmap').toBe(r.total);
            expect(sum(r.countries, 'previous') + (r.other ? r.other.previous : 0), 'previous countries + other').toBe(r.previousTotal);
            expect(sum(r.devices, 'previous'), 'previous devices').toBe(r.previousTotal);
        });

        it(`${f.file}: at most ${TRAFFIC_COUNTRY_ROWS} countries, "Other" only beyond them, devices ranked, 7 x 24 heatmap`, () => {
            expect(r.countries.length).toBeLessThanOrEqual(TRAFFIC_COUNTRY_ROWS);
            if (r.other) {
                expect(r.countries).toHaveLength(TRAFFIC_COUNTRY_ROWS);
                expect(r.other.count).toBeGreaterThan(1);
            }
            for (const list of [r.countries, r.devices]) {
                expect(list.map((x) => x.value)).toEqual(list.map((x) => x.value).sort((a, b) => b - a));
            }
            for (const c of r.countries) expect(c.code).toMatch(/^[A-Z]{3}$/);
            for (const d of r.devices) expect(Number.isInteger(d.code) && d.code >= 1 && d.code <= 7).toBe(true);
            expect(r.heatmap.values).toHaveLength(7);
            for (const row of r.heatmap.values) expect(row).toHaveLength(24);
            expect(r.heatmap.daysPerWeekday).toEqual(weekdays(r.period.from, r.period.to));
        });

        it(`${f.file}: the funnel is the side's steps and never grows from step to step (AC-8)`, () => {
            expect(r.funnel.map((s) => s.step)).toEqual(FUNNEL_STEPS[r.side]);
            for (const key of ['count', 'previous']) {
                const values = r.funnel.map((s) => s[key]);
                expect(values, key).toEqual([...values].sort((a, b) => b - a));
            }
            const impressions = r.funnel.find((s) => s.step === 'impressions');
            expect(f.request.measure === 'impressions' ? r.total : impressions.count).toBe(impressions.count);
        });

        it(`${f.file}: the previous period is before the period; "hasData" follows the previous counts (AC-10)`, () => {
            expect(r.previousPeriod.to < r.period.from).toBe(true);
            expect(r.previousPeriod.hasData).toBe(r.funnel.some((s) => s.previous > 0));
        });
    }
});

describe('access: scope and withheld numbers (AC-26, AC-27)', () => {
    const cabinets = traffic.filter((f) => f.actor.persona !== 'exchange');
    const exchange = traffic.filter((f) => f.actor.persona === 'exchange');

    it('a buyer, seller and both-sided cabinet send only the fields of their persona; a company on both sides adds side', () => {
        expect(cabinets.length).toBeGreaterThan(0);
        for (const f of cabinets) {
            const bothSided = f.actor.persona === 'both';
            const persona = bothSided ? f.response.side : f.actor.persona;
            const allowed = trafficFieldsFor(persona, bothSided ? ['buyer', 'seller'] : [persona]);
            expect(Object.keys(f.request).every((k) => allowed.includes(k)), f.file).toBe(true);
            expect('side' in f.request, f.file).toBe(bothSided);
            expect(f.request.side ?? f.actor.persona, f.file).toBe(f.response.side);
        }
    });

    it('the exchange sends companyId and side together, or neither; a manager alone is allowed', () => {
        for (const f of exchange) {
            expect('companyId' in f.request, f.file).toBe('side' in f.request);
            if ('companyId' in f.request) expect(f.response.side, f.file).toBe(f.request.side);
            else expect(f.response.side, f.file).toBe('exchange');
        }
    });

    it('concentration is in the exchange responses only; the key is absent, not null, elsewhere', () => {
        for (const f of cabinets) expect('concentration' in f.response, f.file).toBe(false);
        for (const f of exchange) expect(f.response.concentration, f.file).toBeDefined();
    });

    it('a buyer or seller response has no net profit, margin, concentration, company or other-side key at any depth', () => {
        const withheld = ['netProfit', 'profit', 'margin', 'concentration', 'top5Buyers', 'top5BuyerShare', 'top5SellerShare',
            'companyId', 'name', 'managerId', 'sspSpend', 'dspSpend', 'share', 'accountManager'];
        for (const f of cabinets) {
            const keys = keysOf(f.response);
            expect(keys.filter((k) => withheld.includes(k)), f.file).toEqual([]);
        }
    });

    it('a seller never has a Wins step; a buyer and the exchange do', () => {
        for (const f of traffic) {
            const steps = f.response.funnel.map((s) => s.step);
            expect(steps.includes('wins'), f.file).toBe(f.response.side !== 'seller');
        }
        expect(traffic.some((f) => f.actor.persona === 'seller')).toBe(true);
    });
});

describe('numbers agree with the by-company fixtures', () => {
    it('the exchange total is the Total net profit; a company side is its row; a cabinet is its own spend or revenue', () => {
        expect(cents(fixture('traffic-exchange', 1).response.total)).toBe(cents(one('exchange-totals').netProfit));
        expect(cents(fixture('traffic-exchange', 1).response.previousTotal)).toBe(cents(one('exchange-totals').netProfitComparison));
        const apex = company('Apex Demand');
        expect(cents(fixture('traffic-exchange-company', 1).response.total)).toBe(cents(apex.netProfit));
        expect(cents(fixture('traffic-buyer-apex', 1).response.total)).toBe(cents(apex.dspSpend));
        expect(cents(fixture('traffic-buyer-apex', 1).response.previousTotal)).toBe(cents(apex.dspSpendComparison));
        expect(cents(fixture('traffic-seller-streamnest', 1).response.total)).toBe(cents(company('StreamNest TV').sspSpend));
        const bright = company('BrightBid');
        expect(cents(fixture('traffic-both-brightbid-seller', 1).response.total)).toBe(cents(bright.sspSpend));
        expect(cents(fixture('traffic-both-brightbid-buyer', 1).response.total)).toBe(cents(bright.dspSpend));
    });

    it('a cabinet\'s impressions are the cabinet\'s own (Apex Demand, StreamNest TV)', () => {
        expect(fixture('traffic-buyer-apex', 2).response.total).toBe(Number(one('buyer-apex-totals').impressions));
        expect(fixture('traffic-seller-streamnest', 2).response.total).toBe(Number(one('seller-streamnest-totals').impressions));
    });

    it('the monthly margin is the by-company margin of the month (AC-21)', () => {
        const months = one('exchange-months');
        const { months: points } = fixture('traffic-exchange', 1).response.concentration;
        expect(points).toHaveLength(12);
        for (const p of points) {
            const bought = Number(months[`${p.month}__dspSpend`]);
            const sold = Number(months[`${p.month}__sspSpend`]);
            expect(p.margin, p.month).toBeCloseTo(((bought - sold) / bought) * 100, 2);
        }
    });
});

describe('concentration (AC-20, AC-22)', () => {
    it('12 months ending with the period\'s last month, the 5 largest buyers of the last full month by id on ties', () => {
        for (const f of traffic.filter((x) => x.response.concentration)) {
            const { months, top5BuyersMonth, top5Buyers } = f.response.concentration;
            expect(months, f.file).toHaveLength(12);
            expect(months[11].month, f.file).toBe(f.response.period.to.slice(0, 7));
            for (const p of months) {
                expect(p.top5BuyerShare).toBeLessThanOrEqual(100);
                expect(p.top5SellerShare).toBeLessThanOrEqual(100);
            }
            expect(top5BuyersMonth).toBe('2026-11');
            expect(top5Buyers).toHaveLength(5);
            expect(new Set(top5Buyers.map((c) => c.companyId)).size).toBe(5);
        }
    });

    it('the exchange-wide card does not move with the company or the manager selected (AC-4)', () => {
        const all = fixture('traffic-exchange', 1).response.concentration;
        expect(fixture('traffic-exchange-company', 1).response.concentration).toEqual(all);
        expect(fixture('traffic-exchange-manager', 1).response.concentration).toEqual(all);
    });
});

describe('states (AC-24, AC-10)', () => {
    it('empty: Kiwi Local as a seller has nothing, in every count, and a heatmap of zeros', () => {
        const f = fixture('traffic-empty');
        expect(f.request).toMatchObject({ companyId: 114, side: 'seller' });
        expect(f.response.funnel.every((s) => s.count === 0 && s.previous === 0)).toBe(true);
        expect(f.response.total).toBe(0);
        expect(f.response.countries).toEqual([]);
        expect(f.response.devices).toEqual([]);
        expect(f.response.heatmap.values.flat().every((v) => v === 0)).toBe(true);
        expect(f.response.previousPeriod.hasData).toBe(false);
    });

    it('partial: Dec 1–3 and Dec 1–2, previous cut to the same days, weekdays outside have 0 days', () => {
        const three = fixture('traffic-partial', 1).response;
        expect(three.partial).toEqual({ from: '2026-12-01', to: '2026-12-03', days: 3 });
        expect(three.previousPeriod).toMatchObject({ from: '2026-11-01', to: '2026-11-03' });
        expect(three.heatmap.daysPerWeekday).toEqual([0, 1, 1, 1, 0, 0, 0]);
        expect(three.heatmap.values[0].every((v) => v === 0)).toBe(true);
        const two = fixture('traffic-partial', 2).response;
        expect(two.partial).toEqual({ from: '2026-12-01', to: '2026-12-02', days: 2 });
        expect(two.heatmap.daysPerWeekday).toEqual([0, 1, 1, 0, 0, 0, 0]);
        expect(two.total).toBe(cents(one('exchange-partial-month').netProfit) / 100);
        expect(fixture('traffic-exchange', 1).response.partial).toBeNull();
    });

    it('a new seller has no previous period: every previous count is 0 and hasData is false', () => {
        const r = fixture('traffic-seller-streamnest', 1).response;
        expect(r.previousPeriod.hasData).toBe(false);
        expect(r.funnel.every((s) => s.previous === 0)).toBe(true);
        expect(r.previousTotal).toBe(0);
        expect(sum(r.countries, 'previous') + sum(r.devices, 'previous')).toBe(0);
    });

    it('loss hour: exactly one net-profit cell is below 0 and the cells still add up to the total', () => {
        const r = fixture('traffic-loss-hour').response;
        const cells = r.heatmap.values.flat();
        expect(cells.filter((v) => v < 0)).toHaveLength(1);
        expect(r.heatmap.values[6][5]).toBeLessThan(0);
        expect(r.total).toBeGreaterThan(0);
        expect(r.heatmap.daysPerWeekday).toEqual([13, 13, 13, 13, 13, 13, 13]); // Sep 1 – Nov 30 2026: 91 days
        for (const f of traffic.filter((x) => x.caseId !== 'traffic-loss-hour')) {
            expect(f.response.heatmap.values.flat().every((v) => v >= 0), f.file).toBe(true);
        }
    });

    it('many countries: the 8 largest and an "Other" of 23', () => {
        const r = fixture('traffic-many-countries').response;
        expect(r.countries).toHaveLength(8);
        expect(r.other.count).toBe(23);
        expect(r.other.value).toBeGreaterThan(0);
        expect(r.heatmap.daysPerWeekday).toEqual([27, 26, 26, 26, 26, 26, 26]); // Jun 1 – Nov 30 2026: 183 days, 27 Mondays
    });

    it('a funnel with a zero step exists, so the "—" of AC-9 has a fixture', () => {
        expect(fixture('traffic-empty').response.funnel.some((s) => s.count === 0)).toBe(true);
    });
});

describe('device types (AC-18)', () => {
    it('the reference list has the OpenRTB 2.5 names, by integer code', () => {
        const f = fixture('reference-device-types');
        expect(f.report).toBe('reference/device-types');
        expect(f.response).toEqual([
            { code: 1, name: 'Mobile / tablet' }, { code: 2, name: 'Desktop' }, { code: 3, name: 'Connected TV' }, { code: 4, name: 'Phone' },
            { code: 5, name: 'Tablet' }, { code: 6, name: 'Connected device' }, { code: 7, name: 'Set-top box' },
        ]);
    });

    it('every device code of a fixture has a name', () => {
        const codes = new Set(fixture('reference-device-types').response.map((d) => d.code));
        for (const f of traffic) for (const d of f.response.devices) expect(codes.has(d.code), `${f.file} ${d.code}`).toBe(true);
    });
});
