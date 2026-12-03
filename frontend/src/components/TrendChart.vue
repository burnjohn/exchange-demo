<script setup>
import ChartPanel from './ChartPanel.vue';

defineProps({ title: { type: String, default: '' }, rows: { type: Array, required: true }, options: { type: Object, default: () => ({}) } });
</script>

<template>
    <ChartPanel :title="title" show-download-button :chart-data="rows" :chart-option="options" ref-chart="lineChart" type-chart="LineChart" />
</template>
