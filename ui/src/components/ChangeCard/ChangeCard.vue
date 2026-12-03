<template>
    <article class="card" :aria-label="`${kindLabel}: ${name}`" data-test="change-card">
        <div class="card__top">
            <span class="kind" :class="`kind--${kind}`">{{ kindLabel }}</span>
            <span class="card__sides">
                <SidePill v-for="side in sides" :key="side" :side="side" />
            </span>
        </div>
        <div class="card__main">
            <h3 class="card__name wide">{{ name }}</h3>
            <p class="card__text" data-test="sentence">{{ sentence }}</p>
        </div>
        <div role="table" :aria-label="`${name}, net profit in both periods`" class="cmp-table">
            <div role="row" class="cmp">
                <span role="cell" class="cmp__label">{{ withoutYear(previousLabel) }}</span>
                <span role="cell" class="cmp__track" aria-hidden="true"><span class="cmp__bar cmp__bar--previous" :style="{ width: `${previousWidth}%` }"></span></span>
                <span role="cell" class="r num">{{ previousValue }}</span>
            </div>
            <div role="row" class="cmp">
                <span role="cell" class="cmp__label cmp__label--now">{{ withoutYear(periodLabel) }}</span>
                <span role="cell" class="cmp__track" aria-hidden="true"><span class="cmp__bar" :class="{ 'is-loss': loss }" :style="{ width: `${currentWidth}%` }"></span></span>
                <span role="cell" class="r num" :class="{ 'is-loss': loss }">{{ currentValue }}</span>
            </div>
        </div>
        <div class="card__foot">
            <span class="num card__delta" :class="{ 'is-bad': bad }">{{ deltaText }}</span>
            <a :href="href" class="card__open" data-test="open" @click.prevent="emit('open', href)">Open in the report<span class="sr-only">: {{ name }}</span></a>
        </div>
    </article>
</template>

<script setup>
// One company that moved (what-changed spec AC-8): kind, company and its sides, one sentence with the numbers, net
// profit in both periods on one scale, the change in $ and %, and the link into the report. Everything arrives as
// props, already worded by the store; the card only lays it out.
import SidePill from '../SidePill/SidePill.vue';

defineProps({
    kind: { type: String, required: true, validator: (v) => ['loss', 'stopped', 'dropped', 'new', 'grew'].includes(v) },
    kindLabel: { type: String, required: true },
    name: { type: String, required: true },
    sides: { type: Array, default: () => [] },
    sentence: { type: String, required: true },
    previousLabel: { type: String, required: true },
    periodLabel: { type: String, required: true },
    previousValue: { type: String, required: true },
    currentValue: { type: String, required: true },
    /** Bar widths in percent, on one scale for the card. */
    previousWidth: { type: Number, default: 0 },
    currentWidth: { type: Number, default: 0 },
    loss: { type: Boolean, default: false },
    deltaText: { type: String, required: true },
    /** Dropped, stopped and loss-making read in the loss colour. */
    bad: { type: Boolean, default: false },
    /** "Open in the report": the Totals screen with this company selected, same period. */
    href: { type: String, default: '#' },
});
const emit = defineEmits(['open']);

/** 'Jun–Aug 2026' → 'Jun–Aug'. */
const withoutYear = (label) => String(label || '').replace(/\s*\d{4}/g, '').trim();
</script>

<style scoped>
.card {
    background: var(--color-surface);
    border-radius: var(--radius-card);
    padding: var(--space-9);
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    min-width: 0;
}

.card__top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-5);
    flex-wrap: wrap;
}

.card__sides {
    display: flex;
    gap: var(--space-2);
}

.kind {
    display: inline-block;
    padding: 3px var(--space-5);
    border-radius: var(--radius-pill);
    font-size: var(--size-sm-plus);
    font-weight: var(--weight-semibold);
}

.kind--loss,
.kind--dropped {
    background: var(--color-loss-pill);
    color: var(--color-loss-pill-ink);
}

.kind--stopped {
    background: var(--color-line);
    color: var(--color-ink-soft);
}

.kind--new {
    background: var(--color-bought-pill);
    color: var(--color-bought-pill-ink);
}

.kind--grew {
    background: var(--color-surface-muted);
    color: var(--color-ink);
}

.card__main {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.card__name {
    margin: 0;
    font-size: var(--size-4xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.card__text {
    margin: 0;
    font-size: var(--size-base-plus);
    color: var(--color-ink-soft);
    line-height: 1.45;
}

.cmp-table {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding-top: var(--space-6);
    border-top: 1px solid var(--color-line);
}

.cmp {
    display: grid;
    grid-template-columns: 76px minmax(0, 1fr) 72px;
    column-gap: var(--space-5);
    align-items: center;
    font-size: var(--size-md);
}

.cmp__label {
    color: var(--color-secondary);
}

.cmp__label--now {
    font-weight: var(--weight-semibold);
    color: var(--color-ink);
}

.cmp__track {
    display: block;
    height: 10px;
    background: var(--color-surface-muted);
    border-radius: 2px;
}

.cmp__bar {
    display: block;
    height: 10px;
    background: var(--color-ink);
    border-radius: 2px;
}

.cmp__bar--previous {
    background: var(--color-chart-muted);
}

.cmp__bar.is-loss {
    background: var(--color-loss);
}

.r {
    text-align: right;
}

.is-loss {
    color: var(--color-loss);
}

.card__foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-5);
    flex-wrap: wrap;
}

.card__delta {
    font-size: var(--size-md-plus);
    font-weight: var(--weight-semibold);
    color: var(--color-ink-soft);
}

.card__delta.is-bad {
    color: var(--color-loss);
}

.card__open {
    font-size: var(--size-md-plus);
    font-weight: var(--weight-semibold);
    color: var(--color-bought);
}

.card__open:hover {
    color: var(--color-link-hover);
}

.card__open:focus-visible {
    outline: var(--focus-width) solid var(--focus-color);
    outline-offset: var(--focus-offset);
}

</style>
