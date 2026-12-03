<template>
    <div class="screen" @click="showTable">
        <AppHeader v-bind="model.header" routed @navigate="emit('navigate', $event)" />
        <FilterBar :filters="filters" variant="cabinet" @change="Object.assign(filters, $event)" @export="exportFile && exportFile()" />
        <p v-if="exportFailed" class="export-error" role="alert">The export failed. Try again.</p>
        <div class="page">
            <ReportState :status="model.status" :context="context" @retry="reload" @earliest-period="earliest">
                <!-- Vue 2 builds default-slot children eagerly: only when there is data. -->
                <template v-if="model.hero">
                    <section class="hero" :aria-label="heroLabel">
                        <div class="hero__card">
                            <div class="hero__figures"><slot name="figures" /></div>
                            <div class="hero__chart"><slot name="chart" /></div>
                        </div>
                    </section>
                    <main class="body">
                        <slot name="table" />
                        <slot name="traffic" />
                    </main>
                </template>
            </ReportState>
        </div>
    </div>
</template>

<script setup>
// Frame shared by the three cabinets (canvas Buyer, Seller, Both): header with persona and company (redesign
// AC-26), period filters, the state of the store, a hero card (figures + chart) and the month table. The
// cabinet screens own the store and fill the slots; this frame only lays them out.
import AppHeader from '../../components/AppHeader/AppHeader.vue';
import FilterBar from '../../components/FilterBar/FilterBar.vue';
import ReportState from '../../components/ReportState/ReportState.vue';

const props = defineProps({
    /** The cabinet view model (SideCabinet or BothCabinet). */
    model: { type: Object, required: true },
    /** The store's reactive filters (period, groupBy, options). */
    filters: { type: Object, required: true },
    reload: { type: Function, required: true },
    /** Export button: saves the month table as a file (the screen's store owns it). */
    exportFile: { type: Function, default: null },
    exportFailed: { type: Boolean, default: false },
    context: { type: String, required: true, validator: (v) => ['buyer', 'seller', 'both'].includes(v) },
    /** Accessible name of the hero section: "What you bought, Sep–Nov 2026". */
    heroLabel: { type: String, required: true },
});
const emit = defineEmits(['show-table', 'navigate']);

function earliest() {
    const periods = props.filters.options.periods;
    Object.assign(props.filters, { period: periods[periods.length - 1].value });
}

/** The chart's "Show as table" link: the screen moves to the month table and focuses it. */
function showTable(event) {
    const link = event.target.closest && event.target.closest('[data-test="show-table"]');
    if (!link) return;
    event.preventDefault();
    emit('show-table');
}
</script>

<style scoped>
.export-error {
    max-width: var(--layout-max-cabinet);
    margin: 0 auto;
    padding: 0 var(--layout-gutter);
    color: var(--color-loss);
}

.screen {
    min-height: 100vh;
    background: var(--color-ground);
    color: var(--color-ink);
    font-family: var(--font-family);
}

.page {
    max-width: var(--layout-max-cabinet);
    margin: 0 auto;
    padding: 0 var(--layout-gutter) 56px;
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
    gap: 26px;
}

.hero__chart {
    flex: 1.3 1 520px;
    min-width: 0;
}

.body {
    padding-top: 40px;
}
</style>
