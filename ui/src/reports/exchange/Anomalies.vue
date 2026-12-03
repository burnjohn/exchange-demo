<template>
    <div class="screen">
        <AppHeader v-bind="header" routed @navigate="emit('navigate', $event)" />

        <section v-if="!forbidden" aria-label="Filters" class="filters">
            <label class="field">
                <span class="field__label">Day</span>
                <input class="field__input" type="date" :value="filters.day" :max="today" title="The day to compare with the 28 days before it." @change="setFilters({ day: $event.target.value })" />
            </label>
            <SelectField label="Metric" tip="Which figure of each company is compared with its own baseline." :options="METRIC_OPTIONS" :value="filters.metric" @change="setFilters({ metric: $event })" />
            <SelectField label="Threshold" tip="How far from its baseline a company has to be to be listed." :options="THRESHOLD_OPTIONS" :value="filters.threshold" @change="setFilters({ threshold: $event })" />
            <label class="field">
                <span class="field__label">Your name</span>
                <input v-model="author" class="field__input" type="text" maxlength="120" title="Shown on the acknowledgements you write." />
            </label>
            <AppButton icon="download" title="Download the anomalies of this day as CSV." @click="download">Export CSV</AppButton>
        </section>

        <div class="page">
            <ReportState :status="status" context="exchange" :cabinet-href="cabinetHref" @retry="reload" @go-to-cabinet="goCabinet">
                <template v-if="result">
                    <div class="head">
                        <h1 class="head__title wide">Anomalies on {{ result.day }}</h1>
                        <p class="head__lead">
                            Each company against its own average from {{ result.baseline.from }} to {{ result.baseline.to }}.
                            Listed when it moved by {{ result.threshold }}% or more.
                        </p>
                    </div>

                    <ul v-if="result.items.length" class="list">
                        <li v-for="item in result.items" :key="item.companyId" class="item" :data-direction="item.direction">
                            <div class="item__main">
                                <a class="item__name" :href="linkOf(item)" @click.prevent="emit('navigate', linkOf(item))">{{ item.name }}</a>
                                <span class="item__badge">{{ item.direction === 'spike' ? 'Spike' : 'Drop' }} {{ signed(item.changePercent) }}</span>
                            </div>
                            <p class="item__figures">
                                {{ money(item.value) }} on the day, usually {{ money(item.baselineMean) }} a day
                            </p>
                            <div v-if="item.acknowledgement" class="item__ack">
                                <span class="item__ack-by">{{ item.acknowledgement.acknowledgedBy }}:</span>
                                <span class="item__ack-note" v-html="item.acknowledgement.note"></span>
                            </div>
                            <form v-else class="item__form" @submit.prevent="acknowledge(item)">
                                <textarea v-model="notes[item.companyId]" class="item__note" maxlength="500" rows="2" placeholder="Why did it happen?" />
                                <AppButton type="submit" title="Mark this anomaly as looked at, with your note." :disabled="!notes[item.companyId]">Acknowledge</AppButton>
                            </form>
                        </li>
                    </ul>
                    <p v-else class="empty" role="status" data-test="nothing">No anomalies on {{ result.day }}.</p>
                </template>
            </ReportState>
        </div>
    </div>
</template>

<script setup>
// Anomalies (exchange; anomaly-insights spec AC-6): the companies whose figure on a day is far from their own
// 28-day baseline, a link per company into the by-company report, and acknowledging an anomaly with a note.
// Data only from useAnomalies. Day, metric and threshold are the URL's (`sync-query`, as What changed).
import { computed, reactive, ref, watch } from 'vue';
import { todayOf, useActor, useClock } from '../../access/actor.js';
import AppButton from '../../components/AppButton/AppButton.vue';
import AppHeader from '../../components/AppHeader/AppHeader.vue';
import ReportState from '../../components/ReportState/ReportState.vue';
import SelectField from '../../components/SelectField/SelectField.vue';
import { useAnomalies } from '../../stores/useAnomalies.js';
import { cabinetHrefOf, exchangeHeader } from '../screenHeader.js';
import { anomaliesStateToQuery } from './anomaliesUrl.js';
import { exchangeLink } from './urlState.js';

const props = defineProps({
    /** First filters from the URL: { day, metric, threshold }. */
    query: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['navigate', 'sync-query']);

const METRIC_OPTIONS = [
    { value: 'dspSpend', label: 'Bought (buyer spend)' },
    { value: 'sspSpend', label: 'Sold (seller payout)' },
    { value: 'netProfit', label: 'Net profit' },
];
const THRESHOLD_OPTIONS = [30, 50, 100, 200].map((t) => ({ value: t, label: `${t}%` }));

const actor = useActor();
const today = todayOf(useClock());
const { filters, status, result, reload, acknowledge: save, download } = useAnomalies(today, props.query);
const header = computed(() => exchangeHeader(actor, 'anomalies'));
const cabinetHref = cabinetHrefOf(actor);
const forbidden = computed(() => status.value.state === 'forbidden');

const notes = reactive({});
const author = ref(localStorage.getItem('anomalies.author') || '');
watch(author, (name) => localStorage.setItem('anomalies.author', name));

const money = (v) => `$${Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
const signed = (p) => `${p > 0 ? '+' : ''}${p}%`;

function setFilters(change) {
    Object.assign(filters, change);
    emit('sync-query', anomaliesStateToQuery({ ...filters }, today));
}

/** "Open in the report": the Totals screen with this company selected (INS-03). */
const linkOf = (item) => exchangeLink({ company: item.name });

async function acknowledge(item) {
    await save(item, notes[item.companyId], author.value || undefined);
    delete notes[item.companyId];
}

function goCabinet(event) {
    if (event) event.preventDefault();
    emit('navigate', cabinetHref);
}
</script>

<style scoped>
.screen {
    min-height: 100vh;
    background: var(--color-ground);
    color: var(--color-ink);
    font-family: var(--font-family);
}

.filters {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-7) var(--space-8);
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: var(--space-9) var(--layout-gutter);
}

.field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.field__label {
    font-size: var(--size-sm);
    color: var(--color-secondary);
}

.field__input {
    font: inherit;
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    color: var(--color-ink);
}

.page {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: 0 var(--layout-gutter) 56px;
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
}

.head__title {
    margin: 0;
    font-size: var(--size-5xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.head__lead {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
    max-width: 80ch;
}

.list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr));
    gap: var(--space-8);
}

.item {
    padding: var(--space-8);
    border: 1px solid var(--color-line);
    border-radius: var(--radius-card);
    background: var(--color-surface);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.item__main {
    display: flex;
    justify-content: space-between;
    gap: var(--space-4);
    align-items: baseline;
}

.item__name {
    font-size: var(--size-xl);
    font-weight: var(--weight-heavy);
    color: var(--color-ink);
}

.item__badge {
    font-variant-numeric: tabular-nums;
    font-weight: var(--weight-heavy);
}

.item[data-direction='drop'] .item__badge {
    color: var(--color-loss);
}

.item[data-direction='spike'] .item__badge {
    color: var(--color-gain);
}

.item__figures,
.item__ack {
    margin: 0;
    color: var(--color-secondary);
}

.item__ack-by {
    font-weight: var(--weight-heavy);
    margin-right: var(--space-2);
}

.item__form {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
}

.item__note {
    font: inherit;
    padding: var(--space-3);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    resize: vertical;
}

.empty {
    margin: 0;
    padding: var(--space-9);
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--radius-card);
    font-size: var(--size-base);
}
</style>
