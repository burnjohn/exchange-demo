import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

const me = {
    exchange: { persona: 'exchange', company: null, capabilities: ['financial-overview', 'profit-by', 'arpc', 'by-company', 'export', 'company-links'], personaSwitcherEnabled: true },
    buyer: { persona: 'buyer', company: { id: 1, name: 'Apex Demand', sides: ['buyer'] }, capabilities: ['financial-overview', 'export'], personaSwitcherEnabled: true },
};
let actor = { persona: 'exchange', companyId: null };

vi.mock('@/api', () => ({
    getMe: vi.fn(async () => (actor.persona === 'buyer' ? me.buyer : me.exchange)),
    getReference: vi.fn(async (name) => ({ data: [{ id: 1, name: name === 'dsp-companies' ? 'Apex Demand' : 'BlueOrbit Media' }] })),
    loadActor: vi.fn(() => actor),
    getActor: vi.fn(() => actor),
    setActor: vi.fn((next) => { actor = next; }),
}));

import { getMe, setActor } from '@/api';
import { useAccessStore } from '../src/access/store';
import { useReferenceStore } from '../src/stores/reference';
import { visibleReports } from '../src/reports';

describe('AC18: persona switcher and capabilities', () => {
    beforeEach(() => { setActivePinia(createPinia()); actor = { persona: 'exchange', companyId: null }; vi.clearAllMocks(); });

    it('loads the current persona and the switcher flag from /me', async () => {
        const access = useAccessStore();
        await access.load();
        expect(access.persona).toBe('exchange');
        expect(access.switcherEnabled).toBe(true);
        expect(access.me.company).toBeNull();
    });

    it('lists buyers and sellers for the switcher', async () => {
        const access = useAccessStore();
        await access.load();
        expect(access.choices.buyers).toEqual([{ id: 1, name: 'Apex Demand' }]);
        expect(access.choices.sellers).toEqual([{ id: 1, name: 'BlueOrbit Media' }]);
    });

    it('switches persona: sends the choice to the API layer, forgets persona-bound lists and shows the company', async () => {
        const access = useAccessStore();
        const reference = useReferenceStore();
        await access.load();
        reference.data = { managers: [{ id: 1 }] };

        await access.switchTo('buyer', 1);

        expect(setActor).toHaveBeenCalledWith({ persona: 'buyer', companyId: 1 });
        expect(getMe).toHaveBeenCalledTimes(2);
        expect(access.persona).toBe('buyer');
        expect(access.me.company).toEqual({ id: 1, name: 'Apex Demand', sides: ['buyer'] });
        expect(reference.list('managers')).toEqual([]);
    });

    it('hides what the capabilities do not offer (the server still enforces it)', async () => {
        const access = useAccessStore();
        await access.switchTo('buyer', 1);
        expect(access.can('export')).toBe(true);
        expect(access.can('company-links')).toBe(false);
        expect(visibleReports(access.capabilities).map((report) => report.name)).toEqual(['financial-overview']);
        expect(access.context).toEqual({ persona: 'buyer', capabilities: me.buyer.capabilities });
    });

    it('gives the data layer one actor: exchange has no company, a company with both sides is `both`', async () => {
        const access = useAccessStore();
        expect(access.actor).toBeNull();
        await access.load();
        expect(access.actor).toEqual({ persona: 'exchange', company: null });
        await access.switchTo('buyer', 1);
        expect(access.actor).toEqual({ persona: 'buyer', company: { id: 1, name: 'Apex Demand' } });
        access.me = { ...me.buyer, company: { id: 1, name: 'BrightBid', sides: ['buyer', 'seller'] } };
        expect(access.actor).toEqual({ persona: 'both', company: { id: 1, name: 'BrightBid' } });
    });

    it('keeps an error when there is no persona (401) instead of throwing', async () => {
        getMe.mockRejectedValueOnce(Object.assign(new Error('x'), { apiError: { status: 401, message: 'Unauthenticated.', errors: {} } }));
        const access = useAccessStore();
        await access.load();
        expect(access.loaded).toBe(true);
        expect(access.me).toBeNull();
        expect(access.error.status).toBe(401);
        expect(access.capabilities).toEqual([]);
    });
});

describe('traffic AC-6, AC-27: a cabinet view model never holds the exchange card', () => {
    it('has no concentration or margin, even when the response carried them', async () => {
        const { createMockTransport } = await import('../src/mocks/mockTransport');
        const { trafficModel } = await import('../src/stores/traffic');
        const transport = createMockTransport();
        const request = { period: { from: '2026-09-01', to: '2026-11-30' }, measure: 'money' };
        const exchange = await transport.run('traffic', request, { persona: 'exchange', company: null });
        const own = await transport.run('traffic', request, { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } });
        const labels = { countries: new Map(), devices: new Map() };
        for (const actor of [{ persona: 'buyer', company: { id: 1, name: 'Apex Demand' } }, { persona: 'both', company: { id: 2, name: 'BrightBid' } }]) {
            const model = trafficModel({ ...own, concentration: exchange.concentration }, { actor, measure: 'money', labels });
            expect(model.concentration, actor.persona).toBeNull();
            expect(JSON.stringify(model), actor.persona).not.toMatch(/margin|top ?5/i);
        }
    });
});
