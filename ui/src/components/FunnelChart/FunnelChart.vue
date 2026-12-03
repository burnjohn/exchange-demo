<template>
    <ChartCard :title="title" :lead="lead" :level="level" :sentence="sentence" :table="table" :table-label="title">
        <div class="scroll" tabindex="0">
            <div role="table" :aria-label="aria" class="funnel">
                <div role="row" class="row row--head">
                    <span role="columnheader">Step</span>
                    <span role="columnheader" class="r">Count</span>
                    <span role="columnheader">Share of the step before</span>
                    <span role="columnheader" class="r">Of first step</span>
                    <span role="columnheader" class="r">Change</span>
                </div>
                <div v-for="row in rows" :key="row.step" role="row" class="row" :data-step="row.step">
                    <span role="cell" class="row__label">{{ row.label }}</span>
                    <span role="cell" class="row__count num wide">{{ row.countText }}</span>
                    <span role="cell" class="row__rate">
                        <span class="track" aria-hidden="true">
                            <span class="bar" :class="{ 'bar--first': row.first }" :style="{ width: `${row.width}%`, background: row.first ? '' : color }"></span>
                        </span>
                        <span class="row__rate-text num">{{ row.rateText }}</span>
                    </span>
                    <span role="cell" class="r num row__first">{{ row.ofFirstText }}</span>
                    <span role="cell" class="r num row__change" :class="{ 'is-bad': row.change.bad }" :data-change="row.change.kind">{{ row.change.text }}</span>
                </div>
            </div>
        </div>
    </ChartCard>
</template>

<script setup>
// Funnel of the traffic (spec 2026-12-03-traffic-charts-v2 AC-8 … AC-11, AC-25): one row per step with its count,
// a bar and the rate against the step before, the rate against the first step and the change in pp. A drop of
// more than 1 pp is in the loss colour together with its arrow (never the colour alone). Everything is already
// computed and worded in `rows` (reports/traffic.js funnelRows); this component only lays it out.
import { computed } from 'vue';
import ChartCard from '../ChartCard/ChartCard.vue';

const TONES = { ink: 'var(--color-ink)', bought: 'var(--color-bought)', sold: 'var(--color-sold)' };

const props = defineProps({
    /** funnelRows() of reports/traffic.js */
    rows: { type: Array, required: true },
    title: { type: String, default: 'Where the traffic goes' },
    /** "Each step against the one before it. Change against Jun–Aug 2026." */
    lead: { type: String, default: '' },
    /** The one sentence under the funnel (funnelSentence). */
    sentence: { type: String, default: '' },
    /** Accessible name of the table: what the funnel says (funnelAria). */
    aria: { type: String, required: true },
    /** The side's colour: buyer ultramarine, seller saffron, exchange ink. */
    tone: { type: String, default: 'ink', validator: (v) => ['ink', 'bought', 'sold'].includes(v) },
    /** { columns, rows } for "Show as table" (funnelTable). */
    table: { type: Object, default: null },
    level: { type: Number, default: 2 },
});

const color = computed(() => TONES[props.tone]);
</script>

<style scoped>
.scroll {
    overflow-x: auto;
}

.funnel {
    min-width: 600px;
}

.row {
    display: grid;
    grid-template-columns: 170px 90px minmax(0, 1fr) 100px 100px;
    column-gap: var(--space-8);
    align-items: center;
    padding: var(--space-6) 0;
    border-top: 1px solid var(--color-line);
    font-size: var(--size-base);
}

.row--head {
    padding: 0 0 var(--space-2);
    border-top: 0;
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
}

.r {
    text-align: right;
}

.row__label {
    font-weight: var(--weight-semibold);
}

.row__count {
    text-align: right;
    font-size: var(--size-2xl);
    font-weight: var(--weight-bold);
}

.row__rate {
    display: flex;
    align-items: center;
    gap: var(--space-6);
}

.row__rate-text {
    min-width: 84px;
    font-size: var(--size-md-plus);
    color: var(--color-ink-soft);
}

.track {
    flex: 1 1 auto;
    display: block;
    height: 14px;
    border-radius: var(--radius-sm);
    background: var(--color-surface-muted);
    overflow: hidden;
}

.bar {
    display: block;
    height: 14px;
}

.bar--first {
    background: var(--color-chart-muted);
}

.row__first {
    color: var(--color-secondary);
}

.row__change {
    font-weight: var(--weight-semibold);
    color: var(--color-ink-soft);
}

.row__change.is-bad {
    color: var(--color-loss);
}
</style>
