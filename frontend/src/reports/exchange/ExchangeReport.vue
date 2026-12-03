<template>
    <div class="screen">
        <AppHeader v-bind="header" routed />
        <ExchangeTotals v-if="current === 'totals'" :selected="selected" :query="query" @mode="current = $event" />
        <ExchangeByPeriod v-else :query="query" @mode="current = $event" />
    </div>
</template>

<script setup>
// Exchange financial report by company (canvas Main + Period). The shell holds the header and the Totals /
// By period toggle; each mode is composed from kit components and one store (useExchangeTotals,
// useExchangeByPeriod). Persona and company come from the injected actor (spec AC-15), never from props.
// `mode`, `selected` and `query` are what the URL will carry (redesign AC-13, after R4); here they are the first state.
import { computed, ref } from 'vue';
import { useActor } from '../../access/actor.js';
import AppHeader from '../../components/AppHeader/AppHeader.vue';
import { exchangeHeader } from '../screenHeader.js';
import ExchangeByPeriod from './ExchangeByPeriod.vue';
import ExchangeTotals from './ExchangeTotals.vue';

const props = defineProps({
    /** 'totals' or 'by-period': the table layout the screen opens in. */
    mode: { type: String, default: 'totals', validator: (v) => ['totals', 'by-period'].includes(v) },
    /** Company id selected (and expanded) when the screen opens; null for none. */
    selected: { type: Number, default: null },
    /**
     * First filters, e.g. { showLossMaking: true } (Totals and By period), { metric: 'dspSpend' } or
     * { period: 'sep-nov-2026', groupBy: 'day' } (By period).
     */
    query: { type: Object, default: () => ({}) },
});

const current = ref(props.mode);
const actor = useActor();
const header = computed(() => exchangeHeader(actor));
</script>

<style scoped>
.screen {
    min-height: 100vh;
    background: var(--color-ground);
    color: var(--color-ink);
    font-family: var(--font-family);
}
</style>
