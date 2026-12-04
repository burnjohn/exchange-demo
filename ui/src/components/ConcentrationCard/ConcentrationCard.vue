<template>
    <ChartCard :title="title" :lead="lead" :level="level" :table="table" :table-label="title">
        <div class="two">
            <div class="chart">
                <TrendChart
                    title="Margin"
                    :tip="marginTip"
                    :rows="marginRows"
                    :aria="marginAria"
                    :shaded="shaded"
                    :tones="MARGIN_TONES"
                    percent
                    fit
                />
                <p class="chart__sentence" data-test="margin-sentence">{{ marginSentence }}</p>
            </div>
            <div class="chart">
                <TrendChart
                    title="Share of the 5 largest companies"
                    :rows="shareRows"
                    :aria="shareAria"
                    :shaded="shaded"
                    :tones="SHARE_TONES"
                    :bounds="[0, 100]"
                    percent
                />
                <p class="chart__sentence" data-test="share-sentence">{{ shareSentence }}</p>
            </div>
        </div>
    </ChartCard>
</template>

<script setup>
// Margin and concentration of the exchange (traffic spec 2026-12-03-traffic-charts-v2 AC-20, AC-22, AC-25): two line
// charts over the 12 months that end with the selected period, the selected months shaded. Margin is ink; the share of
// the 5 largest buyers is ultramarine and of the 5 largest sellers saffron. Exchange only: a screen never renders this
// card for a buyer or seller. The rows and the words come from reports/traffic.js concentrationView.
import ChartCard from '../ChartCard/ChartCard.vue';
import TrendChart from '../TrendChart/TrendChart.vue';

const MARGIN_TONES = ['var(--color-ink)'];
const SHARE_TONES = ['var(--color-bought)', 'var(--color-sold)'];

defineProps({
    title: { type: String, required: true },
    /** "Whole exchange, whatever company is picked above. Exchange only: never shown in a cabinet." */
    lead: { type: String, default: '' },
    /** TrendChart rows: [['date', 'Margin'], ['Dec 2025', 28.9], …] */
    marginRows: { type: Array, required: true },
    shareRows: { type: Array, required: true },
    /** The periods (first column of the rows) of the selected months. */
    shaded: { type: Array, default: () => [] },
    marginAria: { type: String, required: true },
    shareAria: { type: String, required: true },
    marginSentence: { type: String, default: '' },
    shareSentence: { type: String, default: '' },
    /** In words what margin is. */
    marginTip: { type: String, default: 'Margin is the share of what buyers paid the exchange that the exchange keeps: what buyers paid minus what the exchange paid sellers, as a percent of what buyers paid.' },
    table: { type: Object, default: null },
    level: { type: Number, default: 2 },
});
</script>

<style scoped>
.two {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 480px), 1fr));
    gap: var(--space-11) var(--space-13);
}

.chart {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    min-width: 0;
}

.chart__sentence {
    margin: 0;
    font-size: var(--size-base);
    color: var(--color-ink-soft);
}
</style>
