<template>
    <div class="mchart" :class="`mchart--${variant}`">
        <div v-if="!mini" class="mchart__head">
            <component :is="headingTag" class="mchart__title">{{ title }}</component>
            <div class="mchart__legend">
                <span><span class="sw sw--bought" aria-hidden="true"></span>{{ legendUp }}</span>
                <span><span class="sw sw--sold" aria-hidden="true"></span>{{ legendDown }}</span>
            </div>
        </div>
        <component :is="headingTag" v-else class="mchart__title mchart__title--mini">{{ title }}</component>
        <p v-if="!mini" aria-live="polite" class="mchart__readout num" data-test="readout">{{ readout }}</p>

        <div class="mchart__plot" :role="mini ? 'img' : null" :aria-label="mini ? summary : null">
            <template v-if="!mini">
                <div
                    v-for="t in geo.ticksUp"
                    :key="`gu${t}`"
                    aria-hidden="true"
                    class="mchart__grid"
                    :style="{ top: `${geo.up - bar(t)}px` }"
                ></div>
                <div
                    v-for="t in geo.ticksDown"
                    :key="`gd${t}`"
                    aria-hidden="true"
                    class="mchart__grid"
                    :style="{ top: `${geo.up + axis + bar(t)}px` }"
                ></div>
                <span
                    v-for="t in geo.ticksUp"
                    :key="`lu${t}`"
                    aria-hidden="true"
                    class="mchart__tick num"
                    :style="{ top: `${geo.up - bar(t) - 8}px` }"
                    >{{ tick(t) }}</span
                >
                <span aria-hidden="true" class="mchart__tick mchart__tick--zero num" data-test="zero" :style="{ top: `${geo.up - 8}px` }"
                    >$0</span
                >
                <span
                    v-for="t in geo.ticksDown"
                    :key="`ld${t}`"
                    aria-hidden="true"
                    class="mchart__tick num"
                    :style="{ top: `${geo.up + axis + bar(t) - 8}px` }"
                    >{{ tick(t) }}</span
                >
            </template>
            <div class="mchart__cols">
                <component
                    :is="mini ? 'span' : 'button'"
                    v-for="(m, i) in months"
                    :key="m.month"
                    v-bind="mini ? {} : { type: 'button', 'aria-label': monthText(m) }"
                    class="mchart__col"
                    :class="{ 'is-active': !mini && i === active, 'is-selected': m.selected }"
                    data-test="month"
                    @mouseenter="hover(i)"
                    @focus="hover(i)"
                    @click="pick(m)"
                >
                    <span class="mchart__up" :style="{ height: `${geo.up}px` }"
                        ><span
                            class="mchart__bar mchart__bar--up"
                            data-test="bar-up"
                            :style="{ height: `${bar(m.bought)}px` }"
                        ></span
                    ></span>
                    <span class="mchart__axis" :style="{ height: `${axis}px` }"></span>
                    <span class="mchart__down" :style="{ height: `${geo.down}px` }"
                        ><span
                            class="mchart__bar mchart__bar--down"
                            data-test="bar-down"
                            :style="{ height: `${bar(m.sold)}px` }"
                        ></span
                    ></span>
                    <span class="mchart__mlab"
                        ><span v-if="!mini" class="mchart__full">{{ shortName(m.label) }}</span
                        ><span class="mchart__short">{{ m.short }}</span></span
                    >
                </component>
            </div>
            <div v-if="!mini && selectedSpan" aria-hidden="true" class="mchart__period">
                <span :style="selectedSpan">{{ selectedLabel }}</span>
            </div>
        </div>
        <p v-if="mini && caption" class="mchart__caption">{{ caption }}</p>
        <p v-if="partialMonth" class="mchart__partial num" data-test="partial">
            {{ partialMonth.label }} so far: {{ money(partialMonth.value) }}. Not in the chart until the month is complete.
        </p>
    </div>
</template>

<script>
import { moneyCompact, moneyFull } from '../format/index.js';

