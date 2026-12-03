<template>
    <div role="table" aria-label="How net profit is calculated" class="calc">
        <div role="row" class="calc__row">
            <span role="cell" class="calc__op"></span>
            <span role="cell"><span class="sw sw--bought" aria-hidden="true"></span>Bought from us</span>
            <span role="cell" class="calc__value num">{{ money(calculation.bought) }}</span>
            <span role="cell" class="calc__delta num"><DeltaBadge :delta="calculation.boughtDelta" :tone-down="false" /></span>
        </div>
        <div role="row" class="calc__row">
            <span role="cell" class="calc__op"><span aria-hidden="true">−</span><span class="sr-only">minus</span></span>
            <span role="cell"><span class="sw sw--sold" aria-hidden="true"></span>Sold to us</span>
            <span role="cell" class="calc__value num">{{ money(calculation.sold) }}</span>
            <span role="cell" class="calc__delta num"><DeltaBadge :delta="calculation.soldDelta" :tone-down="false" /></span>
        </div>
        <div role="row" class="calc__row">
            <span role="cell" class="calc__op"><span aria-hidden="true">=</span><span class="sr-only">equals</span></span>
            <span role="cell"
                >Gross profit
                <span class="calc__note"
                    >(margin {{ percent(calculation.margin) }}<template v-if="hasMarginDelta"
                        >, <DeltaBadge :delta="calculation.marginDelta" :tone-down="false" /></template
                    >)</span
                ></span
            >
            <span role="cell" class="calc__value num">{{ money(calculation.gross) }}</span>
            <span role="cell"></span>
        </div>
        <div role="row" class="calc__row">
            <span role="cell" class="calc__op"><span aria-hidden="true">−</span><span class="sr-only">minus</span></span>
            <span role="cell">Revenue share and SWYM deals</span>
            <span role="cell" class="calc__value num">{{ money(calculation.deduction) }}</span>
            <span role="cell"></span>
        </div>
        <div role="row" class="calc__row calc__row--total">
            <span role="cell" class="calc__op calc__op--total"><span aria-hidden="true">=</span><span class="sr-only">equals</span></span>
            <span role="cell">Net profit</span>
            <span role="cell" class="calc__value num" :class="{ 'calc__value--loss': calculation.netProfit < 0 }">{{
                money(calculation.netProfit)
            }}</span>
            <span role="cell"></span>
        </div>
    </div>
</template>

<script setup>
// The calculation under the exchange hero (redesign AC-5): Bought from us − Sold to us = Gross profit (margin)
// − Revenue share and SWYM deals = Net profit. Every line is the report's own total as given in `calculation`:
// the component formats, it never adds or subtracts (the contract test checks the numbers add up).
import { computed } from 'vue';
import DeltaBadge from '../DeltaBadge/DeltaBadge.vue';
import { moneyCompact, percent } from '../format/index.js';

const props = defineProps({
    /** ExchangeTotals.calculation: { bought, boughtDelta, sold, soldDelta, gross, margin, marginDelta, deduction, netProfit } */
    calculation: { type: Object, required: true },
});

const money = (v) => moneyCompact(v);
const hasMarginDelta = computed(() => {
    const d = props.calculation.marginDelta;
    return d && ['up', 'down', 'flat'].includes(d.kind);
});
</script>

<style scoped>
.calc {
    display: flex;
    flex-direction: column;
}

.calc__row {
    display: grid;
    grid-template-columns: 22px 1fr auto auto;
    column-gap: var(--space-8);
    align-items: baseline;
    padding: 11px 0;
    border-top: 1px solid var(--color-line);
    font-size: var(--size-lg);
}

.calc__row--total {
    border-top: 1.5px solid var(--color-ink);
    font-size: var(--size-xl);
    font-weight: var(--weight-bold);
}

.calc__op {
    color: var(--color-secondary);
}

.calc__op--total {
    color: var(--color-ink);
}

.calc__value {
    text-align: right;
}

.calc__value--loss {
    color: var(--color-loss);
}

.calc__delta {
    min-width: 64px;
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.calc__note {
    font-size: var(--size-md);
    color: var(--color-secondary);
}
</style>
