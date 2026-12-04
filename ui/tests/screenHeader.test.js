// Traffic spec AC-2: the exchange header lists "Traffic" after "ARPC" and marks it current on that screen only.
import { describe, expect, it } from 'vitest';
import { exchangeHeader } from '../src/reports/screenHeader';

const EXCHANGE = { persona: 'exchange', company: null };
const APEX = { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } };

describe('AC-2: the exchange nav', () => {
    it('lists Traffic after ARPC', () => {
        expect(exchangeHeader(EXCHANGE).nav.map((n) => n.label)).toEqual(['Financial report', 'Financial overview', 'Profit by', 'ARPC', 'Traffic']);
        expect(exchangeHeader(EXCHANGE).nav.at(-1).to).toBe('/finance/financialreport/traffic');
    });

    it('marks it current on the Traffic screen, and nothing else', () => {
        const nav = exchangeHeader(EXCHANGE, 'traffic').nav;
        expect(nav.filter((n) => n.current).map((n) => n.label)).toEqual(['Traffic']);
        expect(exchangeHeader(EXCHANGE, 'arpc').nav.find((n) => n.label === 'Traffic').current).toBe(false);
    });

    it('a buyer on the exchange screen sees its own cabinet link, not the exchange nav', () => {
        expect(exchangeHeader(APEX, 'traffic').nav.map((n) => n.label)).toEqual(['My purchases']);
    });
});
