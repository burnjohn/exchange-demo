import { describe, expect, it } from 'vitest';
import { PATHS, homePath, redirectFor } from '../src/personaRoutes';

const actors = {
    exchange: { persona: 'exchange', company: null },
    buyer: { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } },
    seller: { persona: 'seller', company: { id: 9, name: 'StreamNest TV' } },
    both: { persona: 'both', company: { id: 2, name: 'BrightBid' } },
};

describe('AC-26, AC-32: routes per persona', () => {
    it('sends each persona to its own home', () => {
        expect(Object.fromEntries(Object.entries(actors).map(([k, a]) => [k, homePath(a)]))).toEqual({
            exchange: '/finance/financialreport/by-company', buyer: '/cabinet/purchases', seller: '/cabinet/sales', both: '/cabinet',
        });
        expect(redirectFor('/', actors.buyer)).toBe(PATHS.BUYER);
        expect(redirectFor('/nowhere', actors.exchange)).toBe(PATHS.EXCHANGE);
        expect(redirectFor(PATHS.EXCHANGE, actors.exchange)).toBeNull();
    });

    it('lets the exchange open the report, What changed, Traffic and the old reports, but no cabinet', () => {
        expect(redirectFor(PATHS.CHANGES, actors.exchange)).toBeNull();
        expect(redirectFor(PATHS.TRAFFIC, actors.exchange)).toBeNull();
        expect(redirectFor('/finance/financialreport/profit-by', actors.exchange)).toBeNull();
        expect(redirectFor(PATHS.BUYER, actors.exchange)).toBe(PATHS.EXCHANGE);
        expect(redirectFor(PATHS.BOTH, actors.exchange)).toBe(PATHS.EXCHANGE);
    });

    it('keeps a cabinet persona on its cabinets; a both-sided company has all three', () => {
        expect(redirectFor(PATHS.BUYER, actors.buyer)).toBeNull();
        expect(redirectFor(PATHS.SELLER, actors.buyer)).toBe(PATHS.BUYER);
        expect(redirectFor(PATHS.BOTH, actors.seller)).toBe(PATHS.SELLER);
        for (const path of [PATHS.BOTH, PATHS.BUYER, PATHS.SELLER]) expect(redirectFor(path, actors.both)).toBeNull();
    });

    it('does not move a cabinet persona off an exchange URL: the screen shows the forbidden state with a link to its cabinet', () => {
        for (const actor of [actors.buyer, actors.seller, actors.both]) {
            expect(redirectFor(PATHS.EXCHANGE, actor)).toBeNull();
            expect(redirectFor(PATHS.CHANGES, actor)).toBeNull();
            expect(redirectFor(PATHS.TRAFFIC, actor)).toBeNull(); // traffic AC-1: the screen is the exchange's, the others see its forbidden state
        }
    });

    it('Traffic has its own path, outside the old report configs (traffic AC-1)', () => {
        expect(PATHS.TRAFFIC).toBe('/finance/financialreport/traffic');
    });

    it('sends a cabinet persona from an old report page home, and decides nothing without an actor', () => {
        expect(redirectFor('/finance/financialreport/arpc', actors.seller)).toBe(PATHS.SELLER);
        expect(redirectFor('/finance/financialreport', actors.both)).toBe(PATHS.BOTH);
        expect(redirectFor(PATHS.BUYER, null)).toBeNull();
    });
});
