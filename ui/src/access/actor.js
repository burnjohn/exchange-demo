// The current actor (persona + company) and the clock, provided once by the app shell or by the Storybook
// `withDataLayer` decorator and injected by the stores (spec AC-15). Screens never take a persona prop.
import { inject, provide } from 'vue';

/** @typedef {import('../api/contract.js').Actor} Actor */
/** @typedef {{ now: () => Date }} Clock */

const UI_PERSONAS = Object.freeze(['exchange', 'buyer', 'seller', 'both']);

export const ACTOR_KEY = Symbol('report-ui.actor');
export const CLOCK_KEY = Symbol('report-ui.clock');

/** The real clock. */
export const systemClock = Object.freeze({ now: () => new Date() });

/**
 * A clock stuck at one day (stories and tests: "today" = 2026-12-02 keeps "Dec so far" stable).
 * @param {string} isoDate 'YYYY-MM-DD'
 * @returns {Clock}
 */
export function fixedClock(isoDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) throw new Error(`fixedClock: expected YYYY-MM-DD, got ${isoDate}`);
    const at = Date.parse(`${isoDate}T12:00:00Z`);
    return Object.freeze({ now: () => new Date(at) });
}

/** 'YYYY-MM-DD' of the clock's today, in UTC (report dates are calendar days, not instants). */
export function todayOf(clock) {
    return clock.now().toISOString().slice(0, 10);
}

/**
 * Checks and freezes an actor. Exchange has no company; every other persona needs one.
 * @param {Actor} actor
 * @returns {Readonly<Actor>}
 */
export function makeActor(actor) {
    if (!actor || !UI_PERSONAS.includes(actor.persona)) {
        throw new Error(`Unknown persona: ${actor && actor.persona}`);
    }
    if (actor.persona === 'exchange') return Object.freeze({ persona: 'exchange', company: null });
    const company = actor.company;
    if (!company || !Number.isInteger(company.id) || company.id <= 0 || typeof company.name !== 'string') {
        throw new Error(`Persona ${actor.persona} needs a company { id, name }`);
    }
    return Object.freeze({ persona: actor.persona, company: Object.freeze({ id: company.id, name: company.name }) });
}

/** Provides the actor and the clock to every descendant. Call inside `setup()`. */
export function provideActor(actor, clock = systemClock) {
    provide(ACTOR_KEY, makeActor(actor));
    provide(CLOCK_KEY, clock);
}

/** The injected actor. Throws when nothing provided one: a screen outside the data layer is a bug. */
export function useActor() {
    const actor = inject(ACTOR_KEY, null);
    if (!actor) throw new Error('No actor provided: wrap the screen in the app shell or the withDataLayer decorator');
    return actor;
}

/** The injected clock, or the system clock. */
export function useClock() {
    return inject(CLOCK_KEY, systemClock);
}
