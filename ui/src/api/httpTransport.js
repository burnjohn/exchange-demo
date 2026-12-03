// HTTP Transport: POST /api/v1/reports/{name} with the actor in X-Persona / X-Company-Id (OpenAPI v1).
// Not used by stories; the app shell provides it once the API exists (R4–R6).
import axios from 'axios';

const API_PERSONAS = Object.freeze(['exchange', 'buyer', 'seller']);

/**
 * @param {{ http?: { post: Function }, baseURL?: string }} [options]  `http` is an axios-like client (tests stub it)
 * @returns {import('./contract.js').Transport}
 */
export function createHttpTransport({ http, baseURL = '/api/v1' } = {}) {
    const client = http || axios.create({ baseURL, headers: { Accept: 'application/json' } });
    return Object.freeze({
        async run(name, request, actor) {
            if (!API_PERSONAS.includes(actor.persona)) throw { status: 0, body: { message: `Not an API persona: ${actor.persona}` } };
            const headers = { 'X-Persona': actor.persona };
            if (actor.persona !== 'exchange') headers['X-Company-Id'] = String(actor.company.id);
            try {
                const response = await client.post(`/reports/${encodeURIComponent(name)}`, request, { headers });
                return response.data;
            } catch (error) {
                const response = error && error.response;
                throw response ? { status: response.status, body: response.data } : { status: 0, body: { message: error.message } };
            }
        },
    });
}
