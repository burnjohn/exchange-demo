<template>
    <SideCabinet
        side="seller"
        :model="model"
        :filters="filters"
        :reload="reload"
        :export-file="() => exporter.download('seller', {})"
        :export-failed="exporter.failed.value"
        :traffic="traffic"
        @navigate="emit('navigate', $event)"
    />
</template>

<script setup>
// Seller cabinet (My sales, canvas Seller; redesign AC-21, AC-22): the actor's own company only.
// Persona and company come from the actor given to the data layer (spec AC-15); the only prop is the first state of
// "Your traffic" (the measure) from the URL.
import { watch } from 'vue';
import { useExport } from '../../stores/exports.js';
import { useCabinetTraffic } from '../../stores/useCabinetTraffic.js';
import { useSellerCabinet } from '../../stores/useSellerCabinet.js';
import SideCabinet from './SideCabinet.vue';
import { cabinetTrafficStateToQuery } from './urlState.js';

const props = defineProps({
    trafficQuery: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['navigate', 'sync-query']);

const { model, filters, reload } = useSellerCabinet();
const exporter = useExport();
const traffic = useCabinetTraffic({ period: () => filters.period, side: 'seller', initial: props.trafficQuery });
watch(() => traffic.state.measure, (measure) => emit('sync-query', cabinetTrafficStateToQuery({ measure })));
</script>
