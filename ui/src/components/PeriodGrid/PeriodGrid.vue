<template>
    <div class="pgrid" :style="hues">
        <div v-if="guard && guard.tooMany" class="pgrid__guard" role="status" data-test="guard">
            <p class="pgrid__guard-text">{{ guard.columns }} {{ unit }} don't fit. Switch to Month, or narrow the period.</p>
            <div class="pgrid__guard-actions">
                <AppButton @click="$emit('switch-to-month')">Switch to Month</AppButton>
                <AppButton @click="$emit('narrow-period')">Narrow the period</AppButton>
            </div>
        </div>

        <template v-else>
            <!-- The key above the table: the shading is read before the rows (person, 2026-12-03). -->
            <div class="pgrid__legend">
                <span class="pgrid__scale" data-test="legend"
                    >{{ def.lo }}
                    <span aria-hidden="true" class="pgrid__swatches"
                        ><span v-for="s in swatches" :key="s" class="swatch" :class="`shade--${s}`"></span></span
                    >{{ def.hi }}</span
                >
                <span>Shading is a hint; every value is printed. Each column has its own scale.</span>
            </div>
            <div class="pgrid__box">
                <div role="table" :aria-label="ariaLabel" class="grid" :style="gridStyle">
                    <div role="row" class="tr tr--head">
                        <div role="columnheader" class="th th--left">{{ nameHeader }}</div>
                        <div v-for="p in periods" :key="p.key" role="columnheader" class="th">
                            <span>{{ p.label }}<template v-if="p.partial"><br /><span class="th__sub">so far</span></template></span>
                        </div>
                        <div role="columnheader" class="th">Total</div>
                        <div role="columnheader" class="th">Δ vs {{ previousLabel }}</div>
                    </div>

                    <div v-for="row in rows" :key="row.id" role="row" class="tr" data-test="row">
                        <div role="cell" class="td td--name">
                            <span class="name">{{ row.name }}</span>
                            <span class="pills"><SidePill v-for="s in row.sides" :key="s" :side="s" /></span>
                        </div>
                        <div
                            v-for="(v, c) in row.values"
                            :key="periods[c] ? periods[c].key : c"
                            role="cell"
                            class="td cell num"
                            :class="cellClass(v, c)"
                            data-test="cell"
                        >
                            {{ fmt(v) }}
                        </div>
                        <div role="cell" class="td num td--total" :class="{ 'is-loss': lossy(row.total) }">{{ fmt(row.total) }}</div>
                        <div role="cell" class="td num">
                            <DeltaBadge :delta="row.delta" :loss="metric === 'netProfit' && row.total !== null && row.total < 0" />
                        </div>
                    </div>

                    <div v-if="totalRow" role="row" class="tr tr--total" data-test="total">
                        <div role="cell" class="td td--left">{{ totalLabel }}</div>
                        <div v-for="(v, c) in periods" :key="`t${v.key}`" role="cell" class="td num">{{ fmt(totalRow.values[c]) }}</div>
                        <div role="cell" class="td num">{{ fmt(totalRow.total) }}</div>
                        <div role="cell" class="td num"><DeltaBadge :delta="totalRow.delta" :tone-down="false" /></div>
                    </div>
                </div>
            </div>
        </template>
    </div>
</template>

<script>
import { moneyCompact } from '../format/index.js';
import { METRICS, columnMax, legendSwatches, shadeStep } from './shade.js';

const UNITS = { day: 'days', week: 'weeks', month: 'months' };
</script>

<script setup>
// Companies by period, one metric at a time (redesign AC-16–AC-19): periods as columns, a Total column, Δ vs the
// previous period and a Total row; every value printed, cells shaded only as a hint (one hue for Bought and
// Sold, two hues around a grey zero for Net profit and Net (bought − sold), each column on its own scale) with a
// legend; "—" for a side the company has no account on. Above 13 columns there is no grid: the screen gets
// "Switch to Month" and "Narrow the period". Prints the given numbers; computes no metric.
import { computed } from 'vue';
import AppButton from '../AppButton/AppButton.vue';
import DeltaBadge from '../DeltaBadge/DeltaBadge.vue';
import SidePill from '../SidePill/SidePill.vue';

const props = defineProps({
    /** First column header: Company, Buyer, Seller or Region. */
    nameHeader: { type: String, default: 'Company' },
    /** ExchangeByPeriod.metric */
    metric: { type: String, default: 'netProfit', validator: (v) => Object.keys(METRICS).includes(v) },
    /** ExchangeByPeriod.periods: [{ key, label, partial }] */
    periods: { type: Array, default: () => [] },
    /** ExchangeByPeriod.rows */
    rows: { type: Array, default: () => [] },
    /** ExchangeByPeriod.totalRow */
    totalRow: { type: Object, default: null },
    /** ExchangeByPeriod.guard: { tooMany, columns } */
    guard: { type: Object, default: null },
    /** Filters.groupBy, for the guard sentence ("28 weeks don't fit"). */
    groupBy: { type: String, default: 'month' },
    /** 'Dec – May' for the Δ header. */
    previousLabel: { type: String, default: '' },
    totalLabel: { type: String, default: 'Total' },
    ariaLabel: { type: String, default: 'Companies by period' },
});

