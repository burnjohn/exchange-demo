// Store of the What changed screen: the companies that moved against their own previous period.
import { reactive, watch } from 'vue';
import { changesFilters, changesSkeleton, loadCompanyChanges } from './changes.js';
import { useScreen } from './useScreen.js';

/** @param {Partial<{ period: string, managerId: number | null, kind: string, compare: 'previous' | 'year' }>} [initial] */
export function useCompanyChanges(initial = {}) {
    const screen = useScreen(
        ({ client, today }) => loadCompanyChanges(client, { today, filters: { ...filters } }),
        ({ today }, status) => changesSkeleton(today, { ...filters }, status),
    );
    const filters = reactive(changesFilters(screen.today, initial));
    screen.reload();
    watch(() => [filters.period, filters.managerId, filters.kind, filters.compare], screen.reload);
    return { model: screen.model, filters, reload: screen.reload };
}
