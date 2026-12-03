<template>
    <svg
        class="spark"
        :class="`spark--${variant}`"
        :width="width"
        :height="height"
        :viewBox="`0 0 ${width} ${height}`"
        role="img"
        :aria-label="label"
    >
        <line
            v-if="geo.hasNeg"
            class="spark__zero"
            data-test="zero"
            x1="0"
            :x2="width"
            :y1="geo.zy"
            :y2="geo.zy"
        ></line>
        <path class="spark__prev" :d="geo.prev"></path>
        <path class="spark__sel" :d="geo.sel"></path>
        <circle v-if="geo.end" class="spark__dot" :cx="geo.end[0]" :cy="geo.end[1]" :r="variant === 'row' ? 3 : 2.5"></circle>
    </svg>
</template>

<script>
const VARIANTS = ['row', 'endpoint'];
</script>

<script setup>
// 12-month net-profit sparkline of a table row (redesign AC-8): shape only, each row on its own scale; months of
// the selected period in ink, earlier ones muted, the last month as a dot, and a dashed loss-colour zero line when
// the series goes below zero. The aria-label (low and high in words) is given by the caller.
import { computed } from 'vue';

const props = defineProps({
    /** 12 monthly values (CompanyRow.sparkline). */
    values: { type: Array, required: true },
    /** How many trailing months are the selected period. */
    selectedCount: { type: Number, default: 3 },
    label: { type: String, required: true },
    variant: { type: String, default: 'row', validator: (v) => VARIANTS.includes(v) },
    width: { type: Number, default: 84 },
    height: { type: Number, default: 30 },
});

const geo = computed(() => {
    const vals = props.values.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0));
    const n = vals.length;
    if (!n) return { prev: '', sel: '', end: null, hasNeg: false, zy: 0 };
    const pad = 4;
    const hasNeg = vals.some((v) => v < 0);
    // As on the canvas: without losses the shape uses the range of the active months (zero months sit on the floor).
    const positive = vals.filter((v) => v > 0);
    const mn = hasNeg ? Math.min(...vals) : positive.length ? Math.min(...positive) : 0;
    const mx = Math.max(...vals, 0.001);
    const range = mx - mn || 1;
    const x = (i) => (n === 1 ? 0 : (i * props.width) / (n - 1));
    const y = (v) => pad + (props.height - 2 * pad) * (1 - (Math.max(v, mn) - mn) / range);
    const pts = vals.map((v, i) => [x(i), y(v)]);
    const d = (a) => a.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
    const cut = Math.max(0, n - props.selectedCount - 1);
    const last = pts[n - 1];
    return {
        prev: d(pts.slice(0, cut + 1)),
        sel: d(pts.slice(cut)),
        end: [last[0].toFixed(1), last[1].toFixed(1)],
        hasNeg,
        zy: y(0).toFixed(1),
    };
});
</script>

<style scoped>
.spark {
    overflow: visible;
    flex: none;
}

.spark path {
    fill: none;
    stroke-linejoin: round;
    stroke-linecap: round;
}

.spark__prev {
    stroke: var(--color-chart-muted);
    stroke-width: 1.5;
}

.spark__sel {
    stroke: var(--color-ink);
    stroke-width: 2.25;
}

.spark__dot {
    fill: var(--color-ink);
}

.spark--endpoint .spark__prev {
    stroke-width: 1.25;
}

.spark--endpoint .spark__sel {
    stroke: var(--color-ink-soft);
    stroke-width: 1.75;
}

.spark--endpoint .spark__dot {
    fill: var(--color-ink-soft);
}

.spark__zero {
    stroke: var(--color-loss);
    stroke-width: 1;
    stroke-dasharray: 2 2;
}
</style>
