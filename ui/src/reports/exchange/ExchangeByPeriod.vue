<template>
    <div ref="root" class="by-period">
        <FilterBar v-if="!forbidden" :filters="filters" @change="setFilters" />

        <div class="page">
            <ReportState
                :status="model.status"
                context="exchange"
                :cabinet-href="cabinetHref"
                @retry="reload"
                @clear-filters="clearFilters"
                @show-loss-making="setFilters({ showLossMaking: true })"
                @earliest-period="setFilters({ period: filters.options.periods[filters.options.periods.length - 1].value })"
                @go-to-cabinet="$event && $event.preventDefault()"
            >
                <section v-if="kpi" class="kpis" :aria-label="`Exchange result for ${periodLabel}`">
                    <KpiTile
                        :label="`${kpi.label}, ${periodLabel}`"
                        :value="model.totalRow.total"
                        :delta="model.totalRow.delta"
                        :suffix="`vs ${previousLabel}`"
                        :swatch="kpi.swatch || ''"
                        :tip="kpi.tip"
                    />
                </section>

                <main class="body">
                    <div class="body__head">
                        <div>
                            <h2 class="body__title wide">{{ title }}</h2>
                            <p class="body__lead">
                                One metric at a time, months as columns. Up to 13 periods fit; for more, group by month or
                                narrow the period.
                            </p>
                        </div>
                        <div class="body__controls">
                            <SegmentedControl label="Metric" :options="METRIC_OPTIONS" :value="metric" @change="metric = $event" />
                            <SegmentedControl label="Table layout" :options="MODES" value="by-period" routed @change="emit('mode', $event)" />
                        </div>
                    </div>
                    <PeriodGrid
                        :metric="model.metric"
                        :periods="model.periods"
                        :rows="model.rows"
                        :total-row="model.totalRow"
                        :guard="model.guard"
                        :group-by="filters.groupBy"
                        :previous-label="previousLabel"
                        :total-label="`Total, ${model.rows.length} companies`"
                        :aria-label="title"
                        @switch-to-month="setFilters({ groupBy: 'month' })"
                        @narrow-period="focusPeriod"
                    />
                </main>
            </ReportState>
        </div>
    </div>
</template>

<script setup>
// Exchange By period (canvas Period; redesign AC-16–AC-19): one metric at a time with periods as columns, a
// Total column, Δ and a Total row; above 13 columns the grid gives way to "Switch to Month" / "Narrow the
// period". Data only from useExchangeByPeriod. Week has no fixture (no `week` date group in OpenAPI v1): the
// store answers it with the error state, and the screen shows that state.
import { computed, ref } from 'vue';
import { useActor } from '../../access/actor.js';
import FilterBar from '../../components/FilterBar/FilterBar.vue';
import KpiTile from '../../components/KpiTile/KpiTile.vue';
import PeriodGrid from '../../components/PeriodGrid/PeriodGrid.vue';
import ReportState from '../../components/ReportState/ReportState.vue';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.vue';
import { useExchangeByPeriod } from '../../stores/useExchangeByPeriod.js';
import { cabinetHrefOf, withoutYear } from '../screenHeader.js';
import { METRIC_KPI, METRIC_OPTIONS, METRIC_TITLES, MODES } from './exchangeCopy.js';

const props = defineProps({
    /** First filters and metric (URL state later): { metric, period, groupBy }. */
    query: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['mode']);

const { model, filters, metric, reload } = useExchangeByPeriod(props.query);
const cabinetHref = cabinetHrefOf(useActor());
const root = ref(null);

const forbidden = computed(() => model.value.status.state === 'forbidden');
const periodLabel = computed(() => model.value.status.periodLabel);
const title = computed(() => `${METRIC_TITLES[metric.value]}, ${periodLabel.value}`);
const previousLabel = computed(() => {
    const d = model.value.totalRow && model.value.totalRow.delta;
    return withoutYear(d && d.previousLabel);
});
/** The KPI of the chosen metric; Net (bought − sold) has no exchange total (its Total row prints "—"). */
const kpi = computed(() => (model.value.totalRow && model.value.totalRow.total !== null ? METRIC_KPI[metric.value] || null : null));

function setFilters(change) {
    Object.assign(filters, change);
}

function clearFilters() {
    setFilters({ managerId: null, showLossMaking: false, groupBy: 'month', period: 'last-6-months' });
}

/** "Narrow the period": the person picks a shorter one in the Period field. */
function focusPeriod() {
    const select = root.value && root.value.querySelector('select');
    if (select) select.focus();
}
</script>

<style scoped>
.page {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: 0 var(--layout-gutter) 56px;
}

.kpis {
    background: var(--color-surface);
    border-radius: var(--radius-card);
    padding: clamp(20px, 3vw, 30px) clamp(20px, 3.4vw, 40px);
    display: flex;
    flex-wrap: wrap;
    row-gap: 22px;
    align-items: flex-end;
}

.body {
    padding-top: 40px;
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    min-width: 0;
}

.body__head {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-7) var(--space-9);
    align-items: flex-end;
    justify-content: space-between;
}

.body__title {
    margin: 0;
    font-size: var(--size-5xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.body__lead {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
}

.body__controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-6);
    align-items: center;
    min-width: 0;
}
</style>
