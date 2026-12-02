/**
 * Report parameters live in the URL, so a report can be shared by link and survives a reload.
 *
 * State values are strings, numbers, booleans or arrays of those. A value equal to its default is left out of the
 * URL; a key missing from the URL gets its default back. Arrays travel as repeated keys (`?company=A&company=B`),
 * which keeps commas inside names safe.
 */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const empty = (value) => value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

/**
 * @param {Record<string, any>} state
 * @param {Record<string, any>} defaults
 * @returns {Record<string, string|string[]>} a vue-router query object
 */
export function stateToQuery(state, defaults) {
    const query = {};
    Object.keys(defaults).forEach((key) => {
        const value = state[key];
        if (empty(value) || same(value, defaults[key])) {
            return;
        }
        query[key] = Array.isArray(value) ? value.map(String) : String(value);
    });
    return query;
}

/**
 * @param {Record<string, any>} query  vue-router `$route.query`
 * @param {Record<string, any>} defaults
 * @returns {Record<string, any>} a full state: every key of `defaults`, taken from the query when valid
 */
export function queryToState(query, defaults) {
    const state = {};
    Object.keys(defaults).forEach((key) => {
        const fallback = defaults[key];
        const raw = query?.[key];
        if (raw === undefined || raw === null) {
            state[key] = Array.isArray(fallback) ? [...fallback] : fallback;
        } else if (Array.isArray(fallback)) {
            state[key] = [].concat(raw).filter((item) => item !== null).map(String);
        } else if (typeof fallback === 'number') {
            const number = Number(Array.isArray(raw) ? raw[0] : raw);
            state[key] = Number.isFinite(number) ? number : fallback;
        } else if (typeof fallback === 'boolean') {
            state[key] = (Array.isArray(raw) ? raw[0] : raw) === 'true';
        } else {
            state[key] = String(Array.isArray(raw) ? raw[0] : raw);
        }
    });
    return state;
}

/** A report URL that carries any parameter is a shared link: its result is shown without pressing Generate. */
export function hasParams(query, defaults) {
    return Object.keys(defaults).some((key) => query?.[key] !== undefined);
}
