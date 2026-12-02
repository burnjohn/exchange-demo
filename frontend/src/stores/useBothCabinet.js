// Store of the both-sided cabinet (My numbers): seller and buyer sides of the actor's company, side by side.
import { reactive, watch } from 'vue';
import { CABINET_ROUTES, cabinetSkeleton, loadBothCabinet } from './cabinets.js';
import { defaultPeriodKey, periodOptions } from './periods.js';
import { useScreen } from './useScreen.js';

export function useBothCabinet(initial = {}) {
    const screen = useScreen(
        ({ client, actor, today }) => loadBothCabinet(client, { actor, today, period: filters.period }),
        ({ actor, today }, status) => ({
            ...cabinetSkeleton(actor, today, filters.period, status),
            links: { sales: CABINET_ROUTES.seller, purchases: CABINET_ROUTES.buyer },
        }),
    );
    const filters = reactive({ period: defaultPeriodKey(screen.today), groupBy: 'month', ...initial, options: { periods: periodOptions(screen.today) } });
    screen.reload();
    watch(() => filters.period, screen.reload);
    return { model: screen.model, filters, reload: screen.reload };
}
