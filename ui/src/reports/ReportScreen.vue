<template>
    <div class="screen" :class="`report-${config.name}`">
        <AppHeader v-bind="header" routed @navigate="emit('navigate', $event)" />

        <div class="page">
            <h1 class="title wide">{{ heading }}</h1>

            <!-- General ARPC: average revenue per company within a priority, this year up to last month. -->
            <section v-if="showGeneral" class="card" aria-labelledby="general-title">
                <div class="card__head">
                    <h2 id="general-title" class="card__title">General ARPC</h2>
                    <InfoTip label="General ARPC" text="Average revenue per company within a priority" />
                </div>
                <p v-if="report.generalStatus.value === 'loading'" class="note" role="status">Loading…</p>
                <p v-else-if="report.generalStatus.value === 'error'" class="note note--error" role="alert">General ARPC could not be loaded.</p>
                <p v-else-if="!generalTable" class="note">No full month this year yet.</p>
                <DataTable
                    v-else
                    caption="General ARPC per month and priority"
                    empty-value="—"
                    :fields="generalTable.fields"
                    :items="generalTable.items"
                    :top-headers="generalTable.topHeaders"
                    no-footer
                />
            </section>

            <section class="card" :aria-label="config.filteredTitle || 'Report'">
                <h2 v-if="config.filteredTitle" class="card__title">{{ config.filteredTitle }}</h2>

                <form class="filters" aria-label="Filters" @submit.prevent="report.run()">
                    <template v-for="control in controls">
                        <RangeField
                            v-if="control.type === 'daterange' || control.type === 'monthrange'"
                            :key="`${control.keyFrom}-range`"
                            :label="textOf(control.label)"
                            :tip="tipFor(control)"
                            :kind="control.type === 'daterange' ? 'date' : 'month'"
                            :from="params[control.keyFrom]"
                            :to="params[control.keyTo]"
                            @change="setRange(control, $event)"
                        />
                        <MultiSelect
                            v-else-if="control.type === 'multi'"
                            :key="control.key"
                            :label="textOf(control.label)"
                            :tip="tipFor(control)"
                            :options="optionsOf(control)"
                            :value="params[control.key]"
                            @change="report.set(control.key, $event)"
                        />
                        <div v-else :key="control.key" class="filters__select">
                            <SelectField
                                :label="textOf(control.label)"
                                :tip="tipFor(control)"
                                :options="selectOptions(control)"
                                :value="String(params[control.key] ?? '')"
                                @change="report.set(control.key, $event)"
                            />
                        </div>
                    </template>
                    <div class="filters__actions">
                        <AppButton type="submit" variant="primary" title="Runs the report with these filters and puts them in the address, so the link opens the same report." :disabled="report.status.value === 'loading'">Generate</AppButton>
                    </div>
                </form>

                <div v-if="view" class="tools">
                    <MultiSelect
                        v-if="!config.noToggles && toggles.length"
                        label="Columns"
                        tip="Which columns the table shows. Status, priority and the other company details also change what the report asks for: press Generate after changing them."
                        placeholder="None"
                        :options="toggleOptions"
                        :value="visibleToggles"
                        @change="setToggles"
                    />
                    <AppButton v-if="view.charts" title="Shows or hides the trend of the top 20 and their share of the total." :aria-pressed="showCharts ? 'true' : 'false'" @click="showCharts = !showCharts">
                        {{ showCharts ? 'Hide charts' : 'Show charts' }}
                    </AppButton>
                    <template v-if="!config.noExport && can('export')">
                        <AppButton icon="download" title="Downloads this report as an Excel file: the same request, rows and columns." :disabled="report.exporting.value" @click="report.download('xlsx')">
                            {{ report.exporting.value ? 'Exporting…' : 'Export Excel' }}
                        </AppButton>
                        <AppButton title="Downloads this report as a CSV file." :disabled="report.exporting.value" @click="report.download('csv')">CSV</AppButton>
                    </template>
                    <p v-if="report.exportFailed.value" class="note note--error" role="alert">{{ report.exportFailed.value }}</p>
                    <p v-if="config.legend" class="legend"><span class="legend__swatch" aria-hidden="true"></span>{{ config.legend }}</p>
                </div>

                <div v-if="view && view.charts && showCharts" class="charts">
                    <TrendChart class="charts__trend" :title="view.charts.title" :rows="view.charts.trend" />
                    <ShareChart class="charts__share" :title="view.charts.title" :rows="view.charts.share" />
                </div>

                <div v-if="view && view.tableTitle" class="card__head">
                    <h3 class="card__subtitle">{{ view.tableTitle }}</h3>
                    <InfoTip v-if="config.tooltip" :label="view.tableTitle" :text="config.tooltip" />
                </div>

                <p v-if="report.status.value === 'idle'" class="note">Choose the filters and press Generate.</p>
                <p v-else-if="report.status.value === 'loading'" class="note" role="status">Loading…</p>
                <div v-else-if="report.status.value === 'error'" class="alert" role="alert">
                    <p class="alert__message">{{ report.error.value.message }}</p>
                    <ul v-if="report.error.value.reasons.length" class="alert__reasons">
                        <li v-for="reason in report.error.value.reasons" :key="reason">{{ reason }}</li>
                    </ul>
                    <AppButton icon="retry" @click="report.run()">Try again</AppButton>
                </div>
                <p v-else-if="view && view.items.length === 0" class="note">No data to display.</p>
                <DataTable
                    v-else-if="view"
                    :key="tableKey"
                    :caption="view.tableTitle || heading"
                    :fields="tableFields"
                    :items="view.items"
                    :totals="view.totals"
                    :top-headers="tableHeaders"
                    :no-footer="view.noFooter"
                    :row-class="view.rowClass"
                    :cell-class="view.cellClass"
                    :sorting="view.sorting"
                    :empty-value="view.emptyValue || ''"
                    :sort-by="config.sort.by"
                    :sort-desc="config.sort.desc"
                />
            </section>
        </div>
    </div>
