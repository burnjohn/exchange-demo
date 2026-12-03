// Store of the exchange Traffic screen (spec 2026-12-03-traffic-charts-v2 AC-1 … AC-4, AC-24): the filters (period, company and
// side, account manager, measure), the request they make, the view model of the four cards and the screen state.
// A buyer, seller or both-sided company that opens this screen is refused like any exchange report: forbidden, with a link
// to its cabinet; the API is not asked.
import { reactive, watch } from 'vue';
import { loadTraffic, loadTrafficCompanies, loadTrafficLabels, trafficFilters, trafficSkeleton, withPicked } from './traffic.js';
import pinia from './pinia.js';
import { useReferenceSource, useReferenceStore } from './reference.js';
import { useScreen } from './useScreen.js';

const ALL = { value: '', label: 'All companies' };

/** @param {Partial<{ period: string, company: string, managerId: number | null, measure: string }>} [initial] */
export function useTraffic(initial = {}) {
    let companies = null;
    const reference = useReferenceStore(pinia);
    const source = useReferenceSource();
    const screen = useScreen(
        async ({ client, actor, today }) => {
            if (actor.persona !== 'exchange') throw { status: 403, body: { message: 'Traffic is an exchange screen.' } };
            // The company list loads once, beside the first answer; a picked company's name needs it.
            if (companies === null) {
                companies = loadTrafficCompanies(client, today).then((list) => {
                    filters.options.companies = [ALL, ...list];
                    return filters.options.companies;
                });
            }
            const list = filters.company ? await companies : [];
            return loadTraffic(client, { actor, today, filters: { ...filters }, companies: list, labels: () => loadTrafficLabels(reference, source) });
        },
        ({ today }, status) => trafficSkeleton(today, { ...filters }, status),
    );
    const filters = reactive(trafficFilters(screen.today, initial));
    screen.reload();
    watch(() => [filters.period, filters.company, filters.managerId, filters.measure], screen.reload);
    /** The options of "Company and side": the list, and the picked company when the list lacks it. */
    const companyOptions = () => withPicked(filters.options.companies, filters.company);
    return { model: screen.model, filters, reload: screen.reload, companyOptions };
}
