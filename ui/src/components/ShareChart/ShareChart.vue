<template>
    <figure class="share">
        <figcaption class="share__title">{{ title }}</figcaption>
        <p v-if="!slices.length" class="share__empty">No data to draw.</p>
        <div v-else class="share__body">
            <svg class="share__svg" :viewBox="`0 0 ${SIZE} ${SIZE}`" role="img" :aria-label="`${title}: share of ${slices.length} slices`">
                <path
                    v-for="(slice, i) in drawn"
                    :key="slice.name"
                    :d="slice.path"
                    class="share__slice"
                    :class="{ 'share__slice--dim': focus !== null && focus !== i }"
                    :style="{ fill: colourOf(i, slice) }"
                    @mouseenter="focus = i"
                    @mouseleave="focus = null"
                />
                <text :x="SIZE / 2" :y="SIZE / 2 - 4" text-anchor="middle" class="share__centre-label">{{ measure }}</text>
                <text :x="SIZE / 2" :y="SIZE / 2 + 18" text-anchor="middle" class="share__centre-value">{{ formatNumber(Math.round(total)) }}</text>
            </svg>
            <ol class="share__legend">
                <li
                    v-for="(slice, i) in slices"
                    :key="slice.name"
                    class="share__row"
                    :class="{ 'share__row--on': focus === i }"
                    @mouseenter="focus = i"
                    @mouseleave="focus = null"
                >
                    <span class="sw" :style="{ background: colourOf(i, slice) }" aria-hidden="true"></span>
                    <span class="share__name">{{ slice.name }}</span>
                    <span class="share__value num">{{ formatNumber(Math.round(slice.value)) }}</span>
                    <span class="share__pct num">{{ percentOf(slice.value) }}</span>
                </li>
            </ol>
        </div>
    </figure>
</template>

<script setup>
// Kit share chart of the S6 reports (replaces the Google pie): the rows of buildShareChartRows() — the top 20
// names plus an "Other" slice with the rest (reports/shareChart.js) — as a donut and a legend with value and
// share. Slices with a value of zero or less have no arc (a pie cannot show them); they stay in the legend.
import { computed, ref } from 'vue';
import { arcPaths, SIZE } from '../ShareDonut/donut.js';
import { OTHER_LABEL } from '../../reports/shareChart.js';
import { formatNumber } from '../../reports/format.js';

const props = defineProps({
    title: { type: String, default: '' },
    /** [['Name', measure], [name, value], …] */
    rows: { type: Array, required: true },
});

const COLOURS = 10;
const focus = ref(null);

const measure = computed(() => String((props.rows[0] || [])[1] || ''));
const slices = computed(() => props.rows.slice(1).map(([name, value]) => ({ name: String(name), value: Number(value) || 0 })));
const total = computed(() => slices.value.reduce((sum, s) => sum + Math.max(s.value, 0), 0));
const drawn = computed(() => {
    const paths = arcPaths(slices.value.map((s) => Math.max(s.value, 0)));
    return slices.value.map((s, i) => ({ ...s, path: paths[i] })).filter((s) => s.path);
});

const colourOf = (i, slice) => (slice.name === OTHER_LABEL || i === 19 ? 'var(--color-chart-muted)' : `var(--color-series-${(i % COLOURS) + 1})`);
const percentOf = (value) => (total.value > 0 && value > 0 ? `${((value / total.value) * 100).toFixed(1)} %` : '—');
</script>

<style scoped>
.share {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 0;
    margin: 0;
}

.share__title {
    font-size: var(--size-2xl);
    font-weight: var(--weight-semibold);
    color: var(--color-ink);
}

.share__empty {
    margin: 0;
    color: var(--color-secondary);
}

.share__body {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--space-9);
}

.share__svg {
    flex: 0 0 auto;
    width: 240px;
    height: 240px;
}

.share__slice {
    stroke: var(--color-surface);
    stroke-width: 1;
}

.share__slice--dim {
    opacity: 0.3;
}

.share__centre-label {
    font-size: 12px;
    fill: var(--color-secondary);
}

.share__centre-value {
    font-size: 18px;
    font-weight: var(--weight-bold);
    fill: var(--color-ink);
}

.share__legend {
    flex: 1 1 240px;
    max-height: 360px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
}

.share__row {
    display: grid;
    grid-template-columns: 14px 1fr auto 64px;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-md);
    font-size: var(--size-sm-plus);
    color: var(--color-ink-soft);
}

.share__row--on {
    background: var(--color-surface-muted);
    color: var(--color-ink);
}

.share__name {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.share__value,
.share__pct {
    text-align: right;
}
</style>