</template>

<script setup>
// One screen for the config-driven reports (redesign S6, AC-40–AC-42): Financial overview, Profit by and ARPC
// drawn with the kit (header, filter row, select/multi/range fields, states, DataTable, TrendChart, ShareChart).
// The config builds the request and the table exactly as before; the parameters live in the URL.
import { computed, onMounted, ref, watch } from 'vue';
import { useActor } from '../access/actor.js';
import { useAccessStore } from '../access/store.js';
import AppButton from '../components/AppButton/AppButton.vue';
import AppHeader from '../components/AppHeader/AppHeader.vue';
import DataTable from '../components/DataTable/DataTable.vue';
import InfoTip from '../components/InfoTip/InfoTip.vue';
import MultiSelect from '../components/MultiSelect/MultiSelect.vue';
import RangeField from '../components/RangeField/RangeField.vue';
import SelectField from '../components/SelectField/SelectField.vue';
import ShareChart from '../components/ShareChart/ShareChart.vue';
import TrendChart from '../components/TrendChart/TrendChart.vue';
import { useConfigReport } from '../stores/useConfigReport.js';
import { generalRequest, monthsBetween, POTENTIALS } from './arpc.js';
import { exchangeHeader } from './screenHeader.js';

const props = defineProps({
    config: { type: Object, required: true },
    /** The URL query the screen opens with. */
    query: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['navigate', 'sync-query']);

const access = useAccessStore();
const actor = useActor();
const getContext = () => ({ persona: access.persona, capabilities: access.capabilities });
const can = (capability) => access.capabilities.includes(capability);

const report = useConfigReport(props.config, getContext, { query: props.query, onQuery: (query) => emit('sync-query', query) });
const params = report.params;
const toggles = report.toggles;
const view = report.view;
const showCharts = ref(false);

const header = computed(() => exchangeHeader(actor, props.config.name));
const heading = computed(() => props.config.tab || props.config.title);
document.title = `${heading.value} | AdExchange`;

const textOf = (value) => (typeof value === 'function' ? value(params.value) : value);
/** What a filter does: the config's own note first (e.g. the integration-type caveat), else a line per kind. */
const CONTROL_TIPS = {
    dateFrom: 'The days the report covers, both ends included.',
    from: 'The months the report covers, both ends included.',
    type: 'What one row of the table is: a buyer (DSP), a seller (SSP), a region, or a manager.',
    groupBy: 'One column per day, week, month or quarter of the period.',
    side: 'Whose companies the report reads: sellers (SSP) or buyers (DSP).',
    company: 'Only these companies. Empty: all of them.',
    accountManager: 'Only the companies of this account manager.',
    salesManager: 'Only the companies of this BizDev manager.',
    manager: 'Only this manager. Empty: every manager, one row each.',
    intFrom: 'Only companies integrated in these months.',
    lostFrom: 'Only companies lost in these months.',
    priority: 'Only companies of these priorities (high, medium, low).',
    status: 'Only companies in these statuses.',
    country: 'Only companies from these countries. A group adds all its countries.',
    integration: 'Only this integration type.',
};
const tipFor = (control) => {
    const own = control.tooltip ? control.tooltip(params.value) : '';
    const base = CONTROL_TIPS[control.key ?? control.keyFrom] || '';
    return [base, own].filter(Boolean).join(' ');
};

const controls = computed(() => props.config.controls.filter((control) => !control.show || control.show(params.value, report.ctx.value)));

function optionsOf(control) {
    if (control.type === 'manager') {
        return report.reference.managers(textOf(control.kind), control.side(params.value)).map((user) => ({ code: String(user.id), label: user.name }));
    }
    return control.options(report.reference, report.ctx.value, params.value);
}

/** A select: config options as { value, label }; filters that may be empty get an "All" (or placeholder) first. */
function selectOptions(control) {
    const options = optionsOf(control).map((o) => ({ value: String(o.code), label: o.label }));
    const emptyAllowed = control.type === 'manager' || control.allowEmpty === true;
    return emptyAllowed ? [{ value: '', label: control.placeholder ?? 'All' }, ...options] : options;
}

function setRange(control, { from, to }) {
    report.set(control.keyFrom, from);
    report.set(control.keyTo, to);
}

const toggleOptions = computed(() => toggles.value.map((t) => ({ code: t.key, label: t.label })));
const visibleToggles = computed(() => toggles.value.filter((t) => t.visible).map((t) => t.key));
function setToggles(keys) {
    toggles.value = toggles.value.map((t) => ({ ...t, visible: keys.includes(t.key) }));
}

// The old table had a spacer column at the end (ARPC); the kit table does not need it.
const isSpacer = (key) => String(key).startsWith('empty');
const tableFields = computed(() => (view.value ? view.value.fields.filter((f) => !isSpacer(f.key)) : []));
const tableHeaders = computed(() => (view.value ? (view.value.topHeaders || []).filter((h) => !String(h.cls || '').includes('last-column')) : []));
// A new column set resets the table's own sort to the config's default.
const tableKey = computed(() => tableFields.value.map((f) => f.key).join('|'));

const showGeneral = computed(() => props.config.generalArpc && can('arpc'));
const generalType = computed(() => (props.config.name === 'arpc' ? params.value.type : 'account_manager'));

/**
 * General ARPC as a table that fits: one row per month, one column per priority (the old layout put up to 33
 * columns in one row, which ran off the card).
 */
const generalTable = computed(() => {
    const row = report.general.value;
    if (!row) return null;
    const body = generalRequest(generalType.value);
    if (!body) return null;
    const months = monthsBetween(body.dateFrom.slice(0, 7), body.dateTo.slice(0, 7));
    const fields = [
        { key: 'month', label: 'Month', sortable: false, tdClass: 'name-field' },
        ...POTENTIALS.map((p) => ({ key: p.key, label: `${p.label} priority`, sortable: false })),
    ];
    const items = months.map((m) => ({
        month: m.label,
        ...Object.fromEntries(POTENTIALS.map((p) => [p.key, row[`${m.key}_${p.key}`] ?? null])),
    }));
    return { fields, items, topHeaders: [] };
});

watch(generalType, (type) => {
    if (showGeneral.value) report.loadGeneral(type);
});

watch(report.status, (status) => {
    if (status === 'ok' && props.config.autoCharts) showCharts.value = true;
});

onMounted(() => {
    report.open();
    if (showGeneral.value) report.loadGeneral(generalType.value);
});
</script>

<style scoped>
.screen {
    min-height: 100vh;
    background: var(--color-ground);
    color: var(--color-ink);
    font-family: var(--font-family);
}

.page {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: var(--space-10) var(--layout-gutter) 56px;
}

.title {
    margin: 0;
    font-size: var(--size-7xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.card {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    min-width: 0;
    padding: clamp(20px, 3vw, 40px);
    border-radius: var(--radius-card);
    background: var(--color-surface);
}

.card :deep(.dt__box) {
    border: 1px solid var(--color-line);
}

.card__head {
    display: flex;
    align-items: center;
    gap: var(--space-3);
}

.card__title {
    margin: 0;
    font-size: var(--size-5xl);
    font-weight: var(--weight-heavy);
}

.card__subtitle {
    margin: 0;
    font-size: var(--size-2xl);
    font-weight: var(--weight-semibold);
}

.filters {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-10) var(--space-12);
}

.filters__select {
    display: flex;
    align-items: flex-end;
    gap: var(--space-1);
}

.filters__tip {
    margin-bottom: var(--space-4);
}

.filters__actions {
    margin-left: auto;
}

.tools {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-6) var(--space-8);
    padding-top: var(--space-10);
    border-top: 1px solid var(--color-line);
}

.legend {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    max-width: 70ch;
    margin: 0 0 0 auto;
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
}

.legend__swatch {
    flex: 0 0 auto;
    width: 18px;
    height: 18px;
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-md);
    background: var(--color-highlight-row);
}

.charts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-12);
}

.charts__trend {
    flex: 1.6 1 520px;
}

.charts__share {
    flex: 1 1 380px;
}

.note {
    margin: 0;
    padding: var(--space-6) 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
}

.note--error {
    color: var(--color-loss);
}

.alert {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-9);
    padding: var(--space-9);
    border-radius: var(--radius-card);
    box-shadow: inset 4px 0 0 var(--color-loss);
    background: var(--color-surface-muted);
}

.alert__message {
    margin: 0;
    font-size: var(--size-xl);
}

.alert__reasons {
    flex-basis: 100%;
    margin: 0;
    padding-left: var(--space-9);
    color: var(--color-ink-soft);
}
</style>
