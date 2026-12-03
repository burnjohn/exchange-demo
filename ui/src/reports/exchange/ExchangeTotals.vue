<template>
    <div class="totals">
        <FilterBar v-if="!forbidden" :filters="filters" @change="setFilters" @copy-link="copyCurrentLink" @export="exporter.download('exchange-totals', { filters })" />
        <p v-if="exporter.failed.value" class="export-error" role="alert">The export failed. Try again.</p>

        <div class="page" :class="{ 'page--state': !ready && !stale }">
            <ReportState
                :status="model.status"
                context="exchange"
                :cabinet-href="cabinetHref"
                @retry="reload"
                @clear-filters="clearFilters"
                @show-loss-making="setFilters({ showLossMaking: true })"
                @earliest-period="setFilters({ period: earliestPeriod })"
                @go-to-cabinet="goCabinet"
            >
                <!-- Vue 2 renders default-slot children eagerly: only build them when there is data. -->
                <template v-if="model.hero">
                    <section class="hero" :aria-label="`Exchange result for ${model.periodLabel}`">
                        <div class="hero__card">
                            <div class="hero__figures">
                                <HeroFigure
                                    :label="`Exchange net profit, ${model.periodLabel}`"
                                    :value="model.hero.netProfit"
                                    :delta="model.hero.delta"
                                    :tip="HERO_TIP"
                                />
                                <CalculationLine :calculation="model.calculation" />
                            </div>
                            <div class="hero__chart">
                                <MirroredBarChart :months="model.months" :partial-month="model.partialMonth" />
                            </div>
                        </div>
                    </section>

                    <section class="share" aria-labelledby="share-title" data-test="share-card">
                        <div class="share__card">
                            <div class="share__head">
                                <div>
                                    <h2 id="share-title" class="share__title wide">{{ shareCopy.title }}</h2>
                                    <p class="share__lead">{{ shareCopy.lead(model.periodLabel) }}</p>
                                </div>
                                <SegmentedControl label="Side of the trade" :options="SHARE_SIDES" :value="shareSide" @change="shareSide = $event" />
                            </div>
                            <ShareDonut
                                :slices="share.slices"
                                :total="share.total"
                                :n="share.n"
                                :measure="SHARE_MEASURES[shareSide]"
                                :period-label="model.periodLabel"
                                :empty-text="shareCopy.empty(model.periodLabel)"
                                :total-note="filters.showLossMaking ? '' : SHARE_HIDDEN_NOTE"
                            />
                        </div>
                    </section>

                    <main class="body">
                        <section class="companies" aria-labelledby="companies-title">
                            <div class="companies__head">
                                <div>
                                    <h2 id="companies-title" class="companies__title wide">{{ tableCopy.title }}</h2>
                                    <p class="companies__lead">
                                        {{ tableCopy.lead }}
                                        <a :href="CHANGES_PATH" class="link" data-test="what-changed-link" @click="goChanges">What changed since {{ withoutYear(model.previousPeriodLabel) }}</a>
                                    </p>
                                </div>
                                <SegmentedControl label="Table layout" :options="MODES" value="totals" routed @change="emit('mode', $event)" />
                            </div>
                            <CompanyTable
                                :rows="shownRows"
                                :total="model.total"
                                :selected-id="selectedId"
                                :expanded-id="expandedId"
                                :previous-label="withoutYear(model.previousPeriodLabel)"
                                :spark-months="sparkMonths"
                                :name-header="tableCopy.nameHeader"
                                :aria-label="`${tableCopy.title}, ${model.periodLabel}`"
                                @select="pick"
                            >
                                <template v-if="model.rows.length > ROWS_SHOWN" #action>
                                    <button type="button" class="link" :aria-expanded="String(showAll)" @click="showAll = !showAll">
                                        {{ showAll ? `Show top ${ROWS_SHOWN}` : `Show all ${model.rows.length} companies` }}
                                    </button>
                                </template>
                            </CompanyTable>
                        </section>

                        <template v-if="panelModel">
                            <CompanyPanel
                                v-if="panelModel.status.state === 'ready' || panelModel.status.state === 'loading'"
                                v-bind="panelModel"
                                :name="panelModel.name || selectedName"
                                :period-label="model.periodLabel"
                            />
                            <aside v-else class="panel-state" :aria-label="`${selectedName} details`">
                                <ReportState :status="panelModel.status" context="exchange" @retry="panel.reload" />
                            </aside>
                        </template>
                    </main>
                </template>
            </ReportState>
        </div>
    </div>
