<template>
    <span class="tip" @mouseenter="open = true" @mouseleave="open = false">
        <button
            type="button"
            class="tip__button"
            :aria-label="`About ${label}`"
            :aria-describedby="id"
            @focus="open = true"
            @blur="open = false"
            @click="open = !open"
            @keydown.esc="open = false"
        >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" />
                <path d="M12 11v6" stroke-linecap="round" />
                <circle cx="12" cy="7.5" r="0.6" fill="currentColor" />
            </svg>
        </button>
        <span :id="id" role="tooltip" class="tip__bubble" :class="{ 'tip__bubble--open': open, 'tip__bubble--end': align === 'end' }">{{ text }}</span>
    </span>
</template>

<script>
let seq = 0;
</script>

<script setup>
// Explanation tooltip (financial-report-views.md §6): a real button that shows the text on hover, focus or click
// and hides it on Escape. The text is always the button's description, so screen readers get it without opening.
import { ref } from 'vue';

defineProps({
    /** What the tip explains, for the button name: "About Net profit". */
    label: { type: String, required: true },
    text: { type: String, required: true },
    /** 'end' anchors the bubble to the right edge (last column of a table), so it never widens the scroll box. */
    align: { type: String, default: 'center' },
});

seq += 1;
const id = `infotip-${seq}`;
const open = ref(false);
</script>

<style scoped>
.tip {
    position: relative;
    display: inline-flex;
    vertical-align: middle;
}

.tip__button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--color-secondary);
    cursor: help;
}

.tip__button:hover {
    color: var(--color-ink);
}

.tip__bubble {
    position: absolute;
    z-index: 10;
    top: calc(100% + var(--space-2));
    left: 50%;
    width: max-content;
    max-width: 280px;
    padding: var(--space-4) var(--space-5);
    border-radius: var(--radius-control);
    background: var(--color-ink);
    color: var(--color-surface);
    font-size: var(--size-sm-plus);
    font-weight: var(--weight-regular);
    line-height: 1.4;
    white-space: normal;
    text-align: left;
    transform: translateX(-50%);
    /* Closed: no box at all, so a hidden bubble never adds scroll width; aria-describedby still reads it. */
    display: none;
}

.tip__bubble--end {
    left: auto;
    right: 0;
    transform: none;
}

.tip__bubble--open {
    display: block;
}
</style>
