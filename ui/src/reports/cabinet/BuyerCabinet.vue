<template>
    <SideCabinet
        side="buyer"
        :model="model"
        :filters="filters"
        :reload="reload"
        :export-file="() => exporter.download('buyer', {})"
        :export-failed="exporter.failed.value"
        :traffic="traffic"
        @navigate="emit('navigate', $event)"
    />
</template>

<script setup>
// Buyer cabinet (My purchases, canvas Buyer; redesign AC-20): the actor's own company only.
// Persona and company come from the actor given to the data layer (spec AC-15); the only prop is the first state of
// "Your traffic" (the measure) from the URL.
import { watch } from 'vue';
import { useExport } from '../../stores/exports.js';
import { useBuyerCabinet } from '../../stores/useBuyerCabinet.js';
import { useCabinetTraffic } from '../../stores/useCabinetTraffic.js';
import SideCabinet from './SideCabinet.vue';
import { cabinetTrafficStateToQuery } from './urlState.js';

const props = defineProps({
    trafficQuery: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['navigate', 'sync-query']);

const { model, filters, reload } = useBuyerCabinet();
const exporter = useExport();
const traffic = useCabinetTraffic({ period: () => filters.period, side: 'buyer', initial: props.trafficQuery });
watch(() => traffic.state.measure, (measure) => emit('sync-query', cabinetTrafficStateToQuery({ measure })));
</script>
