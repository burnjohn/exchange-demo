<template>
    <div class="schart">
        <div class="schart__head">
            <component :is="headingTag" class="schart__title">{{ title }}</component>
            <a :href="tableHref" class="schart__table-link" data-test="show-table">{{ tableLabel }}</a>
        </div>
        <p class="sr-only" data-test="summary">{{ summary }}</p>
        <p aria-live="polite" class="schart__readout num" data-test="readout">{{ readout }}</p>

        <div class="schart__plot">
            <div
                v-for="t in geo.ticks"
                :key="`g${t}`"
                aria-hidden="true"
                class="schart__grid"
                :style="{ top: `${plotHeight - bar(t)}px` }"
            ></div>
            <div aria-hidden="true" class="schart__axis" :style="{ top: `${plotHeight}px` }"></div>
            <span
                v-for="t in geo.ticks"
                :key="`l${t}`"
                aria-hidden="true"
                class="schart__tick num"
                :style="{ top: `${plotHeight - bar(t) - 8}px` }"
                >{{ tick(t) }}</span
            >
            <span aria-hidden="true" class="schart__tick schart__tick--zero num" :style="{ top: `${plotHeight - 8}px` }"
                >$0</span
            >
            <p v-if="emptyNote" class="schart__empty" data-test="empty-note" :style="{ top: `${plotHeight - 62}px` }">
                {{ emptyNote }}
            </p>
            <div class="schart__cols" role="group" :aria-label="title">
                <button
                    v-for="(m, i) in months"
                    :key="m.month"
                    type="button"
                    class="schart__col"
                    :class="{ 'is-active': i === active, 'is-selected': m.selected }"
                    :aria-label="monthText(m, false)"
                    data-test="month"
                    @mouseenter="active = i"
                    @focus="active = i"
                    @click="$emit('select', m.month)"
                >
                    <span class="schart__area" :style="{ height: `${plotHeight}px` }">
                        <span
                            class="schart__bar"
                            :class="[`schart__bar--${valueKey}`, { 'is-empty': isEmpty(m) }]"
                            data-test="bar"
                            :style="{ height: `${isEmpty(m) ? 2 : bar(m[valueKey])}px` }"
                        ></span>
                    </span>
                    <span class="schart__mlab"
                        ><span class="schart__full">{{ shortName(m.label) }}</span
                        ><span class="schart__short">{{ m.short }}</span></span
                    >
                </button>
            </div>
            <div aria-hidden="true" class="schart__tops" :style="{ height: `${plotHeight}px` }">
                <span v-for="(m, i) in months" :key="`t${m.month}`" class="schart__slot"
                    ><span
                        v-if="topLabels.has(i)"
                        class="schart__top num"
                        :style="{ bottom: `${bar(m[valueKey]) + 4}px` }"
                        >{{ compact(m[valueKey]) }}</span
                    ></span
                >
            </div>
            <div v-if="selectedSpan" aria-hidden="true" class="schart__period">
                <span :style="selectedSpan">{{ selectedLabel }}</span>
            </div>
        </div>
        <p v-if="partialMonth" class="schart__partial num" data-test="partial">
            {{ partialMonth.label }} so far: {{ money(partialMonth.value) }}. Not in the chart until the month is complete.
        </p>
    </div>
</template>

<script>
import { countCompact, moneyCompact, moneyFull } from '../format/index.js';

const KEYS = ['bought', 'sold'];
const FORMATS = { compact: moneyCompact, full: moneyFull };
const WORDS = {
    bought: { verb: 'you bought', none: 'purchases' },
    sold: { verb: 'you sold', none: 'sales' },
};
</script>

<script setup>
// One-sided monthly chart of a cabinet (redesign AC-20–AC-24, AC-35, AC-36): spend (bought) or earnings (sold)
// from a $0 axis, months of the selected period in full colour. Months before the first activity are drawn as a
// baseline with "No sales/purchases before {month}" instead of a blank. Each month is a button that writes its
// numbers into a polite readout; a "Show as table" link and a screen-reader summary are the text alternative.
// The current month is never a column: it is the sentence "{Month} so far: $…". Computes no metric.
import { computed, ref, watch } from 'vue';
import { barHeight, sideScale } from '../charts/scale.js';
import { moneyTick } from '../format/index.js';

const props = defineProps({
    /** MonthPoint[] of viewModels.js (12 full months; empty months hold 0). */
    months: { type: Array, required: true },
    /** Which side the cabinet shows: 'bought' (buyer) or 'sold' (seller). */
    valueKey: { type: String, default: 'bought', validator: (v) => KEYS.includes(v) },
    /** PartialMonth | null. */
    partialMonth: { type: Object, default: null },
    title: { type: String, default: 'Spend by month' },
    headingTag: { type: String, default: 'h2' },
    tableHref: { type: String, default: '#table' },
    tableLabel: { type: String, default: 'Show as table' },
    format: { type: String, default: 'full', validator: (v) => Object.keys(FORMATS).includes(v) },
    plotHeight: { type: Number, default: 180 },
    selectedLabel: { type: String, default: 'Selected period' },
});

defineEmits(['select']);

const words = computed(() => WORDS[props.valueKey]);
const geo = computed(() => sideScale(props.months.map((m) => m[props.valueKey]), props.plotHeight));
const bar = (v) => barHeight(v, geo.value.scale);
const tick = (v) => moneyTick(v);
const money = (v) => FORMATS[props.format](v);
const compact = (v) => moneyCompact(v);
const shortName = (label) => String(label).split(' ')[0];
const isEmpty = (m) => !(m[props.valueKey] > 0);

const firstActive = computed(() => props.months.findIndex((m) => !isEmpty(m)));
const emptyNote = computed(() =>
    firstActive.value > 0 ? `No ${words.value.none} before ${props.months[firstActive.value].label}` : '',
);

