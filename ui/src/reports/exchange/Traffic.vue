<template>
    <div class="screen">
        <AppHeader v-bind="header" routed @navigate="emit('navigate', $event)" />

        <section v-if="!forbidden" aria-label="Filters" class="filters">
            <SelectField label="Period" :tip="TIPS.period" :options="filters.options.periods" :value="filters.period" @change="setFilters({ period: $event })" />
            <SelectField label="Company and side" :tip="TIPS.company" :options="companyOptions()" :value="filters.company" @change="setFilters({ company: $event })" />
            <SelectField label="Account manager" :tip="TIPS.manager" :options="managers" :value="filters.managerId" @change="setFilters({ managerId: $event })" />
            <div class="measure">
                <span class="measure__label">Measure</span>
                <span class="measure__control">
                    <SegmentedControl label="Measure for the heatmap and the bars" :options="filters.options.measures" :value="filters.measure" @change="setFilters({ measure: $event })" />
                    <InfoTip label="Measure" :text="TIPS.measure" />
                </span>
            </div>
        </section>

        <div class="page" :class="{ 'page--refreshing': model.status.refreshing }" :aria-busy="model.status.refreshing ? 'true' : null">
            <ReportState :status="model.status" context="exchange" :cabinet-href="cabinetHref" @retry="reload" @go-to-cabinet="goCabinet">
                <template v-if="model.side">
                    <div class="head">
                        <h1 class="head__title wide">{{ model.headline.title }}</h1>
                        <p class="head__lead">{{ model.headline.subtitle }}</p>
                    </div>

                    <p v-if="model.partialNote" class="notice" role="status" data-test="partial">{{ model.partialNote }}</p>

                    <p v-if="model.empty" class="notice" role="status" data-test="empty">{{ model.emptyText }}</p>
                    <template v-else>
                        <FunnelChart v-bind="model.funnel" />
                        <HourHeatmap v-bind="model.heatmap" />
                        <div class="pair">
                            <RankedBars v-bind="model.countries" />
                            <RankedBars v-bind="model.devices" />
                        </div>
                    </template>

                    <ConcentrationCard v-if="model.concentration" v-bind="model.concentration" />
                </template>
            </ReportState>
        </div>
    </div>
</template>

<script setup>
// Traffic (exchange only; traffic spec 2026-12-03-traffic-charts-v2 AC-1 … AC-4, AC-24): the funnel, the hour × weekday
// heatmap, countries and devices, and margin and concentration, for the whole exchange, one company's side or one account
// manager. The filters are the URL's: what the person changes goes out as `sync-query` for the app shell to write. Data
// only from useTraffic; a buyer or seller that opens it sees the forbidden state with a link to its cabinet.
import { computed } from 'vue';
import { useActor } from '../../access/actor.js';
import AppHeader from '../../components/AppHeader/AppHeader.vue';
import ConcentrationCard from '../../components/ConcentrationCard/ConcentrationCard.vue';
import FunnelChart from '../../components/FunnelChart/FunnelChart.vue';
import HourHeatmap from '../../components/HourHeatmap/HourHeatmap.vue';
import InfoTip from '../../components/InfoTip/InfoTip.vue';
import RankedBars from '../../components/RankedBars/RankedBars.vue';
import ReportState from '../../components/ReportState/ReportState.vue';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.vue';
import SelectField from '../../components/SelectField/SelectField.vue';
import { useTraffic } from '../../stores/useTraffic.js';
import { cabinetHrefOf, exchangeHeader } from '../screenHeader.js';
import { TRAFFIC_TIPS as TIPS } from './exchangeCopy.js';
import { trafficStateToQuery } from './urlState.js';

const props = defineProps({
    /** First filters: { period, company: '12:buyer', managerId, measure }. */
    query: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['navigate', 'sync-query']);

const actor = useActor();
const { model, filters, reload, companyOptions } = useTraffic({ ...props.query });
const cabinetHref = cabinetHrefOf(actor);
const header = computed(() => exchangeHeader(actor, 'traffic'));
const forbidden = computed(() => model.value.status.state === 'forbidden');
const managers = computed(() => [{ value: null, label: 'All managers' }, ...filters.options.managers.map((m) => ({ value: m.id, label: m.name }))]);
const defaultPeriod = computed(() => filters.options.periods[0].value);


function setFilters(change) {
    Object.assign(filters, change);
    emit('sync-query', trafficStateToQuery({
        period: filters.period === defaultPeriod.value ? undefined : filters.period,
        company: filters.company,
        managerId: filters.managerId,
        measure: filters.measure,
    }));
}

function goCabinet(event) {
    if (event) event.preventDefault();
    emit('navigate', cabinetHref);
}
</script>

<style scoped>
.screen {
    min-height: 100vh;
    background: var(--color-ground);
    color: var(--color-ink);
    font-family: var(--font-family);
}

.filters {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-7) var(--space-8);
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: var(--space-9) var(--layout-gutter);
}

.measure {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.measure__label {
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.measure__control {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
}

.page {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: 0 var(--layout-gutter) 56px;
    display: flex;
    flex-direction: column;
    gap: var(--space-9);
}

.page--refreshing {
    opacity: 0.6;
}

.head__title {
    margin: 0;
    font-size: var(--size-7xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.head__lead {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base-plus);
    color: var(--color-secondary);
    max-width: 90ch;
}

.pair {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 560px), 1fr));
    gap: var(--space-9);
}

.notice {
    margin: 0;
    padding: var(--space-9);
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--radius-card);
    font-size: var(--size-base);
}
</style>
