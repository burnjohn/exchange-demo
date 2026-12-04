<template>
    <CabinetPage
        :model="model"
        :filters="filters"
        :reload="reload"
        :export-file="exportFile"
        :export-failed="exportFailed"
        :context="side"
        :hero-label="`${copy.section}, ${model.periodLabel}`"
        @show-table="$refs.table.focus()"
        @navigate="emit('navigate', $event)"
    >
        <template #figures>
            <HeroFigure
                :label="`${copy.hero}, ${model.periodLabel}`"
                :value="model.hero.value"
                format="full"
                size="cabinet"
                :side="side"
                :delta="model.hero.delta"
                :caption="copy.caption(model.periodLabel)"
                :tip="copy.tip(model.periodLabel)"
            />
            <div class="tiles">
                <KpiTile :label="copy.impressions" :value="model.supporting.impressions" format="count" :delta="tileDelta(model.supporting.impressionsDelta)" />
                <KpiTile
                    :label="copy.cpm"
                    :value="model.supporting.cpm"
                    format="money-cents"
                    :delta="tileDelta(model.supporting.cpmDelta)"
                    :tip="copy.cpmTip"
                />
            </div>
        </template>
        <template #chart>
            <SideBarChart
                :months="model.months"
                :value-key="copy.valueKey"
                :partial-month="model.partialMonth"
                :title="`${copy.chart}, ${yearLabel(model.months)}`"
            />
        </template>
        <template #table>
            <MonthTable ref="table" :columns="columns" :rows="model.table" :total="model.tableTotal" :aria-label="copy.table" :side="side" />
        </template>
        <template v-if="traffic" #traffic>
            <YourTraffic
                :model="traffic.model.value"
                :state="traffic.state"
                :measure-options="traffic.measureOptions.value"
                @measure="traffic.state.measure = $event"
                @retry="traffic.reload"
            />
        </template>
    </CabinetPage>
</template>

<script setup>
// My purchases / My sales body (redesign AC-20–AC-24): You bought or You sold with its change (or "New: you
// started …"), impressions and average CPM, the 12-month chart from $0 with "Show as table", the month table.
// The buyer and seller screens own the store and pass its pieces here.
import { computed } from 'vue';
import HeroFigure from '../../components/HeroFigure/HeroFigure.vue';
import KpiTile from '../../components/KpiTile/KpiTile.vue';
import SideBarChart from '../../components/SideBarChart/SideBarChart.vue';
import CabinetPage from './CabinetPage.vue';
import MonthTable from './MonthTable.vue';
import YourTraffic from './YourTraffic.vue';
import { SIDE_COPY, yearLabel } from './cabinetCopy.js';

const props = defineProps({
    side: { type: String, required: true, validator: (v) => v === 'buyer' || v === 'seller' },
    model: { type: Object, required: true },
    filters: { type: Object, required: true },
    reload: { type: Function, required: true },
    exportFile: { type: Function, default: null },
    exportFailed: { type: Boolean, default: false },
    /** useCabinetTraffic: the "Your traffic" section under the month table; none, no section. */
    traffic: { type: Object, default: null },
});
const emit = defineEmits(['navigate']);

const copy = computed(() => SIDE_COPY[props.side]);
const columns = computed(() => [
    { key: 'label', label: 'Month' },
    { key: 'value', label: copy.value.column, format: 'money' },
    { key: 'impressions', label: 'Impressions', format: 'count' },
    { key: 'cpm', label: 'Average CPM', format: 'cents' },
    { key: 'change', label: 'Change vs previous month', format: 'delta' },
]);
/** A new company: the hero already says "New: you started …"; the tiles show no pill (canvas Seller). */
const tileDelta = (delta) => (delta && delta.kind === 'new' ? null : delta);
</script>

<style scoped>
.tiles {
    display: grid;
    /* two tiles side by side; stacked when a value would not fit (phone) */
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
    gap: var(--space-9);
    border-top: 1px solid var(--color-line);
    padding-top: 18px;
}
</style>
