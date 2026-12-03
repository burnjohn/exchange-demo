<script setup>
/** A from/to month pair (`YYYY-MM`, empty when not set). Both ends travel in the URL, so the control is fully restorable. */
const props = defineProps({ from: { type: String, default: '' }, to: { type: String, default: '' } });
const emit = defineEmits(['change']);

function update(which, value) {
    const next = { from: props.from, to: props.to, [which]: value };
    // A range needs both ends: picking one end fills the other, and the end never comes before the start.
    if (next.from && !next.to) next.to = next.from;
    if (next.to && !next.from) next.from = next.to;
    if (next.from && next.to && next.to < next.from) next[which === 'from' ? 'to' : 'from'] = value;
    emit('change', next);
}
</script>

<template>
    <div class="month-range-input">
        <input type="month" class="form-control" :value="from" aria-label="From month" @change="update('from', $event.target.value)">
        <span class="month-range-input__dash">–</span>
        <input type="month" class="form-control" :value="to" aria-label="To month" @change="update('to', $event.target.value)">
    </div>
</template>

<style scoped>
.month-range-input { display: flex; align-items: center; gap: 6px; }
.month-range-input .form-control { min-width: 130px; }
</style>