</template>

<script setup>
// Exchange Totals (canvas Main; redesign AC-2, AC-4–AC-15, AC-27, AC-29, AC-30): filters, hero with the
// calculation, the 12-month mirrored chart, the company table and the side panel of the selected company. Data
// only from useExchangeTotals (+ useCompanyPanel for the selected row). A row click selects it, opens the panel
// and toggles its endpoint rows; a second click collapses them and keeps the panel.
import { computed, ref, watch } from 'vue';
import { useActor } from '../../access/actor.js';
import CalculationLine from '../../components/CalculationLine/CalculationLine.vue';
import CompanyPanel from '../../components/CompanyPanel/CompanyPanel.vue';
import CompanyTable from '../../components/CompanyTable/CompanyTable.vue';
import FilterBar from '../../components/FilterBar/FilterBar.vue';
import HeroFigure from '../../components/HeroFigure/HeroFigure.vue';
import MirroredBarChart from '../../components/MirroredBarChart/MirroredBarChart.vue';
import ReportState from '../../components/ReportState/ReportState.vue';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.vue';
import ShareDonut from '../../components/ShareDonut/ShareDonut.vue';
import { useExport } from '../../stores/exports.js';
import { useCompanyPanel } from '../../stores/useCompanyPanel.js';
import { useExchangeTotals } from '../../stores/useExchangeTotals.js';
import { cabinetHrefOf, withoutYear } from '../screenHeader.js';
import { SHARE_MEASURES, shareSlices } from '../shareSlices.js';
import { HERO_TIP, MODES, ROWS_SHOWN, SHARE_COPY, SHARE_HIDDEN_NOTE, SHARE_SIDES } from './exchangeCopy.js';
import { CHANGES_PATH, changesStateToQuery, copyCurrentLink, withQuery } from './urlState.js';

