<template>
    <div ref="root" class="by-period">
        <FilterBar v-if="!forbidden" :filters="filters" @change="setFilters" @copy-link="copyCurrentLink" @export="exporter.download('exchange-by-period', { filters, metric })" />
        <p v-if="exporter.failed.value" class="export-error" role="alert">The export failed. Try again.</p>

        <div class="page" :class="{ 'page--refreshing': model.status.refreshing }" :aria-busy="model.status.refreshing ? 'true' : null">
            <ReportState
                :status="model.status"
                context="exchange"
                :cabinet-href="cabinetHref"
                @retry="reload"
                @clear-filters="clearFilters"
                @show-loss-making="setFilters({ showLossMaking: true })"
                @earliest-period="setFilters({ period: filters.options.periods[filters.options.periods.length - 1].value })"
                @go-to-cabinet="goCabinet"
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
                            <span class="switch-tip">
                                <SegmentedControl label="Metric" :options="metricOptions" :value="metric" @change="setMetric" />
                                <InfoTip label="Metric" text="The number in every cell: net profit, what buyers paid us, what we paid sellers, or the difference of the two. One metric at a time." />
                            </span>
                            <SegmentedControl label="Table layout" :options="MODES" value="by-period" routed @change="emit('mode', $event)" />
                        </div>
                    </div>
                    <PeriodGrid
                        :name-header="NAME_HEADER[filters.reportType] || 'Company'"
                        :metric="model.metric"
                        :periods="model.periods"
                        :rows="model.rows"
                        :total-row="model.totalRow"
                        :guard="model.guard"
                        :group-by="filters.groupBy"
                        :previous-label="previousLabel"
                        :total-label="`Total, ${model.rows.length} ${filters.reportType === 'by-region' ? 'regions' : 'companies'}`"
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
// period". Data only from useExchangeByPeriod.
import { computed, ref } from 'vue';
import InfoTip from '../../components/InfoTip/InfoTip.vue';
import { useKeepInView } from './keepInView.js';
import { useExport } from '../../stores/exports.js';
import { copyCurrentLink } from './urlState.js';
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
const emit = defineEmits(['mode', 'change', 'navigate']);

const { model, filters, metric, reload } = useExchangeByPeriod(props.query);
const cabinetHref = cabinetHrefOf(useActor());
const exporter = useExport();
const root = ref(null);

const forbidden = computed(() => model.value.status.state === 'forbidden');
const periodLabel = computed(() => model.value.status.periodLabel);
/** "by company" in the title follows the report type: by buyer, by seller, by region. */
const NAME_HEADER = { 'by-buyer': 'Buyer', 'by-seller': 'Seller', 'by-region': 'Region' };
const UNIT = { 'by-buyer': 'buyer', 'by-seller': 'seller', 'by-region': 'region' };
const title = computed(() => {
    const base = METRIC_TITLES[metric.value];
    const unit = UNIT[filters.reportType];
    return `${unit ? base.replace('by company', `by ${unit}`) : base}, ${periodLabel.value}`;
});
const previousLabel = computed(() => {
    const d = model.value.totalRow && model.value.totalRow.delta;
    return withoutYear(d && d.previousLabel);
});
/** The KPI of the chosen metric; Net (bought − sold) has no exchange total (its Total row prints "—"). */
const kpi = computed(() => (model.value.totalRow && model.value.totalRow.total !== null ? METRIC_KPI[metric.value] || null : null));

/** Metrics a report type can show: one-side views drop the other side and the net of both; regions drop the net. */
const METRICS_OF = {
    'by-buyer': ['netProfit', 'dspSpend'],
    'by-seller': ['netProfit', 'sspSpend'],
    'by-region': ['netProfit', 'dspSpend', 'sspSpend'],
};
const metricOptions = computed(() => {
    const allowed = METRICS_OF[filters.reportType];
    return allowed ? METRIC_OPTIONS.filter((o) => allowed.includes(o.value)) : METRIC_OPTIONS;
});

const keepTable = useKeepInView(() => document.querySelector('.body__title'), () => Boolean(model.value.status.refreshing));

function setFilters(change) {
    keepTable();
    Object.assign(filters, change);
    // A metric the new report type does not have falls back to net profit, in the same reload.
    if (change.reportType && !metricOptions.value.some((o) => o.value === metric.value)) {
        metric.value = 'netProfit';
        change = { ...change, metric: 'netProfit' };
    }
    emit('change', change);
}

function setMetric(value) {
    keepTable();
    metric.value = value;
    emit('change', { metric: value });
}

/** "Go to {cabinet}" of the forbidden state: the shell routes it. */
function goCabinet(event) {
    if (event) event.preventDefault();
    emit('navigate', cabinetHref);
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
.page--refreshing {
    opacity: 0.55;
    transition: opacity var(--motion-fast);
    pointer-events: none;
}

.switch-tip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
}

.export-error {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: 0 var(--layout-gutter);
    color: var(--color-loss);
}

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
