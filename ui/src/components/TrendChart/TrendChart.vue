<template>
    <figure class="trend">
        <figcaption class="trend__title">{{ title }}</figcaption>
        <p v-if="!series.length || !periods.length" class="trend__empty">No data to draw.</p>
        <template v-else>
            <svg class="trend__svg" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="`${title}: ${series.length} lines over ${periods.length} periods`">
                <g class="trend__grid">
                    <template v-for="tick in ticks">
                        <line :key="`l${tick.value}`" :x1="PAD_L" :x2="W - PAD_R" :y1="tick.y" :y2="tick.y" />
                        <text :key="`t${tick.value}`" class="trend__tick" :x="PAD_L - 8" :y="tick.y + 4" text-anchor="end">{{ tick.label }}</text>
                    </template>
                </g>
                <text
                    v-for="(period, i) in periods"
                    v-show="showLabel(i)"
                    :key="`p${period}`"
                    class="trend__tick"
                    :transform="`translate(${x(i)} ${H - PAD_B + 14}) rotate(35)`"
                >
                    {{ period }}
                </text>
                <path
                    v-for="(line, s) in series"
                    :key="line.name"
                    class="trend__line"
                    :class="{ 'trend__line--dim': focus !== null && focus !== s, 'trend__line--on': focus === s }"
                    :d="line.path"
                    :style="{ stroke: colourOf(s) }"
                    :stroke-dasharray="dashOf(s)"
                />
            </svg>
            <ul class="trend__legend">
                <li v-for="(line, s) in series" :key="line.name">
                    <button
                        type="button"
                        class="trend__key"
                        :aria-pressed="focus === s ? 'true' : 'false'"
                        @click="focus = focus === s ? null : s"
                    >
                        <svg width="22" height="8" aria-hidden="true"><line x1="0" x2="22" y1="4" y2="4" :style="{ stroke: colourOf(s) }" stroke-width="3" :stroke-dasharray="dashOf(s)" /></svg>
                        {{ line.name }}
                    </button>
                </li>
            </ul>
        </template>
    </figure>
</template>

<script setup>
// Kit line chart of the S6 reports (replaces the Google line chart): one line per name over the periods, from
// rows in the shape [['date', name1, name2, …], [period, v1, v2, …], …]. Pure SVG, no network. A legend entry
// is a button that brings its line forward. The last of 20 lines (the smallest) is drawn muted, as before.
import { computed, ref } from 'vue';
import { formatNumber } from '../../reports/format.js';

const props = defineProps({
    title: { type: String, default: '' },
    /** Rows as trendRows() of reports/pivot.js returns them. */
    rows: { type: Array, required: true },
});

const W = 900;
const H = 380;
const PAD_L = 84;
const PAD_R = 16;
const PAD_T = 12;
const PAD_B = 70;
const COLOURS = 10;

const focus = ref(null);

const names = computed(() => (props.rows[0] || []).slice(1));
const periods = computed(() => props.rows.slice(1).map((row) => String(row[0])));
const values = computed(() => props.rows.slice(1).map((row) => row.slice(1).map((v) => Number(v) || 0)));

const range = computed(() => {
    const all = values.value.flat();
    let min = Math.min(0, ...all);
    let max = Math.max(0, ...all);
    if (min === max) max = min + 1;
    return { min, max };
});

function niceStep(span) {
    const raw = span / 5;
    const power = 10 ** Math.floor(Math.log10(raw));
    const n = raw / power;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * power;
}

const y = (v) => PAD_T + (1 - (v - range.value.min) / (range.value.max - range.value.min)) * (H - PAD_T - PAD_B);
const x = (i) => (periods.value.length <= 1 ? (PAD_L + W - PAD_R) / 2 : PAD_L + (i / (periods.value.length - 1)) * (W - PAD_L - PAD_R));

const ticks = computed(() => {
    const step = niceStep(range.value.max - range.value.min);
    const out = [];
    for (let v = Math.ceil(range.value.min / step) * step; v <= range.value.max + 1e-9; v += step) {
        out.push({ value: v, y: y(v), label: formatNumber(Math.round(v)) });
    }
    return out;
});

const series = computed(() => names.value.map((name, s) => ({
    name,
    path: values.value.map((row, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(row[s]).toFixed(1)}`).join(' '),
})));

const showLabel = (i) => {
    const every = Math.ceil(periods.value.length / 16);
    return i % every === 0 || i === periods.value.length - 1;
};

const colourOf = (s) => (s === 19 ? 'var(--color-chart-muted)' : `var(--color-series-${(s % COLOURS) + 1})`);
const dashOf = (s) => (s >= COLOURS && s !== 19 ? '6 4' : null);
</script>

<style scoped>
.trend {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 0;
    margin: 0;
}

.trend__title {
    font-size: var(--size-2xl);
    font-weight: var(--weight-semibold);
    color: var(--color-ink);
}

.trend__empty {
    margin: 0;
    color: var(--color-secondary);
}

.trend__svg {
    width: 100%;
    height: auto;
}

.trend__grid line {
    stroke: var(--color-line-grid);
    stroke-dasharray: 3 4;
}

.trend__tick {
    font-size: 11px;
    fill: var(--color-secondary);
}

.trend__line {
    fill: none;
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
}

.trend__line--dim {
    opacity: 0.15;
}

.trend__line--on {
    stroke-width: 3.5;
}

.trend__legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-6);
    margin: 0;
    padding: 0;
    list-style: none;
}

.trend__key {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-1) var(--space-2);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    font-size: var(--size-sm-plus);
    color: var(--color-ink-soft);
    cursor: pointer;
}

.trend__key[aria-pressed='true'] {
    background: var(--color-surface-muted);
    color: var(--color-ink);
    font-weight: var(--weight-semibold);
}
</style>
