// Shared store of the one-sided cabinets. The side is the screen's, the company is the actor's.
import { reactive, watch } from 'vue';
import { cabinetSkeleton, loadSideCabinet } from './cabinets.js';
import { defaultPeriodKey, periodOptions } from './periods.js';
import { useScreen } from './useScreen.js';

export function useSideCabinet(side, initial = {}) {
    const screen = useScreen(
        ({ client, actor, today }) => loadSideCabinet(client, { actor, today, period: filters.period, side }),
        ({ actor, today }, status) => cabinetSkeleton(actor, today, filters.period, status, side),
    );
    const filters = reactive({ period: defaultPeriodKey(screen.today), groupBy: 'month', ...initial, options: { periods: periodOptions(screen.today) } });
    screen.reload();
    watch(() => filters.period, screen.reload);
    return { model: screen.model, filters, reload: screen.reload };
}
