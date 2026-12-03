<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router/composables';
import VuePerfectScrollbar from 'vue-perfect-scrollbar';
import { useAccessStore } from '@/access/store';
import { useReferenceStore } from '@/stores/reference';
import { useReportStore } from '@/stores/report';
import { arpcType } from '@/reports/arpc';
import FilterPanel from './FilterPanel.vue';
import ReportTable from './ReportTable.vue';
import ReportStates from './ReportStates.vue';
import TrendChart from './TrendChart.vue';
import ShareChart from './ShareChart.vue';
import ExportButton from './ExportButton.vue';
import GeneralArpc from './GeneralArpc.vue';
import RouteTabs from './RouteTabs.vue';
import TableFieldsSettings from './TableFieldsSettings.vue';
import Tooltip from './Tooltip.vue';
import Icon from './icon.vue';

/** A report page. Everything specific to a report is in `config`; this component only wires the shared parts. */
const props = defineProps({ config: { type: Object, required: true } });

const route = useRoute();
const router = useRouter();
const access = useAccessStore();
const reference = useReferenceStore();
const report = useReportStore();

const ctx = computed(() => access.context);
const toggles = ref([]);
const general = ref(null);
const showCharts = ref(false);
const sort = ref({ ...props.config.sort });

const ready = computed(() => report.name === props.config.name && Object.keys(report.params).length > 0);
const view = computed(() => (ready.value && report.status === 'ok' ? props.config.present(report.params, ctx.value, toggles.value, report.rows, { general: general.value, managers: reference.managers(arpcType(report.params.type).kind, 'both') }) : null));
const generalType = computed(() => (props.config.name === 'arpc' ? report.params.type : 'account_manager'));
const showGeneral = computed(() => props.config.generalArpc && access.can('arpc'));
const wrapClass = computed(() => `report-${props.config.name}`);

function neededLists() {
    return props.config.controls
        .filter((control) => !control.show || control.show(report.params, ctx.value))
        .flatMap((control) => (control.type === 'manager' ? ['managers'] : control.needs ? control.needs(report.params) : []));
}
watch(() => [report.params, ctx.value], () => reference.load(neededLists()), { deep: true });

async function generate() {
    sort.value = { ...props.config.sort };
    // The URL first: the address shows what the table is about to show.
    router.replace({ query: report.query(props.config) }).catch(() => {});
    await report.run(props.config, ctx.value, toggles.value);
    if (props.config.autoCharts) showCharts.value = true;
}

function open() {
    toggles.value = props.config.toggles(ctx.value);
    sort.value = { ...props.config.sort };
    const autorun = report.open(props.config, route.query);
    reference.load(neededLists());
    if (autorun) generate();
}

onMounted(open);
document.title = `${props.config.title} | AdExchange`;
</script>

<template>
    <div class="page-container" :class="wrapClass">
        <div class="page-content-wrapper">
            <div class="page-head">
                <div class="container-fluid">
                    <div class="page-title"><h1>{{ config.title }}</h1></div>
                </div>
            </div>
            <div class="page-content content-show-scrollbar">
                <div class="container-fluid">
                    <div class="page-content-inner">
                        <div class="row">
                            <div class="col-md-12 col-sm-12">
                                <div class="finance-report-wrap">
                                    <div class="tabbable-line m-b-20px"><RouteTabs /></div>
                                    <GeneralArpc v-if="showGeneral" :type="generalType" @loaded="general = $event" />

                                    <div v-if="ready" :class="config.filteredTitle ? 'box-shadow p-20 bg-white' : 'tab-content'">
                                        <h3 v-if="config.filteredTitle" class="inline-block m-b-20px">{{ config.filteredTitle }}</h3>
                                        <div :class="config.filteredTitle ? '' : 'tab-pane active'">
                                            <FilterPanel
                                                :config="config"
                                                :params="report.params"
                                                :ctx="ctx"
                                                :reference="reference"
                                                :busy="report.status === 'loading'"
                                                @set="(key, value) => report.set(config, key, value)"
                                                @generate="generate"
                                            />

                                            <template v-if="view">
                                                <div class="graph-wrap">
                                                    <div class="top-actions">
                                                        <ExportButton
                                                            v-if="!config.noExport && access.can('export')"
                                                            class="m-l-15px"
                                                            :report="config.name"
                                                            :build-request="() => config.buildRequest(report.params, ctx, toggles)"
                                                        />
                                                        <div v-if="config.legend" v-b-tooltip class="inline-block v-alig-m legend-swatch" :title="config.legend" />
                                                        <div v-if="view.charts" class="item m-r-15px m-t-5px" :class="{ active: showCharts }" role="button" aria-label="Show charts" @click="showCharts = !showCharts">
                                                            <Icon name="diagram" style="display: block;" :color="showCharts ? '#457ab2' : '#C2CAD8'" size="27" />
                                                        </div>
                                                        <TableFieldsSettings v-if="!config.noToggles" :table-fields="toggles" :count-fields-in-column="config.togglesColumns ?? 5" />
                                                    </div>
                                                    <div v-if="view.charts && showCharts" class="wrapper">
                                                        <div class="item left"><TrendChart :title="view.charts.title" :rows="view.charts.trend" :options="view.charts.trendOptions" /></div>
                                                        <div class="item right"><ShareChart :title="view.charts.title" :rows="view.charts.share" :options="view.charts.shareOptions" /></div>
                                                    </div>
                                                </div>
                                                <div v-if="view.tableTitle" class="download-btn-wrap">
                                                    <div class="h4">{{ view.tableTitle }} <Tooltip v-if="config.tooltip" :content="config.tooltip" /></div>
                                                </div>
                                                <ReportTable
                                                    :fields="view.fields"
                                                    :items="view.items"
                                                    :totals="view.totals"
                                                    :top-headers="view.topHeaders"
                                                    :no-footer="view.noFooter"
                                                    :row-class="view.rowClass"
                                                    :cell-class="view.cellClass"
                                                    :sorting="view.sorting"
                                                    :empty-value="view.emptyValue"
                                                    :sort-by="sort.by"
                                                    :sort-desc="sort.desc"
                                                />
                                            </template>
                                            <ReportStates :status="report.status" :error="report.error" :empty="view !== null && view.items.length === 0" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.legend-swatch { margin-left: 15px; margin-top: 6px; width: 24px; height: 24px; border: 1px solid #C2CAD8; background: #dbf7f9; border-radius: 4px !important; }
.report-state { padding: 20px; }
</style>
