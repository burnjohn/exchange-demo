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
    // Every reload starts a new generation of rows: endpoints asked for an older one are dropped (latest wins).
    let generation = 0;
    const reload = () => {
        generation += 1;
        return screen.reload();
    };
    reload();
    watch(() => [filters.reportType, filters.period, filters.managerId, filters.showLossMaking], reload);

    /**
     * Loads the endpoint rows of one company into its row (expand); a failure leaves the row as it was.
     * @returns {Promise<boolean>} false when the rows were reloaded meanwhile and the answer was dropped
     */
    async function expand(companyId) {
        const mine = generation;
        const { endpoints, subNote } = await loadEndpoints(screen.client, { today: screen.today, filters: { ...filters }, companyId });
        const current = screen.model.value;
        if (mine !== generation || current.status.state !== 'ready') return false;
        screen.model.value = { ...current, rows: current.rows.map((r) => (r.id === companyId ? { ...r, endpoints, subNote } : r)) };
        return true;
    }

    return { model: screen.model, filters, reload, expand };
}
