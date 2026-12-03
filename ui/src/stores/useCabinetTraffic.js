// Store of "Your traffic" in a cabinet (spec 2026-12-03-traffic-charts-v2 AC-6, AC-7, AC-23): the funnel, the hour grid, the
// countries and the devices of the actor's own side, for the period of the cabinet's own filter. The scope is the actor's:
// no company, manager or other persona's parameter is ever sent; a company on both sides sends the side it reads.
import { computed, reactive, watch } from 'vue';
import { cabinetMeasureOptions, cabinetTrafficFilters, loadTraffic, loadTrafficLabels, trafficSkeleton } from './traffic.js';
import pinia from './pinia.js';
import { useReferenceSource, useReferenceStore } from './reference.js';
import { useScreen } from './useScreen.js';

export const SIDE_OPTIONS = Object.freeze([
    { value: 'seller', label: 'As a seller' },
    { value: 'buyer', label: 'As a buyer' },
]);

/**
 * @param {{ period: () => string, side?: 'buyer' | 'seller' | null, initial?: { side?: string, measure?: string } }} options
 *   `period` is the cabinet's period key (read on every load); `side` is fixed for a buyer or seller cabinet and null for a
 *   company on both sides (it reads `initial.side`, then seller, and can switch)
 */
export function useCabinetTraffic({ period, side = null, initial = {} }) {
    const reference = useReferenceStore(pinia);
    const source = useReferenceSource();
    const state = reactive({ measure: initial.measure === 'impressions' ? 'impressions' : 'money', side: side || (initial.side === 'buyer' ? 'buyer' : 'seller') });
    const filters = () => cabinetTrafficFilters(period(), state.measure);
    const screen = useScreen(
        ({ client, actor, today }) => loadTraffic(client, { actor, today, filters: filters(), side: state.side, labels: () => loadTrafficLabels(reference, source) }),
        ({ today }, status) => trafficSkeleton(today, filters(), status),
    );
    screen.reload();
    watch(() => [period(), state.measure, state.side], screen.reload);
    return {
        model: screen.model,
        state,
        reload: screen.reload,
        /** A company on both sides switches sides; a buyer or seller has nothing to switch. */
        sideOptions: side ? null : SIDE_OPTIONS,
        measureOptions: computed(() => cabinetMeasureOptions(state.side)),
    };
}
