/**
 * The persona the demo switcher acts as. Sent as `X-Persona` / `X-Company-Id` on every request; the server decides
 * what it means (and ignores it when the switcher is off). Kept in localStorage so a reload keeps the persona.
 */
const KEY = 'exchange.actor';

/** @typedef {{persona: 'exchange'|'buyer'|'seller', companyId: number|null}} ActorChoice */

/** @type {ActorChoice} */
let current = { persona: 'exchange', companyId: null };

function storage() {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
        return null;
    }
}

export function loadActor() {
    try {
        const saved = JSON.parse(storage()?.getItem(KEY) ?? 'null');
        if (saved && ['exchange', 'buyer', 'seller'].includes(saved.persona)) {
            current = { persona: saved.persona, companyId: saved.companyId ?? null };
        }
    } catch {
        // A broken value is ignored: the default persona stays.
    }
    return getActor();
}

/** @returns {ActorChoice} */
export function getActor() {
    return { ...current };
}

/** @param {ActorChoice} actor */
export function setActor(actor) {
    current = { persona: actor.persona, companyId: actor.persona === 'exchange' ? null : (actor.companyId ?? null) };
    storage()?.setItem(KEY, JSON.stringify(current));
}

/** @returns {Record<string, string>} */
export function actorHeaders() {
    const headers = { 'X-Persona': current.persona };
    if (current.persona !== 'exchange' && current.companyId !== null) {
        headers['X-Company-Id'] = String(current.companyId);
    }
    return headers;
}
