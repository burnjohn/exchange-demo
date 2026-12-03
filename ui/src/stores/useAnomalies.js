// Store of the Anomalies screen: the companies whose day is far from their own baseline, and acknowledging them.
import { onBeforeUnmount, reactive, ref, watch } from 'vue';
import { acknowledgeAnomaly, exportAnomalies, getAnomalies } from '../api/insights.js';
import { saveBlob } from './exports.js';

/** The list stays fresh while the desk has the screen open: new statistics land every few minutes. */
const REFRESH_MS = 60_000;

/** Yesterday of a YYYY-MM-DD today. */
export const yesterdayOf = (today) => new Date(Date.parse(`${today}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/**
 * @param {string} today  YYYY-MM-DD
 * @param {Partial<{ day: string, metric: string, threshold: number }>} [initial]
 */
export function useAnomalies(today, initial = {}) {
    const filters = reactive({
        day: initial.day || yesterdayOf(today),
        metric: initial.metric || 'dspSpend',
        threshold: initial.threshold || 50,
    });
    const status = ref({ state: 'loading' });
    const result = ref(null);

    async function reload() {
        if (!result.value) status.value = { state: 'loading' };
        try {
            result.value = await getAnomalies({ ...filters });
            status.value = { state: 'ready' };
        } catch (error) {
            status.value = { state: error?.response?.status === 403 ? 'forbidden' : 'error' };
        }
    }

    async function acknowledge(item, note, acknowledgedBy) {
        await acknowledgeAnomaly({ companyId: item.companyId, day: filters.day, metric: filters.metric, note, acknowledgedBy });
        await reload();
    }

    async function download() {
        const { blob, fileName } = await exportAnomalies({ ...filters });
        saveBlob(blob, fileName);
    }

    reload();
    watch(() => [filters.day, filters.metric, filters.threshold], reload);
    const timer = setInterval(reload, REFRESH_MS);
    onBeforeUnmount(() => clearInterval(timer));

    return { filters, status, result, reload, acknowledge, download };
}
