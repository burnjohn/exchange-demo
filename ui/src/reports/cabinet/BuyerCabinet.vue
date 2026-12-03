<template>
    <SideCabinet
        side="buyer"
        :model="model"
        :filters="filters"
        :reload="reload"
        :export-file="() => exporter.download('buyer', {})"
        :export-failed="exporter.failed.value"
        @navigate="emit('navigate', $event)"
    />
</template>

<script setup>
// Buyer cabinet (My purchases, canvas Buyer; redesign AC-20): the actor's own company only.
// Persona and company come from the actor given to the data layer (spec AC-15); the screen has no props.
import { useExport } from '../../stores/exports.js';
import { useBuyerCabinet } from '../../stores/useBuyerCabinet.js';
import SideCabinet from './SideCabinet.vue';

const { model, filters, reload } = useBuyerCabinet();
const exporter = useExport();
const emit = defineEmits(['navigate']);
</script>
