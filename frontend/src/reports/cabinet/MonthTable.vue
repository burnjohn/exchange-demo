<template>
    <section id="table" class="mtable">
        <h2 class="mtable__title wide">Month by month</h2>
        <div class="mtable__box">
            <div ref="table" role="table" :aria-label="ariaLabel" class="tbl" tabindex="-1" :style="{ '--cols': columns.length - 1 }">
                <div role="row" class="tr tr--head">
                    <span v-for="c in columns" :key="c.key" role="columnheader">{{ c.label }}</span>
                </div>
                <div v-for="row in rows" :key="row.label" role="row" class="tr num">
                    <span role="cell">{{ row.label }}</span>
                    <span v-for="c in valueColumns" :key="c.key" role="cell">
                        <DeltaBadge v-if="c.format === 'delta'" :delta="row[c.key]" :tone-down="false" :side="side" />
                        <template v-else>{{ show(c, row[c.key]) }}</template>
                    </span>
                </div>
                <div v-if="total" role="row" class="tr tr--total num">
                    <span role="cell">Total</span>
                    <span v-for="c in valueColumns" :key="c.key" role="cell">{{ c.format === 'delta' ? '' : show(c, total[c.key]) }}</span>
                </div>
            </div>
        </div>
        <p class="mtable__note">{{ note }}</p>
    </section>
</template>

<script setup>
// Month table of the cabinets (canvas Buyer, Seller, Both: "Month by month"): the text alternative the chart's
// "Show as table" points to (redesign AC-24). Presentational: rows and columns in, nothing computed but format.
import { computed, ref } from 'vue';
import DeltaBadge from '../../components/DeltaBadge/DeltaBadge.vue';
import { countCompact, moneyCents, moneyFull } from '../../components/format/index.js';

const props = defineProps({
    /** [{ key, label, format: 'money' | 'signed' | 'count' | 'cents' | 'delta' }]; the first column is the month. */
    columns: { type: Array, required: true },
    /** [{ label, …values by column key }] newest first */
    rows: { type: Array, required: true },
    /** Total row by column key, or null. */
    total: { type: Object, default: null },
    ariaLabel: { type: String, required: true },
    /** Tint of a "New" change pill: the cabinet's side. */
    side: { type: String, default: 'buyer' },
    note: { type: String, default: 'Figures update every few minutes. The current month is incomplete.' },
});

const table = ref(null);
const valueColumns = computed(() => props.columns.slice(1));

const FORMAT = {
    money: (v) => moneyFull(v),
    signed: (v) => moneyFull(v, { signed: true }),
    count: countCompact,
    cents: moneyCents,
};
const show = (column, value) => FORMAT[column.format](value);

/** "Show as table": brings the table into view and gives it focus. */
function focus() {
    table.value.scrollIntoView({ block: 'start' });
    table.value.focus({ preventScroll: true });
}

defineExpose({ focus });
</script>

<style scoped>
.mtable {
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
}

.mtable__title {
    margin: 0;
    font-size: var(--size-5xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.mtable__box {
    position: relative;
    background: var(--color-surface);
    border-radius: var(--radius-card);
    overflow-x: auto;
    padding: var(--space-2) var(--space-4);
}

.tbl:focus-visible {
    outline: var(--focus-width) solid var(--focus-color);
    outline-offset: var(--focus-offset);
}

.tr {
    display: grid;
    grid-template-columns: 1.2fr repeat(var(--cols), minmax(110px, 1fr));
    min-width: 560px;
    border-bottom: 1px solid var(--color-line);
}

.tr > * {
    padding: var(--space-7) var(--space-8);
    font-size: var(--size-lg);
    text-align: right;
}

.tr > *:first-child {
    text-align: left;
}

.tr--head {
    color: var(--color-secondary);
    border-bottom-color: var(--color-line-strong);
}

.tr--head > * {
    font-size: var(--size-md);
}

.tr--total {
    background: var(--color-surface-muted);
    font-weight: var(--weight-bold);
    border-bottom: 0;
}

.mtable__note {
    margin: 0;
    font-size: var(--size-md);
    color: var(--color-secondary);
}
</style>