const VARIANTS = ['full', 'mini'];
const FORMATS = { compact: moneyCompact, full: moneyFull };
const EXCHANGE_FIELDS = [
    { key: 'bought', label: 'bought' },
    { key: 'sold', label: 'sold' },
    { key: 'gross', label: 'gross' },
    { key: 'netProfit', label: 'net profit' },
];
</script>

<script setup>
// Mirrored monthly chart (redesign AC-6, AC-7, AC-23, AC-35, AC-36): bought above one $0 axis, sold below it, on
// one dollar scale; months of the selected period in full colour, the rest in the tint. Each month is a real
// button; hover or focus writes its numbers into a polite live readout. The current, incomplete month is never a
// column: it is the sentence "{Month} so far: $…" under the chart. `mini` is the side-panel version (an image
// with a text summary, no readout). Draws the given numbers; computes no metric.
import { computed, ref, watch } from 'vue';
import { mirroredScale, barHeight } from '../charts/scale.js';
import { moneyTick } from '../format/index.js';

const props = defineProps({
    /** MonthPoint[] of viewModels.js (12 full months). */
    months: { type: Array, required: true },
    /** PartialMonth | null: the current month, shown only as a sentence. */
    partialMonth: { type: Object, default: null },
    title: { type: String, default: 'Money in from buyers, out to sellers' },
    headingTag: { type: String, default: 'h2' },
    legendUp: { type: String, default: 'Bought from us, above the line' },
    legendDown: { type: String, default: 'Sold to us, below' },
    /** Readout fields in order: [{ key, label }]; a key the month does not hold is left out. */
    fields: { type: Array, default: () => EXCHANGE_FIELDS },
    /** Money in the readout and the partial-month sentence: 'compact' ($94.5K) or 'full' ($94,500). */
    format: { type: String, default: 'compact', validator: (v) => Object.keys(FORMATS).includes(v) },
    /** Height of both halves together, px (Main canvas 262, Both 190, panel 94). */
    plotHeight: { type: Number, default: 262 },
    variant: { type: String, default: 'full', validator: (v) => VARIANTS.includes(v) },
    selectedLabel: { type: String, default: 'Selected period' },
    /** Text alternative of the mini chart. */
    ariaLabel: { type: String, default: '' },
    caption: { type: String, default: '' },
});

const emit = defineEmits(['select']);

const mini = computed(() => props.variant === 'mini');
const axis = computed(() => (mini.value ? 1.5 : 2));
const geo = computed(() => mirroredScale(props.months, props.plotHeight, mini.value ? 4 : 14));
const money = (v) => FORMATS[props.format](v);
const bar = (v) => barHeight(v, geo.value.scale);
const tick = (v) => moneyTick(v);
const shortName = (label) => String(label).split(' ')[0];

const lastIndex = () => Math.max(0, props.months.length - 1);
const active = ref(lastIndex());
watch(
    () => props.months.length,
    () => {
        active.value = lastIndex();
    },
);

function monthText(m) {
    const parts = props.fields
        .filter((f) => Object.prototype.hasOwnProperty.call(m, f.key) && m[f.key] !== undefined)
        .map((f) => `${f.label} ${money(m[f.key])}`);
    return `${m.label}: ${parts.join(', ')}`;
}

const readout = computed(() => (props.months[active.value] ? monthText(props.months[active.value]) : ''));
const summary = computed(() => props.ariaLabel || props.title);

const selectedSpan = computed(() => {
    const n = props.months.length;
    const first = props.months.findIndex((m) => m.selected);
    if (!n || first < 0) return null;
    const count = props.months.filter((m) => m.selected).length;
    return { marginLeft: `${(first / n) * 100}%`, width: `${(count / n) * 100}%` };
});

function hover(i) {
    if (!mini.value) active.value = i;
}

function pick(m) {
    if (!mini.value) emit('select', m.month);
}
</script>

<style scoped>
.mchart {
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
    min-width: 0;
}

.mchart--mini {
    gap: var(--space-5);
}

.mchart__head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-4) var(--space-10);
    align-items: baseline;
}

.mchart__title {
    margin: 0;
    font-size: var(--size-2xl);
    font-weight: var(--weight-semibold);
}