const props = defineProps({
    /** Company selected and expanded when the screen opens (URL state later). */
    selected: { type: Number, default: null },
    /** First filters (URL state later): period, managerId, showLossMaking; other keys are By period's. */
    query: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['mode', 'change', 'select', 'navigate']);

const TOTALS_FILTERS = ['reportType', 'period', 'managerId', 'showLossMaking'];
const { model, filters, reload, expand } = useExchangeTotals(
    Object.fromEntries(Object.entries(props.query).filter(([key]) => TOTALS_FILTERS.includes(key))),
);
const selectedId = ref(props.selected);
const expandedId = ref(null);
const showAll = ref(false);
// The panel shares the table's filters, so it shows the company for the period the table shows.
const panel = useCompanyPanel(selectedId, filters);
const cabinetHref = cabinetHrefOf(useActor());
const exporter = useExport();
// The share card reads the rows of the table (same response, same filters): no request of its own (share spec AC-10).
const shareSide = ref('bought');
const share = computed(() => shareSlices(model.value.rows, shareSide.value));
const shareCopy = computed(() => SHARE_COPY[shareSide.value]);

const ready = computed(() => model.value.status.state === 'ready');
const stale = computed(() => Boolean(model.value.status.stale));
const forbidden = computed(() => model.value.status.state === 'forbidden');
const earliestPeriod = computed(() => filters.options.periods[filters.options.periods.length - 1].value);

const shownRows = computed(() => {
    const rows = model.value.rows;
    if (showAll.value || rows.length <= ROWS_SHOWN) return rows;
    // The selected company stays in view even when it is below the top rows.
    const top = rows.slice(0, ROWS_SHOWN);
    const picked = rows.find((r) => r.id === selectedId.value);
    return picked && !top.includes(picked) ? [...top, picked] : top;
});
/** Heading of the table per report type (by company, by buyer, by seller, by region). */
const TABLE_COPY = {
    'by-company': { title: 'Companies by net profit', nameHeader: 'Company', lead: 'One row per company, its buyer and seller accounts together. Click a row to open its endpoints and see it over time.' },
    'by-buyer': { title: 'Buyers by net profit', nameHeader: 'Buyer', lead: 'Buyer accounts only: what each company bought from us and the net profit on its purchases. Total = all buyer spend. Click a row to open it.' },
    'by-seller': { title: 'Sellers by net profit', nameHeader: 'Seller', lead: 'Seller accounts only: what we paid each company for its traffic and the net profit on its sales. Total = all seller payout. Click a row to open it.' },
    'by-region': { title: 'Regions by net profit', nameHeader: 'Region', lead: 'One row per region of the endpoints that traded, sold and bought together, as in Financial overview by region.' },
};
const tableCopy = computed(() => TABLE_COPY[filters.reportType] || TABLE_COPY['by-company']);
const sparkMonths = computed(() => model.value.months.map((m) => m.label));
const selectedName = computed(() => (model.value.rows.find((r) => r.id === selectedId.value) || {}).name || 'Company');
const panelModel = computed(() => (selectedId.value === null ? null : panel.model.value));

async function toggleEndpoints(id) {
    if (expandedId.value === id) {
        expandedId.value = null;
        return;
    }
    expandedId.value = id;
    const row = model.value.rows.find((r) => r.id === id);
    if (row && row.endpoints) return;
    try {
        // false: the rows were reloaded (filters changed) before the endpoints came back, so they were dropped.
        if (!(await expand(id)) && expandedId.value === id) expandedId.value = null;
    } catch {
        // No endpoint rows for this company: collapse instead of "Loading endpoints…" for ever.
        if (expandedId.value === id) expandedId.value = null;
    }
}

function pick(id) {
    // A region row has no company panel or endpoints.
    if (String(id).startsWith('region:')) return;
    selectedId.value = id;
    emit('select', id);
    toggleEndpoints(id);
}

function setFilters(change) {
    Object.assign(filters, change);
    selectedId.value = null;
    expandedId.value = null;
    emit('change', change);
    emit('select', null);
}

/** To What changed with the Totals period (the screen's link; the shell routes it). */
function goChanges(event) {
    event.preventDefault();
    emit('navigate', withQuery(CHANGES_PATH, changesStateToQuery({ period: filters.period === filters.options.periods[0].value ? undefined : filters.period, managerId: filters.managerId })));
}

/** "Go to {cabinet}" of the forbidden state: the shell routes it. */
function goCabinet(event) {
    if (event) event.preventDefault();
    emit('navigate', cabinetHref);
}

function clearFilters() {
    setFilters({ managerId: null, showLossMaking: false, period: filters.options.periods[0].value });
}

// The first selection opens expanded, as a deep link would: once the rows are there (expand writes into them).
if (props.selected !== null) {
    let opened = false;
    watch(() => model.value.status.state, (state) => {
        if (opened || state !== 'ready') return;
        opened = true;
        toggleEndpoints(props.selected);
    }, { immediate: true });
}
</script>

<style scoped>
.page {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: 0 var(--layout-gutter) 56px;
}

.page--state {
    padding-top: var(--space-4);
}

.hero__card {
    background: var(--color-surface);
    border-radius: var(--radius-card);
    padding: clamp(22px, 3.4vw, 44px);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-13) var(--space-14);
}

.hero__figures {
    flex: 1 1 380px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-11);
}

.hero__chart {
    flex: 1.4 1 540px;
    min-width: 0;
}

.share {
    padding-top: var(--space-9);
}

.share__card {
    background: var(--color-surface);
    border-radius: var(--radius-card);
    padding: clamp(22px, 3.4vw, 40px);
    display: flex;
    flex-direction: column;
    gap: var(--space-9);
}

.share__head {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-6) var(--space-9);
    align-items: flex-end;
    justify-content: space-between;
}

.share__title {
    margin: 0;
    font-size: var(--size-5xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.share__lead {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
    max-width: 76ch;
}

.export-error {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: 0 var(--layout-gutter);
    color: var(--color-loss);
}

.body {
    padding-top: 40px;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-9);
    align-items: flex-start;
}

.companies {
    flex: 999 1 810px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
}

.companies__head {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-6) var(--space-9);
    align-items: flex-end;
    justify-content: space-between;
}

.companies__title {
    margin: 0;
    font-size: var(--size-5xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.companies__lead {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
}

.panel-state {
    flex: 1 1 320px;
    max-width: 390px;
    min-width: 0;
}

.link {
    border: 0;
    padding: 0;
    background: none;
    font: inherit;
    font-weight: var(--weight-semibold);
    color: var(--color-bought);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 3px;
}

.link:hover {
    color: var(--color-link-hover);
}

.link:focus-visible {
    outline: var(--focus-width) solid var(--focus-color);
    outline-offset: var(--focus-offset);
}

</style>
