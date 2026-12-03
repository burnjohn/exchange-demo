<template>
    <section class="traffic" aria-labelledby="your-traffic-title" :aria-busy="busy ? 'true' : null" data-test="your-traffic">
        <div class="traffic__head">
            <div>
                <h2 id="your-traffic-title" class="traffic__title wide">Your traffic</h2>
                <p class="traffic__lead">{{ lead }}</p>
            </div>
            <div class="traffic__controls">
                <div v-if="sideOptions" class="ctl">
                    <span class="ctl__label">Side</span>
                    <span class="ctl__control">
                        <SegmentedControl label="Side of your traffic" :options="sideOptions" :value="state.side" @change="emit('side', $event)" />
                        <InfoTip label="Side" :text="SIDE_TIP" />
                    </span>
                </div>
                <div class="ctl">
                    <span class="ctl__label">Measure</span>
                    <span class="ctl__control">
                        <SegmentedControl label="Measure for the hour grid and the bars" :options="measureOptions" :value="state.measure" @change="emit('measure', $event)" />
                        <InfoTip label="Measure" :text="measureTip" />
                    </span>
                </div>
            </div>
        </div>

        <p class="traffic__note" data-test="traffic-note">{{ NOTE }}</p>

        <div v-if="stateName === 'loading'" class="traffic__loading">
            <p class="sr-only" role="status" aria-live="polite">Loading your traffic for {{ model.periodLabel }}…</p>
            <span v-for="h in [96, 180, 220]" :key="h" aria-hidden="true" class="skel" :style="{ height: `${h}px` }"></span>
        </div>

        <div v-else-if="stateName === 'error' && !model.side" role="alert" class="traffic__alert">
            <p class="traffic__message">Couldn't load your traffic. Your filters are kept.</p>
            <AppButton icon="retry" @click="emit('retry')">Try again</AppButton>
        </div>

        <template v-else-if="model.side">
            <div v-if="stateName === 'error'" role="alert" class="traffic__alert">
                <p class="traffic__message">Couldn't refresh your traffic. What is shown is out of date.</p>
                <AppButton icon="retry" @click="emit('retry')">Try again</AppButton>
            </div>
            <p v-if="model.partialNote" class="traffic__notice" role="status" data-test="partial">{{ model.partialNote }}</p>
            <p v-if="model.empty" class="traffic__notice" role="status" data-test="empty">{{ model.emptyText }}</p>
            <div v-else class="traffic__charts" :class="{ 'traffic__charts--stale': busy }">
                <FunnelChart v-bind="model.funnel" />
                <HourHeatmap v-bind="model.heatmap" />
                <div class="pair">
                    <RankedBars v-bind="model.countries" />
                    <RankedBars v-bind="model.devices" />
                </div>
            </div>
        </template>
    </section>
</template>

<script setup>
// "Your traffic" of a cabinet (traffic spec 2026-12-03-traffic-charts-v2 AC-6, AC-7, AC-24, AC-27): the funnel, the hour grid, the
// countries and the devices of the own side, a measure switch worded by the side, and for a company on both sides a side
// switch ("As a seller" first). Never margin or concentration: the view model of a cabinet has none. Takes the view model
// of useCabinetTraffic as props; the screen owns the store.
import { computed } from 'vue';
import AppButton from '../../components/AppButton/AppButton.vue';
import FunnelChart from '../../components/FunnelChart/FunnelChart.vue';
import HourHeatmap from '../../components/HourHeatmap/HourHeatmap.vue';
import InfoTip from '../../components/InfoTip/InfoTip.vue';
import RankedBars from '../../components/RankedBars/RankedBars.vue';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.vue';

const NOTE = 'Only your own traffic. You never see what the other side paid, the exchange margin or other companies.';
const SIDE_TIP = 'A company that buys and sells reads one side at a time: every chart below counts only that side.';

const props = defineProps({
    /** The traffic view model (stores/traffic.js `trafficModel`, or a skeleton with `status` only). */
    model: { type: Object, required: true },
    /** { measure: 'money' | 'impressions', side: 'buyer' | 'seller' } */
    state: { type: Object, required: true },
    /** [{ value, label }]: "Your spend" | "Your revenue", and "Impressions". */
    measureOptions: { type: Array, required: true },
    /** [{ value, label }] for a company on both sides; null for a buyer or seller. */
    sideOptions: { type: Array, default: null },
});
const emit = defineEmits(['measure', 'side', 'retry']);

const stateName = computed(() => props.model.status.state);
const busy = computed(() => Boolean(props.model.status.refreshing));
const lead = computed(() => `${props.model.periodLabel || props.model.status.periodLabel || ''}. It follows the period above.`);
const measureTip = computed(() => (props.state.side === 'buyer'
    ? 'What the hour grid and the bars add up: what you spent, or the number of impressions you bought.'
    : 'What the hour grid and the bars add up: what you earned, or the number of impressions you sold.'));
</script>

<style scoped>
.traffic {
    display: flex;
    flex-direction: column;
    gap: var(--space-9);
    margin-top: var(--space-11);
}

.traffic__head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-7) var(--space-8);
}

.traffic__title {
    margin: 0;
    font-size: var(--size-7xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.traffic__lead {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base-plus);
    color: var(--color-secondary);
}

.traffic__controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-7) var(--space-8);
}

.ctl {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.ctl__label {
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.ctl__control {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
}

.traffic__note {
    margin: 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
    max-width: 90ch;
}

.traffic__charts {
    display: flex;
    flex-direction: column;
    gap: var(--space-9);
}

.traffic__charts--stale {
    opacity: 0.6;
}

.pair {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr));
    gap: var(--space-9);
}

.traffic__loading {
    display: flex;
    flex-direction: column;
    gap: var(--space-9);
}

.skel {
    display: block;
    background: var(--color-surface-muted);
    border-radius: var(--radius-card);
}

.traffic__alert {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-6);
    padding: var(--space-9);
    border: 1px solid var(--color-loss);
    border-radius: var(--radius-card);
}

.traffic__message {
    margin: 0;
    font-size: var(--size-base);
}

.traffic__notice {
    margin: 0;
    padding: var(--space-9);
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--radius-card);
    font-size: var(--size-base);
}
</style>
