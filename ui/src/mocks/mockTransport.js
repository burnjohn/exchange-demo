// Mock Transport: answers a report call from the contract fixtures, as the real API would (spec AC-9, AC-15).
// Used only by the Storybook decorators and tests. Screen states come from a scenario given to the transport
// (spec AC-14), never from screen props:
//   'ready' (default)  the fixture of the call
//   'loading'          never resolves
//   'empty'            `data: []` for every call but the history ones (only the date dimension): filters match
//                      nothing in the period, the 12 months and the period columns stay
//   'no-data'          `data: []` for every call (no statistics at all for the period)
//   'error'            rejects with 500
// Persona rules of the server (redesign spec *Contracts*): buyer and seller get 403 for an exchange-only report
// (`company-changes` included) and 422 for a dimension, metric or filter outside their allowed set (a both-sided
// cabinet may also ask `netBoughtSold`); an unknown actor is 401.
// `traffic` is open to every persona: a buyer or seller that sends companyId, managerId or a side it does not own
// (a one-sided company sends none) gets 422; the exchange sends companyId and side together. The scenarios `empty`
// and `no-data` zero every count, list and cell of it; `reference/device-types` answers like a report call.
// Two readings of the contract: a `netProfit` filter does not touch a request without the `companyId` dimension
// (the Total ignores the loss-making filter), and a `company-changes` request with a `kind` is answered from the
// fixture of the same request without it (items of that kind, counts of all kinds).
import { DIMENSIONS, METRICS, REPORTS, allowedFor, trafficFieldsFor } from '../api/contract.js';
import { COUNTRIES } from './countries.js';
import { FIXTURES } from './fixtures/index.js';

export const SCENARIOS = Object.freeze(['ready', 'loading', 'empty', 'no-data', 'error']);

/** Reports of the OpenAPI `ReportName` enum that only the exchange may run. */
export const EXCHANGE_ONLY_REPORTS = Object.freeze(['financial-overview', 'profit-by', 'arpc', 'platform-statistics', REPORTS.COMPANY_CHANGES]);

const API_PERSONAS = ['exchange', 'buyer', 'seller'];
const METRIC_NAMES = Object.values(METRICS);
const clone = (value) => JSON.parse(JSON.stringify(value));

/** Request without empty values, keys sorted: two requests asking the same thing compare equal. */
function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') {
        return Object.keys(value).sort().reduce((out, key) => {
            const v = value[key];
            if (v === undefined || v === null || (key === 'filters' && Array.isArray(v) && v.length === 0)) return out;
            out[key] = canonical(v);
            return out;
        }, {});
    }
    return value;
}
const same = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

function sameActor(fixtureActor, actor) {
    const persona = actor.cabinet || actor.persona;
    const id = (a) => (a.company ? a.company.id : null);
    return fixtureActor.persona === persona && id(fixtureActor) === id(actor);
}

const COMPARE = {
    '=': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '<=': (a, b) => a <= b,
    '>': (a, b) => a > b, '>=': (a, b) => a >= b,
};

/** 422 body for names the persona may not ask for, or null. */
function personaViolations(persona, request, sides) {
    const allowed = allowedFor(persona, sides);
    const errors = {};
    (request.dimensions || []).forEach((d, i) => {
        if (!allowed.dimensions.includes(d)) errors[`dimensions.${i}`] = [`The dimension ${d} is not available for ${persona}.`];
    });
    (request.metrics || []).forEach((m, i) => {
        if (!allowed.metrics.includes(m)) errors[`metrics.${i}`] = [`The metric ${m} is not available for ${persona}.`];
    });
    (request.filters || []).forEach((f, i) => {
        if (!allowed.filters.includes(f.name)) {
            errors[`filters.${i}.name`] = [`The filter ${f.name} is not available for ${persona}.`];
        }
    });
    return Object.keys(errors).length ? { message: 'The given data was invalid.', errors } : null;
}

/**
 * 422 body for a traffic request the persona may not send, or null: a buyer or seller sends `period` and `measure`
 * only (a both-sided company also `side`); the exchange sends `companyId` and `side` together, or neither.
 */
function trafficViolations(actor, request) {
    const errors = {};
    if (actor.persona === 'exchange') {
        if (('companyId' in request) !== ('side' in request)) errors[('companyId' in request) ? 'side' : 'companyId'] = ['companyId and side go together.'];
    } else {
        const sides = actor.cabinet === 'both' ? ['buyer', 'seller'] : [actor.persona];
        const allowed = trafficFieldsFor(actor.persona, sides);
        for (const key of Object.keys(request)) {
            if (!allowed.includes(key)) errors[key] = [`The field ${key} is not available for ${actor.persona}.`];
        }
    }
    return Object.keys(errors).length ? { message: 'The given data was invalid.', errors } : null;
}

/** A traffic answer with nothing in it, for the scenarios `empty` and `no-data`; the concentration card stays. */
function emptyTraffic(response) {
    return {
        ...response,
        previousPeriod: { ...response.previousPeriod, hasData: false },
        funnel: response.funnel.map((s) => ({ ...s, count: 0, previous: 0 })),
        heatmap: { ...response.heatmap, values: response.heatmap.values.map((row) => row.map(() => 0)) },
        countries: [], other: null, devices: [], total: 0, previousTotal: 0,
    };
}

function findChanges(candidates, request) {
    const exact = candidates.find((f) => same(f.request, request));
    if (exact) return clone(exact.response);
    if (!request.kind) return null;
    const { kind, ...rest } = request;
    const base = candidates.find((f) => same(f.request, rest));
    return base ? { ...clone(base.response), items: base.response.items.filter((item) => item.kind === kind) } : null;
}

