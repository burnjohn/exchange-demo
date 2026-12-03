<template>
    <CabinetPage
        :model="model"
        :filters="filters"
        :reload="reload"
        :export-file="() => exporter.download('both', {})"
        :export-failed="exporter.failed.value"
        context="both"
        @navigate="emit('navigate', $event)"
        :hero-label="`Your sales and purchases, ${model.periodLabel}`"
    >
        <template #figures>
            <HeroFigure
                :label="`Sold − bought, ${model.periodLabel}`"
                :value="model.hero.value"
                format="full"
                signed
                size="both"
                :sentence="model.hero.sentence"
                :previous="model.hero.previous"
                :previous-label="model.hero.previousLabel"
                :tip="`You sold minus you bought, for ${model.periodLabel}.`"
            />
            <div class="tiles">
                <KpiTile label="You sold" :value="model.sold.value" format="money-full" swatch="sold" :delta="model.sold.delta" :suffix="suffix" />
                <KpiTile label="You bought" :value="model.bought.value" format="money-full" swatch="bought" :delta="model.bought.delta" :suffix="suffix" />
            </div>
        </template>
        <template #chart>
            <MirroredBarChart
                :months="model.months"
                :partial-month="model.partialMonth"
                :title="`Sold and bought by month, ${yearLabel(model.months)}`"
                legend-up="Bought, above"
                legend-down="Sold, below"
                :fields="FIELDS"
                format="full"
                :plot-height="190"
            />
        </template>
        <template #table>
            <MonthTable :columns="COLUMNS" :rows="model.table" :total="total" aria-label="Your sales and purchases by month" :note="BOTH_NOTE" />
        </template>
    </CabinetPage>
</template>

<script setup>
// Both-sided cabinet (My numbers, canvas Both; redesign AC-25, AC-26): Sold − bought as the hero with a
// sentence, You sold and You bought with their change, the mirrored 12-month chart and the month table; the
// header nav links to My sales and My purchases (model.header.nav, the same routes as model.links). Data only from useBothCabinet; persona and company from the actor.
import { computed } from 'vue';
import HeroFigure from '../../components/HeroFigure/HeroFigure.vue';
import KpiTile from '../../components/KpiTile/KpiTile.vue';
import MirroredBarChart from '../../components/MirroredBarChart/MirroredBarChart.vue';
import { useExport } from '../../stores/exports.js';
import { useBothCabinet } from '../../stores/useBothCabinet.js';
import { withoutYear } from '../screenHeader.js';
import CabinetPage from './CabinetPage.vue';
import MonthTable from './MonthTable.vue';
import { BOTH_NOTE, yearLabel } from './cabinetCopy.js';

const FIELDS = Object.freeze([
    { key: 'sold', label: 'sold' },
    { key: 'bought', label: 'bought' },
]);
const COLUMNS = Object.freeze([
    { key: 'label', label: 'Month' },
    { key: 'sold', label: 'You sold', format: 'money' },
    { key: 'bought', label: 'You bought', format: 'money' },
    { key: 'net', label: 'Sold − bought', format: 'signed' },
]);

const { model, filters, reload } = useBothCabinet();
const exporter = useExport();
const emit = defineEmits(['navigate']);

const suffix = computed(() => `vs ${withoutYear(model.value.hero && model.value.hero.previousLabel)}`);
/** Total row: the hero's own figures, as the store returned them. */
const total = computed(() =>
    model.value.hero ? { sold: model.value.sold.value, bought: model.value.bought.value, net: model.value.hero.value } : null,
);
</script>

<style scoped>
.tiles {
    display: grid;
    /* two tiles side by side; stacked when a value would not fit (phone) */
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
    gap: var(--space-9);
    border-top: 1px solid var(--color-line);
    padding-top: var(--space-9);
}
</style>
