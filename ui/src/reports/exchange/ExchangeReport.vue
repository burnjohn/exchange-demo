<template>
    <div class="screen">
        <AppHeader v-bind="header" routed @navigate="emit('navigate', $event)" />
        <ExchangeTotals
            v-if="current === 'totals'"
            :selected="picked"
            :query="filters"
            @mode="switchMode"
            @change="onChange"
            @select="onSelect"
            @navigate="emit('navigate', $event)"
        />
        <ExchangeByPeriod v-else :query="filters" @mode="switchMode" @change="onChange" @navigate="emit('navigate', $event)" />
    </div>
</template>

<script setup>
// Exchange financial report by company (canvas Main + Period). The shell holds the header and the Totals /
// By period toggle; each mode is composed from kit components and one store (useExchangeTotals,
// useExchangeByPeriod). Persona and company come from the injected actor (spec AC-15), never from props.
// `mode`, `selected` and `query` are what the URL carries (redesign AC-13): they are the first state, and every
// change the person makes goes out as `query` (the full query object of the URL) for the app shell to write.
import { computed, reactive, ref } from 'vue';
import { todayOf, useActor, useClock } from '../../access/actor.js';
import AppHeader from '../../components/AppHeader/AppHeader.vue';
import { exchangeHeader } from '../screenHeader.js';
import ExchangeByPeriod from './ExchangeByPeriod.vue';
import ExchangeTotals from './ExchangeTotals.vue';
import { exchangeStateToQuery, validPeriod } from './urlState.js';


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
const emit = defineEmits(['navigate', 'sync-query']);

const current = ref(props.mode);
const picked = ref(props.selected);
const actor = useActor();
const header = computed(() => exchangeHeader(actor));
// Only what the person (or the URL) set: each mode keeps its own defaults for the rest. A period the screen does
// not offer today (an old link) is dropped.
const filters = reactive({ ...props.query });
const today = todayOf(useClock());
const period = validPeriod(props.query.period, today);
if (period === undefined) delete filters.period;
else filters.period = period;

function publish() {
    emit('sync-query', exchangeStateToQuery({ mode: current.value, selected: current.value === 'totals' ? picked.value : null, ...filters }));
}

function onChange(change) {
    Object.assign(filters, change);
    publish();
}

function onSelect(id) {
    picked.value = id;
    publish();
}

function switchMode(mode) {
    current.value = mode;
    publish();
}
</script>

<style scoped>
.screen {
    min-height: 100vh;
    background: var(--color-ground);
    color: var(--color-ink);
    font-family: var(--font-family);
}
</style>
