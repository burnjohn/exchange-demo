<template>
    <SideCabinet
        side="seller"
        :model="model"
        :filters="filters"
        :reload="reload"
        :export-file="() => exporter.download('seller', {})"
        :export-failed="exporter.failed.value"
        @navigate="emit('navigate', $event)"
    />
</template>

<script setup>
// Seller cabinet (My sales, canvas Seller; redesign AC-21, AC-22): the actor's own company only.
// Persona and company come from the actor given to the data layer (spec AC-15); the screen has no props.
import { useExport } from '../../stores/exports.js';
import { useSellerCabinet } from '../../stores/useSellerCabinet.js';
import SideCabinet from './SideCabinet.vue';

const { model, filters, reload } = useSellerCabinet();
const exporter = useExport();
const emit = defineEmits(['navigate']);
</script>
