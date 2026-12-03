<template>
    <section aria-label="Filters" class="filters" :class="{ 'filters--wide': variant === 'exchange' }">
        <div v-if="variant === 'exchange'" class="filters__field">
            <span class="filters__head"><span aria-hidden="true">Report</span><InfoTip label="Report type" :text="TIPS.reportType" /></span>
            <SegmentedControl
                label="Report type"
                :options="reportTypes"
                :value="filters.reportType"
                @change="change('reportType', $event)"
            />
        </div>
        <SelectField label="Period" :tip="TIPS.period" :options="filters.options.periods" :value="filters.period" @change="change('period', $event)" />
        <SelectField label="Group by" :tip="variant === 'exchange' ? TIPS.groupBy : TIPS.groupByCabinet" :options="groupings" :value="filters.groupBy" @change="change('groupBy', $event)" />
        <SelectField
            v-if="variant === 'exchange'"
            label="Account manager"
            :tip="TIPS.manager"
            :options="managers"
            :value="filters.managerId"
            @change="change('managerId', $event)"
        />
        <ToggleSwitch
            v-if="variant === 'exchange'"
            label="Show loss-making"
            :tip="TIPS.lossMaking"
            :checked="filters.showLossMaking"
            @change="change('showLossMaking', $event)"
        />
        <div class="filters__actions">
            <AppButton v-if="variant === 'exchange'" icon="link" :title="TIPS.copyLink" @click="emit('copy-link')">Copy link</AppButton>
            <AppButton icon="download" :title="TIPS.export" @click="emit('export')">Export</AppButton>
        </div>
    </section>
</template>

<script setup>
// Filter row (redesign AC-35; AC-13 keeps these in the URL at screen level): report type, period, group by,
// account manager and "Show loss-making" on exchange screens; period and group by on cabinets. Controlled: the
// `filters` piece of the view model in, `change({ key: value })` out; Copy link and Export are events.
import { computed } from 'vue';
import AppButton from '../AppButton/AppButton.vue';
import InfoTip from '../InfoTip/InfoTip.vue';
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue';
import SelectField from '../SelectField/SelectField.vue';
import ToggleSwitch from '../ToggleSwitch/ToggleSwitch.vue';

const props = defineProps({
    /** Filters of viewModels.js (cabinets: period, groupBy, options.periods). */
    filters: { type: Object, required: true },
    variant: { type: String, default: 'exchange', validator: (v) => ['exchange', 'cabinet'].includes(v) },
});

const emit = defineEmits(['change', 'copy-link', 'export']);

/** What each control does (info tooltips; the buttons show theirs on hover). */
const TIPS = Object.freeze({
    reportType: 'How the table is cut. By company: one row per company, its buyer and seller sides together. By buyer / By seller: only that side of each company, and its total. By region: one row per region of the endpoints.',
    period: 'The months the report covers. Every Δ compares with the period of the same length just before.',
    groupBy: 'The column step of the By period table: one column per month, week or day. More than 13 columns do not fit.',
    groupByCabinet: 'The step of your table and chart: one row per month, week or day.',
    manager: 'Only the companies of this account manager. Totals above stay for the whole exchange.',
    lossMaking: 'Off: companies on which the exchange lost money in the period are hidden from the table. On: they are listed too, with their loss in red. The Total row always counts every deal.',
    copyLink: 'Copies a link to this report with all its filters, to share or bookmark.',
    export: 'Downloads the table you see as an Excel file, with the same rows and columns.',
});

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
}

/* The ground colour and a bottom rule run edge to edge behind the sticky row (not clipped: dropdowns hang below). */
.filters::before {
    content: '';
    position: absolute;
    z-index: -1;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 100vw;
    transform: translateX(-50%);
    border-bottom: 1px solid var(--color-line-header);
    background: var(--color-ground);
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

.filters__head {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
}

.filters__actions {
    display: flex;
    gap: var(--space-4);
    margin-left: auto;
}
</style>