/** `company-changes` answered for the scenarios: nothing listed; `no-data` also has no previous period. */
function emptyChanges(response, hasData) {
    const counts = Object.fromEntries(Object.keys(response.counts).map((kind) => [kind, 0]));
    return { ...response, previousPeriod: { ...response.previousPeriod, hasData }, counts, items: [] };
}

function find(fixtures, name, request, actor) {
    const candidates = fixtures.filter((f) => f.report === name && sameActor(f.actor, actor));
    if (name === REPORTS.COMPANY_CHANGES) return findChanges(candidates, request);
    const exact = candidates.find((f) => same(f.request, request));
    if (exact) return clone(exact.response);
    // A metric filter (e.g. "Show loss-making" off → netProfit > 0) is applied to the unfiltered fixture.
    const metricFilters = (request.filters || []).filter((f) => METRIC_NAMES.includes(f.name) && COMPARE[f.operator]);
    if (!metricFilters.length) return null;
    const rest = (request.filters || []).filter((f) => !metricFilters.includes(f));
    const base = candidates.find((f) => same(f.request, { ...request, filters: rest }));
    if (!base) return null;
    const response = clone(base.response);
    // The Total is not a list of companies: the loss-making filter leaves it as it is.
    if (!(request.dimensions || []).includes(DIMENSIONS.COMPANY_ID)) return response;
    response.data = response.data.filter((row) => metricFilters.every((f) => COMPARE[f.operator](Number(row[f.name]), Number(f.value))));
    return withRows(response, response.data);
}

function withRows(response, data) {
    return { ...response, data, from: data.length ? 1 : null, to: data.length || null, total: data.length };
}

/**
 * @param {{ scenario?: string, fixtures?: ReadonlyArray<object> }} [options]
 * @returns {import('../api/contract.js').Transport}
 */
export function createMockTransport({ scenario = 'ready', fixtures = FIXTURES } = {}) {
    if (!SCENARIOS.includes(scenario)) throw new Error(`Unknown scenario: ${scenario} (${SCENARIOS.join(', ')})`);
    return Object.freeze({
        scenario,
        /**
         * `GET /reference/{name}` for the lists the Traffic charts label with (`countries`, `device-types`): the same for every
         * actor and scenario but `loading` (never answers) and `error` (rejects, so the labels fall back). The HTTP transport
         * has no such method: the app reads a reference list with `getReference`, never through a report call.
         */
        reference(name) {
            if (scenario === 'loading') return new Promise(() => {});
            if (scenario === 'error') return Promise.reject({ status: 500, body: { message: 'Server Error' } });
            if (name === 'countries') return Promise.resolve(clone(COUNTRIES));
            const list = fixtures.find((f) => f.report === `reference/${name}`);
            return list ? Promise.resolve(clone(list.response)) : Promise.reject({ status: 404, body: { message: `No reference list ${name}` } });
        },
        run(name, request, actor) {
            if (scenario === 'loading') return new Promise(() => {});
            if (scenario === 'error') return Promise.reject({ status: 500, body: { message: 'Server Error' } });
            if (!actor || !API_PERSONAS.includes(actor.persona) || (actor.persona !== 'exchange' && !actor.company)) {
                return Promise.reject({ status: 401, body: { message: 'Unauthenticated.' } });
            }
            if (actor.persona !== 'exchange') {
                if (EXCHANGE_ONLY_REPORTS.includes(name)) {
                    return Promise.reject({ status: 403, body: { message: `The report ${name} is not available for ${actor.persona}.` } });
                }
                const invalid = name === REPORTS.TRAFFIC ? trafficViolations(actor, request) : personaViolations(actor.persona, request, actor.cabinet === 'both' ? ['buyer', 'seller'] : [actor.persona]);
                if (invalid) return Promise.reject({ status: 422, body: invalid });
            } else if (name === REPORTS.TRAFFIC) {
                const invalid = trafficViolations(actor, request);
                if (invalid) return Promise.reject({ status: 422, body: invalid });
            }
            const response = find(fixtures, name, request, actor);
            if (!response) {
                return Promise.reject({ status: 404, body: { message: `No fixture for ${name} as ${actor.cabinet || actor.persona}${actor.company ? ` ${actor.company.id}` : ''}: ${JSON.stringify(canonical(request))}` } });
            }
            if (name === REPORTS.TRAFFIC) {
                return Promise.resolve(scenario === 'empty' || scenario === 'no-data' ? emptyTraffic(response) : response);
            }
            if (name.startsWith('reference/')) return Promise.resolve(scenario === 'empty' || scenario === 'no-data' ? [] : response);
            if (name === REPORTS.COMPANY_CHANGES) {
                if (scenario === 'no-data') return Promise.resolve(emptyChanges(response, false));
                return Promise.resolve(scenario === 'empty' ? emptyChanges(response, response.previousPeriod.hasData) : response);
            }
            if (scenario === 'no-data') return Promise.resolve(withRows(response, []));
            const periods = [DIMENSIONS.DATE_MONTH, DIMENSIONS.DATE_WEEK, DIMENSIONS.DATE];
            const history = (request.dimensions || []).length > 0 && request.dimensions.every((d) => periods.includes(d));
            if (scenario === 'empty' && !history) {
                return Promise.resolve(withRows(response, []));
            }
            return Promise.resolve(response);
        },
    });
}
