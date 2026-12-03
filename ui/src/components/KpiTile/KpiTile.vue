<template>
    <div class="kpi">
        <p class="kpi__label">
            <span v-if="swatch" class="sw" :class="`sw--${swatch}`" aria-hidden="true"></span>{{ label
            }}<InfoTip v-if="tip" :label="label" :text="tip" />
        </p>
        <p class="kpi__value wide num">{{ shown }}</p>
        <p v-if="showDelta" class="kpi__delta num">
            <DeltaBadge :delta="delta" :tone-down="false" /><template v-if="suffix"> {{ suffix }}</template>
        </p>
    </div>
</template>

<script>
import { countCompact, moneyCents, moneyCompact, moneyFull, percent } from '../format/index.js';

const FORMATS = {
    'money-compact': (v) => moneyCompact(v),
    'money-full': (v) => moneyFull(v),
    'money-cents': moneyCents,
    count: countCompact,
    percent: (v) => percent(v),
};
</script>

<script setup>
// A supporting figure (redesign AC-20, AC-21, AC-25): Impressions, Average CPM, You sold / You bought, Margin,
// with its change in words. Formats the given value; computes nothing.
import { computed } from 'vue';
import DeltaBadge from '../DeltaBadge/DeltaBadge.vue';
import InfoTip from '../InfoTip/InfoTip.vue';

const props = defineProps({
    label: { type: String, required: true },
    value: { type: Number, default: null },
    format: { type: String, default: 'money-compact', validator: (v) => Object.keys(FORMATS).includes(v) },
    delta: { type: Object, default: null },
    /** Text after the change: "vs Jun – Aug". */
    suffix: { type: String, default: '' },
    /** Side swatch before the label: 'bought' or 'sold'. */
    swatch: { type: String, default: '', validator: (v) => ['', 'bought', 'sold'].includes(v) },
    /** Tooltip text (§6), e.g. "Spend ÷ impressions × 1,000". */
    tip: { type: String, default: '' },
});

const shown = computed(() => FORMATS[props.format](props.value));
const showDelta = computed(() => props.delta && props.delta.kind !== 'none');
</script>

<style scoped>
.kpi {
    min-width: 0;
}

.kpi__label {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin: 0 0 var(--space-2);
    font-size: var(--size-md-plus);
    line-height: 1.45;
    color: var(--color-secondary);
}

.kpi__value {
    margin: 0;
    font-size: var(--size-7xl);
    font-weight: var(--weight-bold);
    line-height: 1.2;
}

.kpi__delta {
    margin: var(--space-1) 0 0;
    font-size: var(--size-md-plus);
    color: var(--color-ink-soft);
}
</style>
