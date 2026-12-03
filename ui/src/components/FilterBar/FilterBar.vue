<template>
    <section aria-label="Filters" class="filters" :class="{ 'filters--wide': variant === 'exchange' }">
        <div v-if="variant === 'exchange'" class="filters__field">
            <span aria-hidden="true">Report</span>
            <SegmentedControl
                label="Report type"
                :options="reportTypes"
                :value="filters.reportType"
                @change="change('reportType', $event)"
            />
        </div>
        <SelectField label="Period" :options="filters.options.periods" :value="filters.period" @change="change('period', $event)" />
        <SelectField label="Group by" :options="groupings" :value="filters.groupBy" @change="change('groupBy', $event)" />
        <SelectField
            v-if="variant === 'exchange'"
            label="Account manager"
            :options="managers"
            :value="filters.managerId"
            @change="change('managerId', $event)"
        />
        <ToggleSwitch
            v-if="variant === 'exchange'"
            label="Show loss-making"
            :checked="filters.showLossMaking"
            @change="change('showLossMaking', $event)"
        />
        <div class="filters__actions">
            <AppButton v-if="variant === 'exchange'" icon="link" @click="emit('copy-link')">Copy link</AppButton>
            <AppButton icon="download" @click="emit('export')">Export</AppButton>
        </div>
    </section>
</template>

<script setup>
// Filter row (redesign AC-35; AC-13 keeps these in the URL at screen level): report type, period, group by,
// account manager and "Show loss-making" on exchange screens; period and group by on cabinets. Controlled: the
// `filters` piece of the view model in, `change({ key: value })` out; Copy link and Export are events.
import { computed } from 'vue';
import AppButton from '../AppButton/AppButton.vue';
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue';
import SelectField from '../SelectField/SelectField.vue';
import ToggleSwitch from '../ToggleSwitch/ToggleSwitch.vue';

const props = defineProps({
    /** Filters of viewModels.js (cabinets: period, groupBy, options.periods). */
    filters: { type: Object, required: true },
    variant: { type: String, default: 'exchange', validator: (v) => ['exchange', 'cabinet'].includes(v) },
});

const emit = defineEmits(['change', 'copy-link', 'export']);

const reportTypes = [
    { value: 'by-company', label: 'By company' },
    { value: 'by-buyer', label: 'By buyer' },
    { value: 'by-seller', label: 'By seller' },
    { value: 'by-region', label: 'By region' },
];
const groupings = [
    { value: 'month', label: 'Month' },
    { value: 'week', label: 'Week' },
    { value: 'day', label: 'Day' },
];

const managers = computed(() => [
    { value: null, label: 'All managers' },
    ...((props.filters.options && props.filters.options.managers) || []).map((m) => ({ value: m.id, label: m.name })),
]);

function change(key, value) {
    emit('change', { [key]: value });
}
</script>

<style scoped>
.filters {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-7) var(--space-8);
    max-width: var(--layout-max-cabinet);
    margin: 0 auto;
    padding: var(--space-9) var(--layout-gutter);
    /* Stays at the top while the report scrolls; the ground colour runs edge to edge behind it. */
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--color-ground);
    box-shadow: 0 0 0 100vmax var(--color-ground), 0 1px 0 100vmax var(--color-line-header);
    clip-path: inset(0 -100vmax -1px);
}

.filters--wide {
    max-width: var(--layout-max-exchange);
}

.filters__field {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.filters__actions {
    display: flex;
    gap: var(--space-4);
    margin-left: auto;
}
</style>
