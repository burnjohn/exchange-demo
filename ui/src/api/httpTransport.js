// HTTP Transport: POST /api/v1/reports/{name} with the actor in X-Persona / X-Company-Id (OpenAPI v1).
// The one transport of the app: the app shell provides it (stories provide the mock transport instead).
// It rides on the shared axios instance of http.js (one base path, one error hook).
import { http as sharedHttp } from './http.js';

const API_PERSONAS = Object.freeze(['exchange', 'buyer', 'seller']);

/**
 * @param {{ http?: { post: Function }, baseURL?: string }} [options]  `http` is an axios-like client (tests stub it)
 * @returns {import('./contract.js').Transport}
 */
export function createHttpTransport({ http } = {}) {
    const client = http || sharedHttp;
    const headersOf = (actor) => {
        if (!API_PERSONAS.includes(actor.persona)) throw { status: 0, body: { message: `Not an API persona: ${actor.persona}` } };
        const headers = { 'X-Persona': actor.persona };
        if (actor.persona !== 'exchange') headers['X-Company-Id'] = String(actor.company.id);
        return headers;
    };
    const failure = (error) => {
        const response = error && error.response;
        return response ? { status: response.status, body: response.data } : { status: 0, body: { message: error.message } };
    };
    return Object.freeze({
        /** The same request as `run`, answered as a file: `{ blob, fileName }`. */
        async export(name, request, actor, format) {
            const headers = headersOf(actor);
            try {
                const response = await client.post(`/reports/${encodeURIComponent(name)}/export`, { ...request, format }, { headers, responseType: 'blob' });
                const disposition = String((response.headers && response.headers['content-disposition']) || '');
                const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? `${name}.${format}`;
                return { blob: response.data, fileName };
            } catch (error) {
                throw failure(error);
            }
        },
        async run(name, request, actor) {
            const headers = headersOf(actor);
            try {
                const response = await client.post(`/reports/${encodeURIComponent(name)}`, request, { headers });
                return response.data;
            } catch (error) {
                throw failure(error);
            }
        },
    });
}
