<template>
    <div class="totals">
        <FilterBar v-if="!forbidden" :filters="filters" @change="setFilters" />

        <div class="page" :class="{ 'page--state': !ready && !stale }">
            <ReportState
                :status="model.status"
                context="exchange"
                :cabinet-href="cabinetHref"
                @retry="reload"
                @clear-filters="clearFilters"
                @show-loss-making="setFilters({ showLossMaking: true })"
                @earliest-period="setFilters({ period: earliestPeriod })"
                @go-to-cabinet="$event && $event.preventDefault()"
            >
                <!-- Vue 2 renders default-slot children eagerly: only build them when there is data. -->
                <template v-if="model.hero">
                    <section class="hero" :aria-label="`Exchange result for ${model.periodLabel}`">
                        <div class="hero__card">
                            <div class="hero__figures">
                                <HeroFigure
                                    :label="`Exchange net profit, ${model.periodLabel}`"
                                    :value="model.hero.netProfit"
                                    :delta="model.hero.delta"
                                    :tip="HERO_TIP"
                                />
                                <CalculationLine :calculation="model.calculation" />
                            </div>
                            <div class="hero__chart">
                                <MirroredBarChart :months="model.months" :partial-month="model.partialMonth" />
                            </div>
                        </div>
                    </section>

                    <main class="body">
                        <section class="companies" aria-labelledby="companies-title">
                            <div class="companies__head">
                                <div>
                                    <h2 id="companies-title" class="companies__title wide">Companies by net profit</h2>
                                    <p class="companies__lead">
                                        One row per company, its buyer and seller accounts together. Click a row to open its
                                        endpoints and see it over time.
                                    </p>
                                </div>
                                <SegmentedControl label="Table layout" :options="MODES" value="totals" routed @change="emit('mode', $event)" />
                            </div>
                            <CompanyTable
                                :rows="shownRows"
                                :total="model.total"
                                :selected-id="selectedId"
                                :expanded-id="expandedId"
                                :previous-label="withoutYear(model.previousPeriodLabel)"
                                :spark-months="sparkMonths"
                                :aria-label="`Companies by net profit, ${model.periodLabel}`"
                                @select="pick"
                            >
                                <template v-if="model.rows.length > ROWS_SHOWN" #action>
                                    <button type="button" class="link" :aria-expanded="String(showAll)" @click="showAll = !showAll">
                                        {{ showAll ? `Show top ${ROWS_SHOWN}` : `Show all ${model.rows.length} companies` }}
                                    </button>
                                </template>
                            </CompanyTable>
                        </section>

                        <template v-if="panelModel">
                            <CompanyPanel
                                v-if="panelModel.status.state === 'ready' || panelModel.status.state === 'loading'"
                                v-bind="panelModel"
                                :name="panelModel.name || selectedName"
                                :period-label="model.periodLabel"
                            />
                            <aside v-else class="panel-state" :aria-label="`${selectedName} details`">
                                <ReportState :status="panelModel.status" context="exchange" @retry="panel.reload" />
                            </aside>
                        </template>
                    </main>
                </template>
            </ReportState>
        </div>
    </div>
</template>

<script setup>
// Exchange Totals (canvas Main; redesign AC-2, AC-4–AC-15, AC-27, AC-29, AC-30): filters, hero with the
// calculation, the 12-month mirrored chart, the company table and the side panel of the selected company. Data
// only from useExchangeTotals (+ useCompanyPanel for the selected row). A row click selects it, opens the panel
// and toggles its endpoint rows; a second click collapses them and keeps the panel.
import { computed, ref, watch } from 'vue';
import { useActor } from '../../access/actor.js';
import CalculationLine from '../../components/CalculationLine/CalculationLine.vue';
import CompanyPanel from '../../components/CompanyPanel/CompanyPanel.vue';
import CompanyTable from '../../components/CompanyTable/CompanyTable.vue';
import FilterBar from '../../components/FilterBar/FilterBar.vue';
import HeroFigure from '../../components/HeroFigure/HeroFigure.vue';
import MirroredBarChart from '../../components/MirroredBarChart/MirroredBarChart.vue';
import ReportState from '../../components/ReportState/ReportState.vue';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.vue';
import { useCompanyPanel } from '../../stores/useCompanyPanel.js';
import { useExchangeTotals } from '../../stores/useExchangeTotals.js';
import { cabinetHrefOf, withoutYear } from '../screenHeader.js';
import { HERO_TIP, MODES, ROWS_SHOWN } from './exchangeCopy.js';

