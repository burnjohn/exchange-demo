// Header of a report screen, from the actor the data layer was given (spec AC-15): screens take no persona
// props. The exchange gets its report nav; a buyer, seller or both-sided company that lands on an exchange screen
// (forbidden state) sees its own persona and company, with a link to its cabinet.
import { CABINET_ROUTES } from '../stores/cabinets.js';
import { CABINET_LABEL, PERSONA_LABEL } from '../stores/mapping.js';

const EXCHANGE_NAV = (current) => Object.freeze([
    { label: 'Financial report', to: '/finance/financialreport/by-company', current: current === 'report' },
    { label: 'Financial overview', to: '/finance/financialreport', current: current === 'financial-overview' },
    { label: 'Profit by', to: '/finance/financialreport/profit-by', current: current === 'profit-by' },
    { label: 'ARPC', to: '/finance/financialreport/arpc', current: current === 'arpc' },
    { label: 'Traffic', to: '/finance/financialreport/traffic', current: current === 'traffic' },
]);

/**
 * AppHeader props of an exchange screen opened by `actor`.
 * @param {'report' | 'changes' | 'financial-overview' | 'profit-by' | 'arpc' | 'traffic'} [current] the nav item to mark: What changed
 *   is reached from Totals, not from the nav; the next three are the S6 reports, Traffic the traffic charts
 */
export function exchangeHeader(actor, current = 'report') {
    if (actor.persona === 'exchange') return { persona: 'exchange', personaLabel: PERSONA_LABEL.exchange, company: null, nav: EXCHANGE_NAV(current) };
    return {
        persona: actor.persona,
        personaLabel: PERSONA_LABEL[actor.persona],
        company: actor.company ? actor.company.name : null,
        nav: [{ label: CABINET_LABEL[actor.persona], to: CABINET_ROUTES[actor.persona], current: false }],
    };
}

/** Link of "Go to {cabinet}" for the forbidden state. */
export const cabinetHrefOf = (actor) => CABINET_ROUTES[actor.persona] || '#';

/** 'Jun–Aug 2026' → 'Jun–Aug', 'Dec 2025–May 2026' → 'Dec–May', for column headers ("Δ vs Jun–Aug"). */
export const withoutYear = (label) => String(label || '').replace(/\s*\d{4}/g, '').trim();
