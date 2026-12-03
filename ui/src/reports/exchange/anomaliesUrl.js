// Parameters of the Anomalies screen in the URL (anomaly-insights AC-6.1): a link reproduces the list. Pure: query
// object <-> screen state, no router. A value equal to the default is left out; a broken value is ignored.
export const ANOMALIES_PATH = '/finance/insights/anomalies';

const METRICS = ['dspSpend', 'sspSpend', 'netProfit'];
const THRESHOLDS = [30, 50, 100, 200];
const one = (value) => (Array.isArray(value) ? value[0] : value);

/** @returns {{ query: { day?: string, metric?: string, threshold?: number } }} props of Anomalies */
export function parseAnomaliesQuery(raw = {}) {
    const query = {};
    const day = one(raw.day);
    if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) query.day = day;
    if (METRICS.includes(one(raw.metric))) query.metric = one(raw.metric);
    const threshold = Number(one(raw.threshold));
    if (THRESHOLDS.includes(threshold)) query.threshold = threshold;
    return { query };
}

/** Query object of the screen state; the defaults (yesterday, dspSpend, 50) are left out. */
export function anomaliesStateToQuery({ day, metric, threshold } = {}, today = null) {
    const out = {};
    const yesterday = today ? new Date(Date.parse(`${today}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10) : null;
    if (day && day !== yesterday) out.day = day;
    if (metric && metric !== 'dspSpend') out.metric = metric;
    if (threshold && threshold !== 50) out.threshold = String(threshold);
    return out;
}