const props = defineProps({
    /** Company selected and expanded when the screen opens (URL state later). */
    selected: { type: Number, default: null },
    /** First filters (URL state later): period, managerId, showLossMaking; other keys are By period's. */
    query: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['mode']);

const TOTALS_FILTERS = ['period', 'managerId', 'showLossMaking'];
const { model, filters, reload, expand } = useExchangeTotals(
    Object.fromEntries(Object.entries(props.query).filter(([key]) => TOTALS_FILTERS.includes(key))),
);
const selectedId = ref(props.selected);
const expandedId = ref(null);
const showAll = ref(false);
// The panel shares the table's filters, so it shows the company for the period the table shows.
const panel = useCompanyPanel(selectedId, filters);
const cabinetHref = cabinetHrefOf(useActor());

const ready = computed(() => model.value.status.state === 'ready');
const stale = computed(() => Boolean(model.value.status.stale));
const forbidden = computed(() => model.value.status.state === 'forbidden');
const earliestPeriod = computed(() => filters.options.periods[filters.options.periods.length - 1].value);

const shownRows = computed(() => {
    const rows = model.value.rows;
    if (showAll.value || rows.length <= ROWS_SHOWN) return rows;
    // The selected company stays in view even when it is below the top rows.
    const top = rows.slice(0, ROWS_SHOWN);
    const picked = rows.find((r) => r.id === selectedId.value);
    return picked && !top.includes(picked) ? [...top, picked] : top;
});
const sparkMonths = computed(() => model.value.months.map((m) => m.label));
const selectedName = computed(() => (model.value.rows.find((r) => r.id === selectedId.value) || {}).name || 'Company');
const panelModel = computed(() => (selectedId.value === null ? null : panel.model.value));

async function toggleEndpoints(id) {
    if (expandedId.value === id) {
        expandedId.value = null;
        return;
    }
    expandedId.value = id;
    const row = model.value.rows.find((r) => r.id === id);
    if (row && row.endpoints) return;
    try {
        // false: the rows were reloaded (filters changed) before the endpoints came back, so they were dropped.
        if (!(await expand(id)) && expandedId.value === id) expandedId.value = null;
    } catch {
        // No endpoint rows for this company: collapse instead of "Loading endpoints…" for ever.
        if (expandedId.value === id) expandedId.value = null;
    }
}

function pick(id) {
    selectedId.value = id;
    toggleEndpoints(id);
}

function setFilters(change) {
    Object.assign(filters, change);
    selectedId.value = null;
    expandedId.value = null;
}

function clearFilters() {
    setFilters({ managerId: null, showLossMaking: false, period: filters.options.periods[0].value });
}

// The first selection opens expanded, as a deep link would: once the rows are there (expand writes into them).
if (props.selected !== null) {
    let opened = false;
    watch(() => model.value.status.state, (state) => {
        if (opened || state !== 'ready') return;
        opened = true;
        toggleEndpoints(props.selected);
    }, { immediate: true });
}
</script>

<style scoped>
.page {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: 0 var(--layout-gutter) 56px;
}

.page--state {
    padding-top: var(--space-4);
}

.hero__card {
    background: var(--color-surface);
    border-radius: var(--radius-card);
    padding: clamp(22px, 3.4vw, 44px);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-13) var(--space-14);
}

.hero__figures {
    flex: 1 1 380px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-11);
}

.hero__chart {
    flex: 1.4 1 540px;
    min-width: 0;
}

.body {
    padding-top: 40px;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-9);
    align-items: flex-start;
}

.companies {
    flex: 999 1 810px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
}

.companies__head {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-6) var(--space-9);
    align-items: flex-end;
    justify-content: space-between;
}

.companies__title {
    margin: 0;
    font-size: var(--size-5xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.companies__lead {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
}

.panel-state {
    flex: 1 1 320px;
    max-width: 390px;
    min-width: 0;
}

.link {
    border: 0;
    padding: 0;
    background: none;
    font: inherit;
    font-weight: var(--weight-semibold);
    color: var(--color-bought);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 3px;
}

.link:hover {
    color: var(--color-link-hover);
}

.link:focus-visible {
    outline: var(--focus-width) solid var(--focus-color);
    outline-offset: var(--focus-offset);
}

</style>