const topLabels = computed(() => {
    const s = new Set();
    const last = props.months.length - 1;
    if (last >= 0 && !isEmpty(props.months[last])) s.add(last);
    if (firstActive.value > 0) s.add(firstActive.value);
    return s;
});

const active = ref(Math.max(0, props.months.length - 1));
watch(
    () => props.months.length,
    (n) => {
        active.value = Math.max(0, n - 1);
    },
);

function monthText(m, live) {
    if (isEmpty(m)) return `${m.label}: no ${words.value.none}${live ? ' yet' : ''}`;
    const parts = [`${words.value.verb} ${money(m[props.valueKey])}`];
    if (m.impressions !== null && m.impressions !== undefined) parts.push(`${countCompact(m.impressions)} impressions`);
    return `${m.label}: ${parts.join(', ')}`;
}

const readout = computed(() => (props.months[active.value] ? monthText(props.months[active.value], true) : ''));

const summary = computed(() => {
    const ms = props.months;
    if (!ms.length) return '';
    const range = `${ms[0].label} to ${ms[ms.length - 1].label}`;
    const withData = ms.filter((m) => !isEmpty(m));
    if (!withData.length) return `${props.title}, ${range}: no ${words.value.none}.`;
    const hi = withData.reduce((a, m) => (m[props.valueKey] > a[props.valueKey] ? m : a));
    const lo = withData.reduce((a, m) => (m[props.valueKey] < a[props.valueKey] ? m : a));
    const parts = [`highest ${money(hi[props.valueKey])} in ${hi.label}`, `lowest ${money(lo[props.valueKey])} in ${lo.label}`];
    const note = emptyNote.value ? ` ${emptyNote.value}.` : '';
    return `${props.title}, ${range}: ${parts.join(', ')}.${note}`;
});

const selectedSpan = computed(() => {
    const n = props.months.length;
    const first = props.months.findIndex((m) => m.selected);
    if (!n || first < 0) return null;
    const count = props.months.filter((m) => m.selected).length;
    return { marginLeft: `${(first / n) * 100}%`, width: `${(count / n) * 100}%` };
});
</script>

<style scoped>
.schart {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 0;
}

.schart__head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-6);
    flex-wrap: wrap;
}

.schart__title {
    margin: 0;
    font-size: var(--size-2xl);
    font-weight: var(--weight-semibold);
}

.schart__table-link {
    font-size: var(--size-md-plus);
}

.schart__readout {
    margin: 0;
    min-height: 22px;
    font-size: var(--size-base);
    color: var(--color-secondary);
}

.schart__plot {
    position: relative;
    padding-left: 48px;
}

.schart__grid,
.schart__axis {
    position: absolute;
    left: 48px;
    right: 0;
    border-top: 1px dashed var(--color-line-grid);
}

.schart__axis {
    border-top: 2px solid var(--color-ink);
}

.schart__tick {
    position: absolute;
    left: 0;
    font-size: var(--size-sm);
    color: var(--color-secondary);
}

.schart__tick--zero {
    color: var(--color-ink);
    font-weight: var(--weight-semibold);
}

.schart__empty {
    position: absolute;
    left: 64px;
    margin: 0;
    font-size: var(--size-base);
    font-weight: var(--weight-semibold);
    color: var(--color-ink-soft);
}

.schart__cols {
    position: relative;
    display: flex;
}

.schart__col {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    /* Chromium gives <button> align-items: flex-start; the bar spans need the full column width. */
    align-items: stretch;
    border: 0;
    background: none;
    padding: 0 var(--space-2);
    cursor: pointer;
    min-width: 0;
    border-radius: var(--radius-md);
    color: inherit;
}

.schart__col.is-active,
.schart__col:hover,
.schart__col:focus-visible {
    background: var(--color-surface-muted);
}

.schart__area {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
}

.schart__tops {
    position: absolute;
    top: 0;
    left: 48px;
    right: 0;
    display: flex;
    pointer-events: none;
}

.schart__slot {
    position: relative;
    flex: 1 1 0;
}

.schart__top {
    position: absolute;
    left: 0;
    right: 0;
    text-align: center;
    font-size: var(--size-sm);
    font-weight: var(--weight-semibold);
}

.schart__bar {
    display: block;
    width: 100%;
    max-width: 40px;
    border-radius: var(--radius-md) var(--radius-md) 0 0;
}

.schart__bar--bought {
    background: var(--color-bought-tint);
}

.schart__bar--sold {
    background: var(--color-sold-tint);
}

.is-selected .schart__bar--bought {
    background: var(--color-bought);
}

.is-selected .schart__bar--sold {
    background: var(--color-sold);
}

.schart__bar.is-empty {
    background: var(--color-line-header);
    border-radius: 0;
}

.schart__mlab {
    padding-top: var(--space-5);
    font-size: var(--size-sm-plus);
    text-align: center;
    color: var(--color-secondary);
}

.is-selected .schart__mlab {
    color: var(--color-ink);
    font-weight: var(--weight-semibold);
}

.schart__short {
    display: none;
}

.schart__period {
    display: flex;
    margin-top: var(--space-3);
}

.schart__period span {
    border-top: 2px solid var(--color-ink);
    padding-top: var(--space-3);
    font-size: var(--size-sm-plus);
    text-align: center;
    color: var(--color-ink-soft);
}

.schart__partial {
    margin: var(--space-2) 0 0;
    font-size: var(--size-md-plus);
    color: var(--color-secondary);
}

@media (max-width: 640px) {
    .schart__full,
    .schart__top {
        display: none;
    }

    .schart__short {
        display: inline;
    }
}

@media (prefers-reduced-motion: reduce) {
    .schart__col {
        transition: none;
    }
}
</style>
