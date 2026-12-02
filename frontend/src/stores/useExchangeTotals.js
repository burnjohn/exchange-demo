// Store of the Exchange Totals screen: hero, calculation, 12 months, company table, endpoint drill-down.
import { reactive, watch } from 'vue';
import { exchangeFilters, exchangeTotalsSkeleton, loadEndpoints, loadExchangeTotals } from './exchange.js';
import { useScreen } from './useScreen.js';

/** @param {Partial<import('./viewModels.js').Filters>} [initial] */
export function useExchangeTotals(initial = {}) {
    const screen = useScreen(
        ({ client, today }) => loadExchangeTotals(client, { today, filters: { ...filters } }),
        ({ today }, status) => exchangeTotalsSkeleton(today, { ...filters }, status),
    );
    const filters = reactive(exchangeFilters(screen.today, initial));
    screen.reload();
    watch(() => [filters.period, filters.managerId, filters.showLossMaking], screen.reload);

    /** Loads the endpoint rows of one company into its row (expand); a failure leaves the row as it was. */
    async function expand(companyId) {
        const { endpoints, subNote } = await loadEndpoints(screen.client, { today: screen.today, filters: { ...filters }, companyId });
        const current = screen.model.value;
        screen.model.value = { ...current, rows: current.rows.map((r) => (r.id === companyId ? { ...r, endpoints, subNote } : r)) };
    }

    return { model: screen.model, filters, reload: screen.reload, expand };
}
