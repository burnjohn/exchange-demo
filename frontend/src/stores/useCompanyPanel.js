// Store of the company detail panel (exchange only): opens on a row, loads that company.
import { ref, watch } from 'vue';
import { exchangeFilters, loadCompanyPanel } from './exchange.js';
import { resolvePeriod } from './periods.js';
import { useScreen } from './useScreen.js';

/**
 * @param {import('vue').Ref<number | null> | number | null} companyId  the selected row
 * @param {{ period?: string }} [initial]
 */
export function useCompanyPanel(companyId, initial = {}) {
    const selected = ref(companyId);
    const screen = useScreen(
        ({ client, today }) => loadCompanyPanel(client, { today, filters, companyId: selected.value }),
        ({ today }, status) => ({ status: { periodLabel: resolvePeriod(filters.period, today).label, ...status }, id: selected.value }),
    );
    const filters = exchangeFilters(screen.today, initial);
    const reload = () => (selected.value === null ? undefined : screen.reload());
    reload();
    watch(selected, reload);
    return { model: screen.model, companyId: selected, reload };
}
