<template>
    <div class="hero">
        <p class="hero__label">
            {{ label }}<InfoTip v-if="tip" class="hero__tip" :label="label" :text="tip" />
        </p>
        <p class="hero__value wide num" :class="`hero__value--${size}`">{{ shown }}</p>

        <p v-if="sentence" class="hero__line">{{ sentence }}</p>

        <p v-if="deltaKind === 'new'" class="hero__line hero__line--new">
            <DeltaBadge :delta="delta" :side="side" class="hero__pill" />
            <span> {{ newSentence }}</span>
        </p>
        <p v-else-if="hasChange" class="hero__line">
            <DeltaBadge :delta="delta" strong :tone-down="false" />
            <template v-if="delta.previousLabel">
                vs {{ delta.previousLabel }}<template v-if="hasPrevious"> ({{ fmt(delta.previous) }})</template></template
            >
        </p>

        <p v-if="previousLabel && previous !== null" class="hero__previous num">{{ previousLabel }}: {{ fmt(previous) }}</p>
        <p v-if="caption" class="hero__caption">{{ caption }}</p>
    </div>
</template>

<script setup>
// The hero number of a screen (redesign AC-4, AC-20–AC-22, AC-25): label, the value in the expanded cut, and its
// change against the previous period in words with the previous value ("▲ 6.8% vs Jun–Aug 2026 ($251.3K)").
// A first period reads "New" + "You started selling in Oct 2026…" instead (AC-22). The both-sides hero takes a
// sentence and the previous value as a plain line (AC-25). Formats only what it is given: no arithmetic.
import { computed } from 'vue';
import DeltaBadge from '../DeltaBadge/DeltaBadge.vue';
import { moneyCompact, moneyFull } from '../format/index.js';
import InfoTip from '../InfoTip/InfoTip.vue';

const props = defineProps({
    label: { type: String, required: true },
    value: { type: Number, required: true },
    /** 'compact' ($268.4K, exchange) or 'full' ($231,400, cabinets). */
    format: { type: String, default: 'compact', validator: (v) => ['compact', 'full'].includes(v) },
    /** Always print the sign ("−$167,200", "+$12,000"). */
    signed: { type: Boolean, default: false },
    size: { type: String, default: 'exchange', validator: (v) => ['exchange', 'cabinet', 'both'].includes(v) },
    /** Delta of viewModels.js; null for none. */
    delta: { type: Object, default: null },
    /** Side of a cabinet: the "New" pill tint and the verb (buying / selling). */
    side: { type: String, default: 'buyer', validator: (v) => ['buyer', 'seller'].includes(v) },
    /** Both-sides sentence: "You bought $167.2K more than you sold." */
    sentence: { type: String, default: '' },
    /** Both-sides previous value as a line: "Jun–Aug 2026: −$152,900". */
    previous: { type: Number, default: null },
    previousLabel: { type: String, default: '' },
    /** Caption under the figure: "Traffic you bought through the exchange, …". */
    caption: { type: String, default: '' },
    /** Tooltip text (§6). */
    tip: { type: String, default: '' },
});

const fmt = (v) => (props.format === 'full' ? moneyFull(v, { signed: props.signed }) : moneyCompact(v, { signed: props.signed }));

const shown = computed(() => fmt(props.value));
const deltaKind = computed(() => (props.delta ? props.delta.kind : 'none'));
const hasChange = computed(() => ['up', 'down', 'flat', 'lost'].includes(deltaKind.value));
const hasPrevious = computed(() => props.delta && props.delta.previous !== null && props.delta.previous !== undefined);
const newSentence = computed(() => {
    const verb = props.side === 'seller' ? 'selling' : 'buying';
    const month = props.delta && props.delta.firstMonthLabel;
    return month
        ? `You started ${verb} in ${month}, so there is nothing to compare with yet.`
        : `You started ${verb} in this period, so there is nothing to compare with yet.`;
});
</script>

<style scoped>
.hero {
    min-width: 0;
}

.hero__label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0 0 var(--space-6);
    font-size: var(--size-lg);
    line-height: 1.45;
    color: var(--color-secondary);
}

.hero__value {
    margin: 0;
    font-weight: var(--weight-heavy);
    line-height: 0.95;
    letter-spacing: -0.025em;
    white-space: nowrap;
}

.hero__value--exchange {
    font-size: var(--size-hero);
}

.hero__value--cabinet {
    font-size: var(--size-hero-cabinet);
    line-height: 0.9;
}

.hero__value--both {
    font-size: var(--size-hero-both);
}

.hero__line {
    margin: var(--space-8) 0 0;
    font-size: var(--size-xl);
    line-height: 1.45;
    color: var(--color-ink-soft);
}

.hero__line--new {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-5);
    color: var(--color-ink);
}

.hero__pill {
    font-size: var(--size-sm-plus);
}

.hero__previous {
    margin: var(--space-2) 0 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
}

.hero__caption {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base);
    line-height: 1.45;
    color: var(--color-secondary);
}
</style>
