// Store of the company detail panel (exchange only): opens on a row, loads that company for the screen's period.
import { isReactive, reactive, ref, watch } from 'vue';
import { exchangeFilters, loadCompanyPanel } from './exchange.js';
import { resolvePeriod } from './periods.js';
import { useScreen } from './useScreen.js';

/**
 * @param {import('vue').Ref<number | null> | number | null} companyId  the selected row
 * @param {import('./viewModels.js').Filters | { period?: string }} [source]  the screen's reactive filters (the
 *   panel follows them: same period as the table), or plain first filters for a panel on its own
 */
export function useCompanyPanel(companyId, source = {}) {
    const selected = ref(companyId);
    const screen = useScreen(
        ({ client, today }) => loadCompanyPanel(client, { today, filters: { ...filters }, companyId: selected.value }),
        ({ today }, status) => ({ status: { periodLabel: resolvePeriod(filters.period, today).label, ...status }, id: selected.value }),
    );
    const filters = isReactive(source) ? source : reactive(exchangeFilters(screen.today, source));
    // useScreen drops a response that a newer reload has replaced (latest wins).
    const reload = () => (selected.value === null ? undefined : screen.reload());
    reload();
    watch(() => [selected.value, filters.period], reload);
    return { model: screen.model, companyId: selected, reload };
}
