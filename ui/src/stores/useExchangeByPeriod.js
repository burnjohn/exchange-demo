// Store of the Exchange By period screen: one metric, periods as columns (≤ 13), Total row.
import { reactive, ref, watch } from 'vue';
import { METRICS } from '../api/contract.js';
import { exchangeFilters, loadExchangeByPeriod } from './exchange.js';
import { resolvePeriod } from './periods.js';
import { useScreen } from './useScreen.js';

/**
 * @param {{ metric?: string } & Partial<import('./viewModels.js').Filters>} [initial]  period defaults to the last
 *   6 months (canvas Period: Jun–Nov 2026)
 */
export function useExchangeByPeriod({ metric: firstMetric = METRICS.NET_PROFIT, ...initial } = {}) {
    const metric = ref(firstMetric);
    const screen = useScreen(
        ({ client, today }) => loadExchangeByPeriod(client, { today, filters: { ...filters }, metric: metric.value }),
        ({ today }, status) => ({
            status: { periodLabel: resolvePeriod(filters.period, today).label, ...status },
            metric: metric.value, periods: [], rows: [], totalRow: null, guard: { tooMany: false, columns: 0 }, filters: { ...filters },
        }),
    );
    const filters = reactive(exchangeFilters(screen.today, { period: 'last-6-months', ...initial }));
    screen.reload();
    watch(() => [metric.value, filters.reportType, filters.period, filters.groupBy, filters.managerId, filters.showLossMaking], screen.reload);
    return { model: screen.model, filters, metric, reload: screen.reload };
}
