// Header of a report screen, from the actor the data layer was given (spec AC-15): screens take no persona
// props. The exchange gets its report nav; a buyer, seller or both-sided company that lands on an exchange screen
// (forbidden state) sees its own persona and company, with a link to its cabinet.
import { CABINET_ROUTES } from '../stores/cabinets.js';
import { CABINET_LABEL, PERSONA_LABEL } from '../stores/mapping.js';

const EXCHANGE_NAV = Object.freeze([
    { label: 'Financial report', to: '#financial-report', current: true },
    { label: 'Profit by', to: '#profit-by', current: false },
    { label: 'ARPC', to: '#arpc', current: false },
]);

/** AppHeader props of an exchange screen opened by `actor`. */
export function exchangeHeader(actor) {
    if (actor.persona === 'exchange') return { persona: 'exchange', personaLabel: PERSONA_LABEL.exchange, company: null, nav: EXCHANGE_NAV };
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
