// Anomaly insights (spec 2026-12-03-anomaly-insights): the list, its CSV export and acknowledgements.
import { http } from './http';

/**
 * @typedef {object} AnomaliesRequest
 * @property {string} day  YYYY-MM-DD
 * @property {'dspSpend'|'sspSpend'|'netProfit'} metric
 * @property {number} [threshold]
 */

/** @param {AnomaliesRequest} request */
export async function getAnomalies(request) {
    return (await http.post('/insights/anomalies', request)).data;
}

/**
 * @param {AnomaliesRequest} request
 * @returns {Promise<{ blob: Blob, fileName: string }>}
 */
export async function exportAnomalies(request) {
    const response = await http.post('/insights/anomalies/export', request, { responseType: 'blob' });
    const disposition = String(response.headers['content-disposition'] ?? '');
    const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? `anomalies-${request.day}.csv`;
    return { blob: response.data, fileName };
}

/** @param {{ companyId: number, day: string, metric: string, note: string, acknowledgedBy?: string }} acknowledgement */
export async function acknowledgeAnomaly(acknowledgement) {
    return (await http.post('/insights/anomalies/acknowledge', acknowledgement)).data;
}
