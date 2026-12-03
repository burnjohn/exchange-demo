<template>
    <div class="share">
        <div v-if="!slices.length" class="share__empty" data-test="empty">
            <p>{{ emptyText }}</p>
        </div>
        <div v-else class="share__body">
            <div class="share__chart">
                <svg :width="SIZE" :height="SIZE" :viewBox="`0 0 ${SIZE} ${SIZE}`" role="img" :aria-label="chartLabel">
                    <path
                        v-for="(s, i) in slices"
                        :key="String(s.id)"
                        :d="paths[i]"
                        class="share__slice"
                        :style="{ fill: colour(s, i), opacity: hi < 0 || hi === i ? 1 : 0.35 }"
                    />
                </svg>
                <div class="share__centre" aria-hidden="true">
                    <span class="share__centre-value num wide">{{ hi >= 0 ? pct(slices[hi].share) : moneyCompact(total) }}</span>
                    <span class="share__centre-label">{{ hi >= 0 ? slices[hi].name : `${measure.amount}, ${n} ${measure.who}` }}</span>
                </div>
            </div>

            <div class="share__legend">
                <p class="share__readout num" aria-live="polite" data-test="readout">{{ readout }}</p>
                <div role="table" :aria-label="tableLabel" class="share__table">
                    <div role="row" class="lg lg--head">
                        <span role="columnheader" aria-hidden="true"></span>
                        <span role="columnheader">{{ measure.column }}</span>
                        <span role="columnheader" class="r">{{ measure.amount }}</span>
                        <span role="columnheader" class="r">Share</span>
                        <span role="columnheader">Change in share</span>
                    </div>
                    <div
                        v-for="(s, i) in slices"
                        :key="`row${s.id}`"
                        role="row"
                        class="lg"
                        :class="{ 'is-hi': hi === i }"
                        data-test="legend-row"
                        @mouseenter="hi = i"
                        @mouseleave="hi = -1"
                    >
                        <span role="cell"><span class="lg__sw" :style="{ background: colour(s, i) }" aria-hidden="true"></span></span>
                        <span role="cell" class="lg__who">
                            <span class="lg__name" :class="{ 'is-other': s.isOther }" tabindex="0" @focus="hi = i" @blur="hi = -1">{{ s.name }}</span>
                        </span>
                        <span role="cell" class="r num">{{ moneyCompact(s.value) }}</span>
                        <span role="cell" class="r num lg__share">{{ pct(s.share) }}</span>
                        <span role="cell" class="num lg__delta" :class="{ 'is-down': !s.isNew && s.points !== null && s.points <= -0.05 }">{{ change(s) }}</span>
                    </div>
                    <div role="row" class="lg lg--total">
                        <span role="cell" aria-hidden="true"></span>
                        <span role="cell">Total, {{ n }} {{ measure.who }}</span>
                        <span role="cell" class="r num">{{ moneyCompact(total) }}</span>
                        <span role="cell" class="r num">100%</span>
                        <span role="cell"></span>
                    </div>
                </div>
                <p v-if="totalNote" class="share__note" data-test="total-note">{{ totalNote }}</p>
            </div>
        </div>
    </div>
</template>

<script setup>
// Donut + legend table of one measure (share-chart spec AC-1, AC-6, AC-7, AC-11). Controlled by props: the slices
// come from `shareSlices`. Hovering or focusing a legend row dims the other slices, puts that company in the
// centre and writes one sentence to a polite live region. The donut is `role="img"` with every slice in its
// label; the legend table is its text alternative.
import { computed, ref } from 'vue';
import { moneyCompact } from '../format/index.js';
import { SIZE, arcPaths } from './donut.js';

const props = defineProps({
    /** [{ id, name, value, share, sharePrev, points, isNew, isOther }] of `shareSlices`; empty → the empty text. */
    slices: { type: Array, required: true },
    /** Sum of the slices (dollars). */
    total: { type: Number, default: 0 },
    /** Companies with a value (the legend Total says how many). */
    n: { type: Number, default: 0 },
    /** Words of the measure: { key: 'bought' | 'sold', who: 'buyers', whoOne: 'buyer', column: 'Buyer', amount: 'Bought from us' }. */
    measure: { type: Object, required: true },
    /** 'Sep–Nov 2026', for the accessible names. */
    periodLabel: { type: String, default: '' },
    /** Shown instead of the chart when nothing is in the period. */
    emptyText: { type: String, default: '' },
    /** Under the legend: what the Total leaves out (loss-making companies hidden by the filter). */
    totalNote: { type: String, default: '' },
});

