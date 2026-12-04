<template>
    <ChartCard :title="title" :lead="lead" :level="level" :sentence="sentence" :table="table" :table-label="title">
        <div class="scroll" tabindex="0">
            <div role="table" :aria-label="aria" class="bars">
                <div v-for="row in rows" :key="row.key" role="row" class="row" :class="{ 'row--other': row.muted }" :data-row="row.key">
                    <span role="cell" class="row__label">{{ row.label }}</span>
                    <span role="cell" class="row__bar">
                        <span class="track" aria-hidden="true">
                            <span class="bar" :style="{ width: `${row.width}%`, background: row.muted ? 'var(--color-chart-muted)' : color }"></span>
                        </span>
                    </span>
                    <span role="cell" class="row__value num">{{ row.valueText }}</span>
                    <span role="cell" class="row__share num">{{ row.shareText }}</span>
                    <span role="cell" class="row__change num" :data-change="row.change.kind">{{ row.change.text }}</span>
                </div>
            </div>
        </div>
    </ChartCard>
</template>

<script setup>
// Ranked bars of the traffic (spec 2026-12-03-traffic-charts-v2 AC-16, AC-17, AC-25): one row per country or device with
// its amount, its share of the total and the change of that share in pp ("New" when it had none). The lead states the
// total the bars add up to. The rows are already worded (reports/traffic.js barRows); this component lays them out.
import { computed } from 'vue';
import ChartCard from '../ChartCard/ChartCard.vue';

const TONES = { ink: 'var(--color-ink)', bought: 'var(--color-bought)', sold: 'var(--color-sold)' };

const props = defineProps({
    /** barRows() of reports/traffic.js */
    rows: { type: Array, required: true },
    title: { type: String, required: true },
    /** "8 largest, the rest in Other. Bars add up to $268.4K." */
    lead: { type: String, default: '' },
    /** Accessible name of the table: what the bars say. */
    aria: { type: String, required: true },
    sentence: { type: String, default: '' },
    tone: { type: String, default: 'ink', validator: (v) => ['ink', 'bought', 'sold'].includes(v) },
    table: { type: Object, default: null },
    level: { type: Number, default: 2 },
});

const color = computed(() => TONES[props.tone]);
</script>

<style scoped>
.scroll {
    overflow-x: auto;
}

.bars {
    min-width: 440px;
}

.row {
    display: grid;
    grid-template-columns: minmax(110px, 150px) minmax(0, 1fr) 72px 56px 84px;
    column-gap: var(--space-6);
    align-items: center;
    padding: var(--space-3) 0;
    font-size: var(--size-base);
}

.row__label {
    overflow-wrap: anywhere;
}

.row--other .row__label {
    color: var(--color-ink-soft);
}

.track {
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

.row__value {
    text-align: right;
    font-weight: var(--weight-semibold);
}

.row__share {
    text-align: right;
    color: var(--color-ink-soft);
}

.row__change {
    text-align: right;
    font-size: var(--size-md);
    color: var(--color-ink-soft);
}
</style>
