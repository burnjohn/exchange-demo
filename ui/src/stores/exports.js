// Exports from the screens (redesign AC-33): the file is the screen's own request answered as a file by
// `/reports/by-company/export`, so it has the rows and columns the screen shows (server-side: the same persona
// rules, so an export never carries what the screen may not show).
import { ref } from 'vue';
import { REPORTS } from '../api/contract.js';
import { useReportClient } from '../api/reportClient.js';
import { useActor, useClock, todayOf } from '../access/actor.js';
import { resolvePeriod } from './periods.js';
import * as R from './requests.js';

/** The format the Export button asks for. */
export const EXPORT_FORMAT = 'xlsx';

/**
 * The request a screen sent for the table the person sees, and the actor option of its run.
 * @param {'exchange-totals' | 'exchange-by-period' | 'buyer' | 'seller' | 'both'} screen
 * @param {{ today: string, filters?: object, metric?: string }} context
 * @returns {{ request: object, options?: { as: 'buyer' | 'seller' } }}
 */
export function exportOf(screen, { today, filters = {}, metric }) {
    switch (screen) {
        case 'exchange-totals':
            return { request: R.exchangeCompaniesRequest(resolvePeriod(filters.period, today), filters) };
        case 'exchange-by-period':
            return { request: R.byPeriodCompaniesRequest(resolvePeriod(filters.period, today), metric, filters.groupBy, filters) };
        case 'buyer':
        case 'seller':
            // The month table of the cabinet; a both-sided company runs it as the side it opened.
            return { request: R.sideMonthsRequest(today, screen), options: { as: screen } };
        case 'both':
            return { request: R.bothNetMonthsRequest(today), options: { as: 'buyer' } };
        default:
            throw new Error(`Unknown screen to export: ${screen}`);
    }
}

/** Saves a file in the browser. */
export function saveBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
}

/**
 * Export of one screen. `download(screen, context)` resolves true when the file was saved, false on a failure
 * (`failed` says so, the screen shows it).
 * @param {{ save?: (blob: Blob, fileName: string) => void }} [options]  tests give their own `save`
 */
export function useExport({ save = saveBlob } = {}) {
    const client = useReportClient();
    const today = todayOf(useClock());
    const actor = useActor();
    const busy = ref(false);
    const failed = ref(false);

    async function download(screen, context) {
        if (busy.value) return false;
        busy.value = true;
        failed.value = false;
        try {
            const { request, options } = exportOf(screen, { today, ...context });
            const { blob, fileName } = await client.export(REPORTS.BY_COMPANY, request, EXPORT_FORMAT, options);
            save(blob, fileName);
            return true;
        } catch {
            failed.value = true;
            return false;
        } finally {
            busy.value = false;
        }
    }
    return { download, busy, failed, actor };
}