.mchart__title--mini {
    font-size: var(--size-base);
}

.mchart__legend {
    display: flex;
    gap: 18px;
    font-size: var(--size-md);
    color: var(--color-ink-soft);
    flex-wrap: wrap;
}

.mchart__readout {
    margin: 0;
    min-height: 22px;
    font-size: var(--size-base);
    color: var(--color-ink-soft);
}

.mchart__plot {
    position: relative;
    padding-left: 56px;
    margin-top: var(--space-5);
}

.mchart--mini .mchart__plot {
    padding-left: 0;
    margin-top: 0;
}

.mchart__grid {
    position: absolute;
    left: 56px;
    right: 0;
    border-top: 1px dashed var(--color-line-grid);
}

.mchart__tick {
    position: absolute;
    left: 0;
    font-size: var(--size-sm);
    color: var(--color-secondary);
}

.mchart__tick--zero {
    color: var(--color-ink);
    font-weight: var(--weight-semibold);
}

.mchart__cols {
    position: relative;
    display: flex;
}

.mchart__col {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    /* Chromium gives <button> align-items: flex-start; the bar spans need the full column width. */
    align-items: stretch;
    border: 0;
    background: none;
    padding: 0 3px;
    min-width: 0;
    border-radius: var(--radius-md);
    color: inherit;
    cursor: pointer;
}

.mchart--mini .mchart__col {
    padding: 0 2px;
    cursor: default;
}

.mchart__col.is-active,
.mchart__col:hover,
.mchart__col:focus-visible {
    background: var(--color-surface-muted);
}

.mchart--mini .mchart__col:hover {
    background: none;
}

.mchart__up {
    display: flex;
    align-items: flex-end;
    justify-content: center;
}

.mchart__down {
    display: flex;
    align-items: flex-start;
    justify-content: center;
}

.mchart__axis {
    margin: 0 -3px;
    background: var(--color-ink);
}

.mchart--mini .mchart__axis {
    margin: 0 -2px;
}

.mchart__bar {
    display: block;
    width: 100%;
    max-width: 34px;
}

.mchart--mini .mchart__bar {
    max-width: none;
}

.mchart__bar--up {
    background: var(--color-bought-tint);
    border-radius: var(--radius-md) var(--radius-md) 0 0;
}

.mchart__bar--down {
    background: var(--color-sold-tint);
    border-radius: 0 0 var(--radius-md) var(--radius-md);
}

.mchart--mini .mchart__bar--up {
    border-radius: var(--radius-sm) var(--radius-sm) 0 0;
}

.mchart--mini .mchart__bar--down {
    border-radius: 0 0 var(--radius-sm) var(--radius-sm);
}

.is-selected .mchart__bar--up {
    background: var(--color-bought);
}

.is-selected .mchart__bar--down {
    background: var(--color-sold);
}

.mchart__mlab {
    padding-top: var(--space-4);
    font-size: var(--size-sm-plus);
    text-align: center;
    color: var(--color-secondary);
}

.is-selected .mchart__mlab {
    color: var(--color-ink);
    font-weight: var(--weight-bold);
}

.mchart--mini .mchart__mlab {
    padding-top: var(--space-3);
    font-size: var(--size-2xs);
    color: var(--color-secondary);
    font-weight: var(--weight-regular);
}

.mchart__short {
    display: none;
}

.mchart--mini .mchart__short {
    display: inline;
}

.mchart__period {
    display: flex;
    margin-top: var(--space-4);
}

.mchart__period span {
    border-top: 2px solid var(--color-ink);
    padding-top: var(--space-3);
    font-size: var(--size-sm-plus);
    text-align: center;
    color: var(--color-ink-soft);
}

.mchart__caption,
.mchart__partial {
    margin: 0;
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
}

.mchart__partial {
    margin-top: var(--space-2);
    font-size: var(--size-md-plus);
}

@media (max-width: 640px) {
    .mchart__full {
        display: none;
    }

    .mchart__short {
        display: inline;
    }
}

@media (prefers-reduced-motion: reduce) {
    .mchart__col {
        transition: none;
    }
}
</style>
