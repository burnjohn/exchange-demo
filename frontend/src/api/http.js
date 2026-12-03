import axios from 'axios';
import { actorHeaders } from './actor';

/** The only place that knows the base path. Everything else in the frontend goes through `client.js`. */
export const API_BASE = '/api/v1';

export const http = axios.create({ baseURL: API_BASE });

http.interceptors.request.use((config) => {
    // A call may name its own actor (the persona switcher lists companies as the exchange); otherwise the current one acts.
    if (!config.headers.has('X-Persona')) {
        Object.entries(actorHeaders()).forEach(([name, value]) => config.headers.set(name, value));
    }
    return config;
});

let errorHandler = null;

/** @param {((error: ApiError) => void)|null} handler  called for every failed request (the shell shows a message) */
export function onApiError(handler) {
    errorHandler = handler;
}

/**
 * @typedef {Object} ApiError
 * @property {number|null} status
 * @property {string} message
 * @property {Record<string, string[]>} errors  field path => messages (422)
 */

/** @returns {ApiError} */
export function toApiError(error) {
    const response = error?.response;
    return {
        status: response?.status ?? null,
        message: response?.data?.message ?? error?.message ?? 'Request failed',
        errors: response?.data?.errors ?? {},
    };
}

http.interceptors.response.use(
    (response) => response,
    (error) => {
        const apiError = toApiError(error);
        errorHandler?.(apiError);
        return Promise.reject(Object.assign(error, { apiError }));
    },
);
