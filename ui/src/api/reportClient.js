// Report client: runs a named report for the current actor through a Transport (mock or HTTP). Stores use it;
// screens and components never do (tests/boundaries.test.js).
import { inject, provide } from 'vue';
import { useActor } from '../access/actor.js';

/** @typedef {import('./contract.js').Actor} Actor */
/** @typedef {import('./contract.js').Transport} Transport */
/** @typedef {import('./contract.js').TransportError} TransportError */
/** @typedef {import('./contract.js').ReportRequest} ReportRequest */

export const TRANSPORT_KEY = Symbol('report-ui.transport');

/**
 * The actor the API sees. `both` is a UI persona: the request runs as `buyer` or `seller` (options.as), with
 * the same company; `cabinet: 'both'` tells the mock transport which fixture family answers.
 * @param {Actor} actor
 * @param {{ as?: 'buyer' | 'seller' }} options
 */
export function apiActor(actor, options = {}) {
    if (actor.persona === 'both') {
        if (options.as !== 'buyer' && options.as !== 'seller') {
            // Not an API persona: a report that is not run for one side (an exchange screen) is refused like
            // the server refuses a persona (403), so the screen shows its forbidden state.
            throw { status: 403, body: { message: 'A both-sided company runs each report as buyer or seller: pass { as }' } };
        }
        return Object.freeze({ persona: options.as, company: actor.company, cabinet: 'both' });
    }
    if (options.as && options.as !== actor.persona) {
        throw new Error(`Persona ${actor.persona} cannot run a report as ${options.as}`);
    }
    return actor;
}

/** Normalises anything a transport throws into a TransportError. */
export function toTransportError(error) {
    if (error && Number.isInteger(error.status)) return { status: error.status, body: error.body };
    return { status: 0, body: { message: (error && error.message) || 'Network error' } };
}

/**
 * @param {Transport} transport
 * @param {() => Actor} getActor
 */
export function createReportClient(transport, getActor) {
    if (!transport || typeof transport.run !== 'function') throw new Error('createReportClient: transport.run missing');
    return Object.freeze({
        /**
         * @param {string} name     report name (contract REPORTS)
         * @param {ReportRequest} request
         * @param {{ as?: 'buyer' | 'seller' }} [options]
         * @returns {Promise<import('./contract.js').ReportPage>} rejects with a TransportError
         */
        async run(name, request, options) {
            const actor = apiActor(getActor(), options);
            try {
                return await transport.run(name, request, actor);
            } catch (error) {
                throw toTransportError(error);
            }
        },
        /**
         * The screen's request answered as a file (exports). Needs a transport that exports (the HTTP one).
         * @returns {Promise<{ blob: Blob, fileName: string }>}
         */
        async export(name, request, format, options) {
            const actor = apiActor(getActor(), options);
            if (typeof transport.export !== 'function') throw { status: 0, body: { message: 'This transport cannot export' } };
            try {
                return await transport.export(name, request, actor, format);
            } catch (error) {
                throw toTransportError(error);
            }
        },
    });
}

/** Provides the transport to every descendant. Call inside `setup()`. */
export function provideTransport(transport) {
    provide(TRANSPORT_KEY, transport);
}

/** A client bound to the injected transport and actor. Call inside `setup()`. */
export function useReportClient() {
    const transport = inject(TRANSPORT_KEY, null);
    if (!transport) throw new Error('No transport provided: wrap the screen in the app shell or the withDataLayer decorator');
    const actor = useActor();
    return createReportClient(transport, () => actor);
}
