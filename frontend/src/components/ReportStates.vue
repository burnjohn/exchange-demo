<script setup>
import { computed } from 'vue';

const props = defineProps({
    status: { type: String, required: true },
    error: { type: Object, default: null },
    empty: { type: Boolean, default: false },
});

const reasons = computed(() => Object.values(props.error?.errors ?? {}).flat());
const message = computed(() => {
    if (props.error?.status === 401) return 'No access: choose a persona in the header, or sign in.';
    if (props.error?.status === 422) return 'This report cannot be run with these parameters.';
    return props.error?.message ?? 'The report could not be loaded.';
});
</script>

<template>
    <div v-if="status === 'loading'" class="table-wrap portlet-body text-center report-state" role="status">Loading…</div>
    <div v-else-if="status === 'error'" class="table-wrap portlet-body report-state alert alert-danger" role="alert">
        <strong>{{ message }}</strong>
        <ul v-if="reasons.length" class="m-b-0px">
            <li v-for="reason in reasons" :key="reason">{{ reason }}</li>
        </ul>
    </div>
    <div v-else-if="status === 'ok' && empty" class="table-wrap portlet-body text-center report-state">No data to display</div>
</template>
