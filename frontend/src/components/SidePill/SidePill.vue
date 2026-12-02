<template>
    <span class="pill" :class="`pill--${side}`">{{ text }}</span>
</template>

<script setup>
// Side of a trade by its label (redesign AC-2, AC-34): Buyer in the bought tint, Seller in the sold tint; the
// word carries the meaning, the colour only repeats it.
import { computed } from 'vue';

const props = defineProps({
    side: { type: String, required: true, validator: (v) => ['buyer', 'seller'].includes(v) },
    label: { type: String, default: '' },
});

const text = computed(() => props.label || (props.side === 'buyer' ? 'Buyer' : 'Seller'));
</script>

<style scoped>
.pill {
    display: inline-block;
    font-size: var(--size-xs);
    font-weight: var(--weight-semibold);
    padding: 3px var(--space-4);
    border-radius: var(--radius-pill);
    line-height: 1.2;
    white-space: nowrap;
}

.pill--buyer {
    background: var(--color-bought-pill);
    color: var(--color-bought-pill-ink);
}

.pill--seller {
    background: var(--color-sold-pill);
    color: var(--color-sold-pill-ink);
}
</style>
