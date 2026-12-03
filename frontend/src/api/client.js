import { http } from './http';

/** @typedef {import('./types').ReportRequest} ReportRequest */
/** @typedef {import('./types').ReportPage} ReportPage */
/** @typedef {import('./types').Me} Me */
/** @typedef {import('./types').ExportFormat} ExportFormat */

/**
 * @param {string} name  report name from the registry (`financial-overview`, ...)
 * @param {ReportRequest} request
 * @returns {Promise<ReportPage>}
 */
export async function runReport(name, request) {
    const { data } = await http.post(`/reports/${encodeURIComponent(name)}`, request);
    return data;
}

/**
 * The same request as `runReport`, answered as a file.
 *
 * @param {string} name
 * @param {ReportRequest} request
 * @param {ExportFormat} format
 * @returns {Promise<{blob: Blob, fileName: string}>}
 */
export async function exportReport(name, request, format) {
    const response = await http.post(`/reports/${encodeURIComponent(name)}/export`, { ...request, format }, { responseType: 'blob' });
    const disposition = String(response.headers['content-disposition'] ?? '');
    const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? `${name}.${format}`;
    return { blob: response.data, fileName };
}

/** @returns {Promise<Me>} */
export async function getMe() {
    return (await http.get('/me')).data;
}

/**
 * @param {string} name  `ssp-companies`, `managers`, `countries`, ...
 * @param {boolean} [asExchange]  list as the exchange whatever persona is active (the demo persona switcher only)
 * @returns {Promise<any>}
 */
export async function getReference(name, asExchange = false) {
    const headers = asExchange ? { 'X-Persona': 'exchange' } : {};
    return (await http.get(`/reference/${encodeURIComponent(name)}`, { headers })).data;
}

export async function listCompanyLinks() {
    return (await http.get('/companies/links')).data.data;
}

export async function suggestCompanyLinks() {
    return (await http.get('/companies/link-suggestions')).data.data;
}

/** @param {{supplyAccountId: number, demandAccountId: number}} link */
export async function linkCompanyAccounts(link) {
    return (await http.post('/companies/links', link)).data;
}