const hi = ref(-1);
const paths = computed(() => arcPaths(props.slices.map((s) => s.value)));
const RAMP = computed(() => (props.measure.key === 'sold' ? 's' : 'b'));
const colour = (slice, i) => (slice.isOther ? 'var(--color-line-strong)' : `var(--color-share-${RAMP.value}${i + 1})`);

const pct = (share) => `${share.toFixed(1)}%`;
const verb = computed(() => (props.measure.key === 'sold' ? 'sold' : 'bought'));
const line = (s) => `${s.name}: ${verb.value} ${moneyCompact(s.value)}, ${pct(s.share)} of ${moneyCompact(props.total)}`;
const readout = computed(() => (hi.value >= 0 ? line(props.slices[hi.value]) : `Largest ${props.measure.whoOne}: ${line(props.slices[0])}`));
const label = computed(() => `${props.measure.amount} by ${props.measure.whoOne}${props.periodLabel ? `, ${props.periodLabel}` : ''}`);
const chartLabel = computed(() => `${label.value}: ${props.slices.map((s) => `${s.name} ${pct(s.share)}`).join(', ')}`);
const tableLabel = computed(() => label.value);

function change(s) {
    if (s.isNew) return 'New this period';
    if (s.points === null) return '—';
    const arrow = s.points >= 0.05 ? '▲ ' : s.points <= -0.05 ? '▼ ' : '';
    return `${arrow}${Math.abs(s.points).toFixed(1)} pp`;
}
</script>

<style scoped>
.share__body {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-11) var(--space-14);
    align-items: center;
}

.share__chart {
    flex: 0 0 auto;
    margin: 0 auto;
    position: relative;
    width: 260px;
    height: 260px;
}

.share__slice {
    stroke: var(--color-surface);
    stroke-width: 2;
    transition: opacity 0.12s;
}

@media (prefers-reduced-motion: reduce) {
    .share__slice {
        transition: none;
    }
}

.share__centre {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    pointer-events: none;
}

.share__centre-value {
    font-size: var(--size-4xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.02em;
}

.share__centre-label {
    font-size: var(--size-md);
    color: var(--color-secondary);
    max-width: 130px;
    line-height: 1.35;
}

.share__legend {
    flex: 1 1 520px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.share__readout {
    margin: 0 0 var(--space-2);
    min-height: 22px;
    font-size: var(--size-base);
    color: var(--color-ink-soft);
}

.share__table {
    display: flex;
    flex-direction: column;
    overflow-x: auto;
}

.lg {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr) 96px 64px minmax(110px, 150px);
    column-gap: var(--space-6);
    align-items: center;
    min-height: 46px;
    padding: 0 var(--space-5);
    border-bottom: 1px solid var(--color-line);
    font-size: var(--size-lg);
}

.lg.is-hi {
    background: var(--color-surface-muted);
}

.lg--head {
    min-height: 0;
    padding-bottom: var(--space-4);
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
    border-bottom-color: var(--color-line-strong);
}

.lg--total {
    border-bottom: 0;
    font-weight: var(--weight-heavy);
}

.r {
    text-align: right;
}

.lg__sw {
    display: block;
    width: 14px;
    height: 14px;
    border-radius: 3px;
}

.lg__who {
    min-width: 0;
}

.lg__name {
    display: block;
    padding: var(--space-3) 0;
    font-weight: var(--weight-semibold);
    color: var(--color-ink);
    text-align: left;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.lg__name.is-other {
    font-weight: var(--weight-regular);
    color: var(--color-secondary);
}

.lg__name:focus-visible {
    outline: var(--focus-width) solid var(--focus-color);
    outline-offset: var(--focus-offset);
}

.lg__share {
    font-weight: var(--weight-heavy);
}

.lg__delta {
    font-size: var(--size-md-plus);
    color: var(--color-ink-soft);
}

.lg__delta.is-down {
    color: var(--color-loss);
}

.share__note {
    margin: 0;
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.share__empty {
    padding: var(--space-9);
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--radius-card);
    color: var(--color-ink);
}

.share__empty p {
    margin: 0;
}
</style>