defineEmits(['switch-to-month', 'narrow-period']);

const def = computed(() => METRICS[props.metric]);
const unit = computed(() => UNITS[props.groupBy] || 'periods');
const maxes = computed(() => columnMax(props.rows, props.periods.length));
const swatches = computed(() => legendSwatches(def.value.kind));
const hues = computed(() => ({
    '--shade-pos': `var(--color-${def.value.pos})`,
    '--shade-neg': `var(--color-${def.value.neg || def.value.pos})`,
}));
const gridStyle = computed(() => ({
    '--cols': `minmax(220px, 1.6fr) repeat(${props.periods.length}, minmax(92px, 1fr)) 112px 92px`,
    minWidth: `${220 + 92 * props.periods.length + 112 + 92}px`,
}));

const fmt = (v) => moneyCompact(v, { signed: def.value.signed });
const lossy = (v) => props.metric === 'netProfit' && typeof v === 'number' && v < 0;

function cellClass(v, c) {
    if (v === null || v === undefined) return 'is-none';
    const s = shadeStep(v, maxes.value[c], def.value.kind);
    return [s ? `shade--${s.sign}-${s.step}` : '', { 'is-loss': lossy(v) }];
}
</script>

<style scoped>
.pgrid {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    min-width: 0;
}

.pgrid__box {
    /* Containing block of the .sr-only text inside: without it that text escapes the scroll box and widens the page. */
    position: relative;
    background: var(--color-surface);
    border-radius: var(--radius-card);
    overflow-x: auto;
    padding: var(--space-2) var(--space-4);
}

.tr {
    display: grid;
    grid-template-columns: var(--cols);
    border-bottom: 1px solid var(--color-line);
}

.tr--head {
    border-bottom-color: var(--color-line-strong);
}

.tr--total {
    border-bottom: 0;
    background: var(--color-surface-muted);
    font-weight: var(--weight-bold);
}

.th {
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
    font-weight: var(--weight-medium);
    padding: var(--space-6);
    text-align: right;
}

.th--left {
    text-align: left;
}

.th__sub {
    font-size: var(--size-xs);
}

.td {
    padding: 0 var(--space-6);
    font-size: var(--size-base);
    white-space: nowrap;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-height: 58px;
}

.td--left {
    justify-content: flex-start;
}

.td--name {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 5px;
    white-space: normal;
    padding: var(--space-4) var(--space-6);
}

.name {
    font-weight: var(--weight-semibold);
}

.pills {
    display: flex;
    gap: var(--space-2);
}

.td--total {
    font-weight: var(--weight-bold);
}

.cell {
    margin: 3px 0;
    padding: 0 var(--space-5);
    border-radius: var(--radius-md);
}

.is-none {
    color: var(--color-secondary);
}

.td--total.is-loss {
    color: var(--color-loss);
}

.cell.is-loss {
    color: var(--color-loss-pill-ink);
}

/* Shade steps: the hue at 5 / 11 / 18 / 26 / 34 % over the surface (Period canvas). */
.shade--pos-0 { background: color-mix(in srgb, var(--shade-pos) 5%, transparent); }
.shade--pos-1 { background: color-mix(in srgb, var(--shade-pos) 11%, transparent); }
.shade--pos-2 { background: color-mix(in srgb, var(--shade-pos) 18%, transparent); }
.shade--pos-3 { background: color-mix(in srgb, var(--shade-pos) 26%, transparent); }
.shade--pos-4 { background: color-mix(in srgb, var(--shade-pos) 34%, transparent); }
.shade--neg-0 { background: color-mix(in srgb, var(--shade-neg) 5%, transparent); }
.shade--neg-1 { background: color-mix(in srgb, var(--shade-neg) 11%, transparent); }
.shade--neg-2 { background: color-mix(in srgb, var(--shade-neg) 18%, transparent); }
.shade--neg-3 { background: color-mix(in srgb, var(--shade-neg) 26%, transparent); }
.shade--neg-4 { background: color-mix(in srgb, var(--shade-neg) 34%, transparent); }
.shade--zero { background: var(--color-surface-seg); } /* grey zero, visible on the ground colour */

.pgrid__legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-5) var(--space-11);
    align-items: center;
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.pgrid__scale {
    display: flex;
    align-items: center;
    gap: var(--space-4);
}

.pgrid__swatches {
    display: flex;
    gap: var(--space-1);
}

.swatch {
    display: block;
    width: 26px;
    height: 14px;
    border-radius: var(--radius-sm);
}

.pgrid__guard {
    background: var(--color-surface);
    border-radius: var(--radius-card);
    padding: var(--space-10);
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
    align-items: flex-start;
}

.pgrid__guard-text {
    margin: 0;
    font-size: var(--size-lg);
}

.pgrid__guard-actions {
    display: flex;
    gap: var(--space-4);
    flex-wrap: wrap;
}
</style>
