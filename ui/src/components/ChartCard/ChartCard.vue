<template>
    <section class="card" :aria-labelledby="titleId">
        <div class="card__head">
            <div class="card__titles">
                <component :is="`h${level}`" :id="titleId" class="card__title">{{ title }}</component>
                <p v-if="lead" class="card__lead" data-test="lead">{{ lead }}</p>
            </div>
            <button
                v-if="table"
                type="button"
                class="card__toggle"
                title="Show the same numbers as a table, or go back to the chart"
                :aria-controls="bodyId"
                @click="asTable = !asTable"
            >
                {{ asTable ? 'Show as chart' : 'Show as table' }}
            </button>
        </div>
        <slot name="notice" />
        <div :id="bodyId" class="card__body">
            <ChartTable v-if="table && asTable" :label="tableLabel || title" :columns="table.columns" :rows="table.rows" />
            <slot v-else />
        </div>
        <p v-if="sentence" class="card__sentence" data-test="sentence">{{ sentence }}</p>
        <slot name="foot" />
    </section>
</template>

<script>
let seq = 0;
</script>

<script setup>
// Card shell of the traffic charts (spec 2026-12-03-traffic-charts-v2 AC-25): a titled region with its lead, a
// "Show as table" toggle that swaps the chart for the same numbers as text, and the one sentence under the chart.
// The chart itself is the default slot. The words come from reports/traffic.js through the screen's store.
import { ref } from 'vue';
import ChartTable from '../ChartTable/ChartTable.vue';

defineProps({
    title: { type: String, required: true },
    /** One line under the title: what the numbers are, for which period. */
    lead: { type: String, default: '' },
    /** Heading level of the title (2 on a screen of its own, 3 inside a cabinet section). */
    level: { type: Number, default: 2, validator: (v) => v === 2 || v === 3 },
    /** One sentence under the chart. */
    sentence: { type: String, default: '' },
    /** { columns, rows } of the same numbers as text; without it the card has no toggle. */
    table: { type: Object, default: null },
    /** Accessible name of the table; defaults to the title. */
    tableLabel: { type: String, default: '' },
});

seq += 1;
const titleId = `chart-card-${seq}`;
const bodyId = `chart-card-${seq}-body`;
const asTable = ref(false);
</script>

<style scoped>
.card {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    min-width: 0;
    padding: var(--space-10) var(--space-11);
    border-radius: var(--radius-card);
    background: var(--color-surface);
}

.card__head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-6);
}

.card__title {
    margin: 0;
    font-size: var(--size-3xl);
    font-weight: var(--weight-bold);
}

.card__lead {
    margin: var(--space-2) 0 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
}

.card__toggle {
    padding: var(--space-2) 0;
    border: 0;
    background: none;
    font-size: var(--size-md-plus);
    color: var(--color-bought);
    text-decoration: underline;
    cursor: pointer;
}

.card__toggle:hover {
    color: var(--color-link-hover);
}

.card__body {
    min-width: 0;
}

.card__sentence {
    margin: 0;
    padding-top: var(--space-7);
    border-top: 1px solid var(--color-line);
    font-size: var(--size-base-plus);
    color: var(--color-ink-soft);
}
</style>
