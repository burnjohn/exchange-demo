<template>
    <span v-if="loss" class="delta pill pill--loss">
        <span aria-hidden="true">▼ Loss</span><span class="sr-only">Loss-making in this period</span>
    </span>
    <span v-else-if="parts.tone === 'new'" class="delta pill" :class="newClass">New</span>
    <span v-else-if="parts.tone === 'lost'" class="delta pill pill--lost">Lost</span>
    <span v-else class="delta num" :class="[`delta--${parts.tone}`, { 'delta--strong': strong }]">
        <span v-if="parts.arrow" aria-hidden="true">{{ parts.arrow }} </span><span v-if="parts.arrow" class="sr-only">{{ direction }} </span>{{ parts.text }}
    </span>
</template>

<script setup>
// Δ vs the previous period (redesign AC-10, AC-34): ▲/▼ plus the word for screen readers, "New" when the
// previous period was zero, "Lost" when the current one is, and the "Loss" badge for a loss-making row (with its
// screen-reader text). Colour is never the only signal.
import { computed } from 'vue';
import { deltaParts } from '../format/index.js';

const props = defineProps({
    /** Delta of viewModels.js: { kind, percent, points?, previous } */
    delta: { type: Object, default: null },
    /** The row is loss-making in this period: shows "▼ Loss" instead of the change. */
    loss: { type: Boolean, default: false },
    /** Bold ink, as in the hero line ("▲ 6.8% vs …"). */
    strong: { type: Boolean, default: false },
    /** Down in the loss colour (rows) or in ink (hero, KPI tiles). */
    toneDown: { type: Boolean, default: true },
    /** "New" pill in the side tint of a cabinet: 'buyer' (default) or 'seller'. */
    side: { type: String, default: 'buyer', validator: (v) => ['buyer', 'seller'].includes(v) },
});

const parts = computed(() => {
    const p = deltaParts(props.delta);
    return !props.toneDown && p.tone === 'down' ? { ...p, tone: 'down-plain' } : p;
});
const direction = computed(() => (parts.value.arrow === '▲' ? 'up' : 'down'));
const newClass = computed(() => (props.side === 'seller' ? 'pill--new-seller' : 'pill--new'));
</script>

<style scoped>
.delta {
    white-space: nowrap;
}

.delta--down {
    color: var(--color-loss);
}

.delta--none {
    color: var(--color-secondary);
}

.delta--strong {
    color: var(--color-ink);
    font-weight: var(--weight-bold);
}

.delta--strong.delta--down {
    color: var(--color-loss);
}

.pill {
    display: inline-block;
    font-size: var(--size-xs);
    font-weight: var(--weight-semibold);
    padding: 3px var(--space-4);
    border-radius: var(--radius-pill);
    line-height: 1.2;
}

.pill--loss {
    background: var(--color-loss-pill);
    color: var(--color-loss-pill-ink);
}

.pill--new {
    background: var(--color-bought-pill);
    color: var(--color-bought-pill-ink);
}

.pill--new-seller {
    background: var(--color-sold-pill);
    color: var(--color-sold-pill-ink);
}

.pill--lost {
    background: var(--color-surface-seg);
    color: var(--color-ink);
}
</style>
