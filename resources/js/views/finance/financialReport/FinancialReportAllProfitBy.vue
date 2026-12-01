<template>
    <div class="page-container">
        <div class="page-content-wrapper">
            <page-head-title title="Financial Report"/>
            <div class="page-content">
                <div class="container-fluid">
                    <!-- BEGIN PAGE CONTENT INNER -->
                    <div class="page-content-inner">
                        <div class="row">
                            <div class="col-md-12 col-sm-12">
                                <div class="finance-report-wrap">
                                    <div class="tabbable-line m-b-20px">
                                        <route-tabs page="financial_report"/>
                                    </div>
                                    <div class="tab-content">
                                        <div class="tab-pane active" id="profit-by">
                                            <div class="top-filter">
                                                <select-side
                                                    v-model="selectedSide"
                                                    title="Side"
                                                    placeholder="All"
                                                    class="w-100"
                                                />
                                                <div class="form-group calendar-wrap">
                                                    <div class="group-title m-t-5px m-b-5px">
                                                        Date
                                                    </div>
                                                    <DateSelect
                                                        :dateStart="fromDate" @update:dateStart="fromDate = $event"
                                                        :dateEnd="toDate" @update:dateEnd="toDate = $event"
                                                        opens="left"
                                                    />
                                                </div>
                                                <div class="form-group w-190">
                                                    <div class="group-title m-t-5px m-b-5px">
                                                        Report type
                                                        <tooltip
                                                            v-if="selectedReportType.code === 'integration_type'"
                                                            color="#EB5757"
                                                            mask-color="#EB5757"
                                                            content="Profit is calculated DSP Spend - SSP Spend. SSP Reports are for internal purposes"
                                                        />
                                                    </div>
                                                    <v-multiselect
                                                        v-model="selectedReportType"
                                                        :options="reportTypes.filter(i => i.side === this.selectedSide)"
                                                        placeholder="All"
                                                        :multiple="false"
                                                        item-label="label"
                                                        item-value="code"
                                                        class="w-100"
                                                        :allow-empty="false"
                                                    />
                                                </div>
                                                <div class="form-group">
                                                    <div class="group-title m-t-5px m-b-5px">
                                                        Group by
                                                    </div>
                                                    <v-multiselect
                                                        v-model="selectedGroupBy"
                                                        :options="optionsGroupBy"
                                                        placeholder="All"
                                                        :multiple="false"
                                                        item-label="label"
                                                        item-value="code"
                                                        class="w-100"
                                                        :allow-empty="false"
                                                    />
                                                </div>



                                                <select-manager
                                                    v-if="selectedReportType.column == 'dspWorkingAccountManager'"
                                                    v-model="selectedAccountManager"
                                                    title="Account Manager"
                                                    class="w-100"
                                                    type="account"
                                                    placeholder="All"
                                                    :multiple="false"
                                                    :has-ssp="false"
                                                    :has-dsp="true"
                                                />

                                                <select-manager
                                                    v-if="selectedReportType.column == 'sspWorkingAccountManager'"
                                                    v-model="selectedAccountManager"
                                                    title="Account Manager"
                                                    class="w-100"
                                                    type="account"
                                                    placeholder="All"
                                                    :multiple="false"
                                                    :has-ssp="true"
                                                    :has-dsp="false"
                                                />


                                                <select-manager
                                                    v-if="selectedReportType.column == 'dspWorkingSalesManager'"
                                                    v-model="selectedSalesManager"
                                                    title="Bizdev"
                                                    class="w-100"
                                                    type="sales"
                                                    placeholder="All"
                                                    :multiple="false"
                                                    :has-ssp="false"
                                                    :has-dsp="true"
                                                />

                                                <select-manager
                                                    v-if="selectedReportType.column == 'sspWorkingSalesManager'"
                                                    v-model="selectedSalesManager"
                                                    title="Bizdev"
                                                    class="w-100"
                                                    type="sales"
                                                    placeholder="All"
                                                    :multiple="false"
                                                    :has-ssp="true"
                                                    :has-dsp="false"
                                                />

                                                <select-ssp-integration
                                                    v-if="selectedSide === 'SSP'"
                                                    v-model="selectedIntegrationType"
                                                    title="Integration Type"
                                                    class="w-100"
                                                    placeholder="(Select Integration Type)"
                                                />

                                                <select-dsp-integrations
                                                    v-if="selectedSide === 'DSP'"
                                                    v-model="selectedIntegrationType"
                                                    title="Integration Type"
                                                    class="w-100"
                                                    placeholder="(Select Integration Type)"
                                                />

                                                <div class="form-group m-t-30px">
                                                    <button @click="getReport" class="btn btn-primary btn-block">Generate</button>
                                                </div>
                                            </div>



                                            <div class="graph-wrap" v-if="items.length">
                                                <div class="top-actions">
                                                    <div class="item m-r-15px m-t-5px" :class="{active: isShownDiagrams}" @click="isShownDiagrams = !isShownDiagrams">
                                                        <icon name="diagram" style="display: block;" :color="isShownDiagrams ? '#457ab2' : '#C2CAD8'" size="27"/>
                                                    </div>

                                                    <table-fields-settings
                                                        :table-fields="fieldsChecked"
                                                        :countFieldsInColumn="3"
                                                    />
                                                </div>
                                                <div class="wrapper" v-if="isShownDiagrams">
                                                    <div class="item left">
                                                        <chart-panel
                                                            :title="'Profit for ' + selectedSide + ' ' + selectedReportType.label"
                                                            :show-download-button="true"
                                                            :chart-data="lineChartData"
                                                            :chart-option="lineChartOptions"
                                                            ref-chart="lineChart"
                                                            type-chart="LineChart"
                                                        />
                                                    </div>
                                                    <div class="item right">
                                                        <chart-panel
                                                            :title="'Profit for ' + selectedSide + ' ' + selectedReportType.label"
                                                            :show-download-button="true"
                                                            :chart-data="pieChartData"
                                                            :chart-option="pieChartOptions"
                                                            ref-chart="pieChart"
                                                            type-chart="PieChart"
                                                        />
                                                    </div>
                                                </div>
                                            </div>





                                            <div class="download-btn-wrap" v-if="items.length">
                                                <div class="form-group">
                                                    <div class="group-title" style="display:flex; justify-content:space-between;">
                                                        <div class="h4">
                                                            Profit for {{ selectedSide }} {{ selectedReportType.label }}
                                                            <tooltip content="When an Account Manager or BizDev is deleted, their companies' profit is reassigned to 'N/A' for all reporting periods."/>
                                                        </div>

                                                        <button-download
                                                            class="f-r"
                                                            :params="getParams(true).toArray()"
                                                            route="finance.financial-report-by-profit.download"
                                                            file-name="Financial Profit by"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="table-wrap portlet-body text-center" v-if="items.length==0">
                                                No data to display
                                            </div>
                                            <div class="table-wrap portlet-body" v-if="items.length">
                                                <div class="table-scrollable">
                                                    <VuePerfectScrollbar>
                                                        <b-table
                                                            hover
                                                            :fields="tableFields"
                                                            :items="tableItems"
                                                            empty-text="No data to display"
                                                            :show-empty="true"
                                                            class="finance-report-table"
                                                            :sort-by="sortBy" @update:sortBy="sortBy = $event"
                                                            :sort-desc="sortDesc" @update:sortDesc="sortDesc = $event"
                                                            foot-clone
                                                            no-footer-sorting
                                                        >
                                                            <template #thead-top>
                                                                <b-tr>
                                                                    <b-th :colspan="tableDimensionColumns.length" class="empty-top">&nbsp;</b-th>
                                                                    <b-th v-for="(date, idx) in tableDates" :key="idx" :colspan="tdColSpanForDate(idx)" class="date">
                                                                        {{ formatDate(date) }}
                                                                    </b-th>
                                                                </b-tr>

                                                            </template>

                                                            <template #cell()="data">
                                                                <span :class="{
                                                                    'table-text-red': data.value < 0 && data.field.key.includes('percent'),
                                                                    'table-text-green': data.value > 0 && data.field.key.includes('percent')
                                                                }">
                                                                    {{ Number.isFinite(data.value) ? formatNumber(Number(data.value.toFixed(2))) : data.value }}
                                                                </span>
                                                            </template>

                                                            <template v-slot:foot()="row">
                                                                {{ Number.isFinite(tableTotals[row.column]) ? formatNumber(Number(tableTotals[row.column].toFixed(2))) : tableTotals[row.column]}}
                                                            </template>

                                                        </b-table>
                                                    </VuePerfectScrollbar>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div ref="printDiv" class="printDiv"></div>
                    <!-- END PAGE CONTENT INNER -->
                </div>
            </div>
        </div>
    </div>
</template>

<script>

import formatNumber from "@/js/mixins/formatNumber";
import moment from 'moment';
import DateSelect from '@/js/components/DatePicker/DateSelect.vue';
import bTableStickyHeader from "@/js/mixins/bTableStickyHeader";
import PageHeadTitle from "@/js/components/PageHeadTitle.vue";
import VuePerfectScrollbar from "vue-perfect-scrollbar";
import ButtonDownload from "@/js/components/Buttons/ButtonDownload.vue";
import SelectSide from "@/js/components/Selects/SelectSide.vue";
import SelectManager from "@/js/components/Selects/SelectManager.vue";
import SelectDspIntegrations from "@/js/components/Selects/SelectDspIntegrations.vue";
import SelectSspIntegration from "@/js/components/Selects/SelectSspIntegration.vue";
import StatisticService from "@/js/lib/services/StatisticService";
import StatisticFiltersDTO from "@/js/lib/dto/StatisticFiltersDTO";
import TableFieldsSettings from "@/js/components/TableFieldsSettings.vue";

const statisticService = new StatisticService();
import ChartPanel from "@/js/components/Graphs/ChartPanel.vue";
import RouteTabs from "@/js/components/RouteTabs.vue";

export default {
    name: 'financialReportProfitBy',
    mixins: [
        formatNumber,
        bTableStickyHeader
    ],
    components: {
        RouteTabs,
        ChartPanel,
        TableFieldsSettings,
        SelectSspIntegration,
        SelectDspIntegrations,
        SelectManager,
        SelectSide,
        ButtonDownload,
        PageHeadTitle,
        DateSelect,
        VuePerfectScrollbar
    },
    data() {
        return {
            fromDate: moment().startOf('month').format('YYYY-MM-DD'),
            toDate: moment().endOf('month').format('YYYY-MM-DD'),
            selectedSide: 'SSP',
            reportTypes: [
                {column: 'sspWorkingAccountManager',   side: 'SSP', label: 'by Account Manager'},
                {column: 'sspWorkingSalesManager',     side: 'SSP', label: 'by BizDev'},
                {column: 'sspIntegration',      side: 'SSP', label: 'by Integration Type'},
                {column: 'dspWorkingAccountManager',   side: 'DSP', label: 'by Account Manager'},
                {column: 'dspWorkingSalesManager',     side: 'DSP', label: 'by BizDev'},
                {column: 'dspIntegration',      side: 'DSP', label: 'by Integration Type'},
            ],
            selectedReportType:  {column: 'sspWorkingAccountManager',   side: 'SSP', label: 'by Account Manager'},
            optionsGroupBy: [
                {code: 'day',     label: 'Day',     column: 'date'},
                {code: 'week',    label: 'Week',    column: 'dateWeek'},
                {code: 'month',   label: 'Month',   column: 'dateMonth'},
                {code: 'quarter', label: 'Quarter', column: 'dateQuarter'}
            ],
            selectedGroupBy: {code: 'week', label: 'Week', column: 'dateWeek'},
            selectedAccountManager: null,
            selectedSalesManager: null,
            selectedIntegrationType: null,

            items: [],
            fieldsChecked: [
                {key: 'dspCompanyName',     label: 'DSP',               visible: false},
                {key: 'sspCompanyName',     label: 'SSP',               visible: false},
                {key: 'sspSpend',           label: 'SSP Spend',         visible: true},
                {key: 'dspSpend',           label: 'DSP Spend',         visible: true},
                {key: 'profit',             label: 'Gross Profit',      visible: false},
                {key: 'profit_percent',     label: 'Gross Profit%',     visible: false},
                {key: 'netProfit',          label: 'Net Profit',        visible: true, tooltip: "Revshare’ % is deducted"},
                {key: 'netProfit_percent',  label: 'Net Profit %',      visible: true},
            ],
            fields: [
                {key: 'dspCompanyName',     label: 'DSP',               sortable: true, thClass: 'text-left name-field',     tdClass: 'name-field'},
                {key: 'sspCompanyName',     label: 'SSP',               sortable: true, thClass: 'text-left name-field',     tdClass: 'name-field'},
                {key: 'dspIntegration',     label: 'Integration Type',  sortable: true, thClass: 'text-left priority-field', tdClass: 'priority-field'},
                {key: 'sspIntegration',     label: 'Integration Type',  sortable: true, thClass: 'text-left priority-field', tdClass: 'priority-field'},
                {key: 'dspWorkingSalesManager',    label: 'Bizdev',            sortable: true, thClass: 'text-left bizdev-field',   tdClass: 'bizdev-field'},
                {key: 'sspWorkingSalesManager',    label: 'Bizdev',            sortable: true, thClass: 'text-left bizdev-field',   tdClass: 'bizdev-field'},
                {key: 'dspWorkingAccountManager',  label: 'Account Manager',   sortable: true, thClass: 'text-left account-field',  tdClass: 'account-field'},
                {key: 'sspWorkingAccountManager',  label: 'Account Manager',   sortable: true, thClass: 'text-left account-field',  tdClass: 'account-field'},
                {key: 'sspSpend',           label: 'SSP Spend',         sortable: true, thClass: 'text-left'},
                {key: 'dspSpend',           label: 'DSP Spend',         sortable: true, thClass: 'text-left'},
                {key: 'profit',             label: 'Gross Profit',      sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td'},
                {key: 'profit_percent',     label: '%',                 sortable: true, thClass: 'percent-td',               tdClass: 'percent-td'},
                {key: 'netProfit',          label: 'Net Profit',        sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td'},
                {key: 'netProfit_percent',  label: '%',                 sortable: true, thClass: 'percent-td',               tdClass: 'percent-td'},
            ],
            sortBy: null,
            sortDesc: false,
            isShownDiagrams: false,
            lineChartOptions: {
                height: 400
            },
            pieChartOptions: {
                height: 400,
                sliceVisibilityThreshold: .00001
            }
        }
    },
    created() {
        this.restoreSessionFilters();
    },
    computed: {
        tableDates() {
            if (!this.items.length) {
                return [];
            }
            let separator = '__';

            return Object.keys((this.tableItems[0]))
                .filter(key => key.includes(separator))
                .map(key => key.split(separator)[0])
                .filter((value, index, self) => self.indexOf(value) === index)
                .sort()
            ;

        },
        tableItems() {
            return this.items.filter(i => i[this.tableDefaultColumn] !== 'Total');
        },
        tableFields() {
            if (!this.tableItems.length) {
                return this.fields;
            }

            let keys = Object.keys(this.tableItems[0]);

            let fields = [];
            this.tableDimensionColumns
                .filter(key => keys.includes(key))
                .forEach(key => fields.push(this.fields.find(field => field.key === key)));



            for (let i = 0; i < this.tableDates.length; i++) {
                let date = this.tableDates[i];

                this.tableMetricColumns.forEach(metric => {
                    if (i === 0 && ['profit_percent', 'netProfit_percent'].includes(metric)) {
                        //
                    } else {
                        let field = structuredClone(this.fields.find(i => i.key === metric));
                        field.key = date+'__'+metric;
                        fields.push(field);
                    }

                });
            }

            return fields;
        },
        tableTotalColumns() {
            return this.tableFields
                .filter(field => field.key.includes('Total'))
                .filter(field => this.fieldsChecked.find(f => f.label === field.label)?.visible)
                .map(field => field.key);
        },
        tableMetricColumns() {
            return ['sspSpend', 'dspSpend', 'profit', 'profit_percent', 'netProfit', 'netProfit_percent'].filter(key => this.fieldsChecked.find(f => f.key === key)?.visible);
        },
        tableDimensionColumns() {
            let dimensions = [this.tableDefaultColumn];

            let sspChecked = this.fieldsChecked.find(f => f.label === 'DSP')?.visible;
            let dspChecked = this.fieldsChecked.find(f => f.label === 'SSP')?.visible;

            if (sspChecked) {
               dimensions.push('dspCompanyName');
            }

            if (dspChecked) {
               dimensions.push('sspCompanyName');
            }

            return dimensions;
        },
        tableTotals() {
            return this.items.find(i => i[this.tableDefaultColumn] === 'Total') ?? [];
        },
        tableDefaultColumn() {
            return this.selectedReportType.column;
        },
        lineChartData() {
            let column = this.tableDefaultColumn;


            let data = [];
            let names = this.tableItems
                .sort((a, b) => b.profitTotal - a.profitTotal)
                .map(i => i[column])
                .filter((value, index, self) => self.indexOf(value) === index)
                .slice(0, 20);

            let header = ['date'];
            names.forEach(name => {header.push(name);});
            data.push(header);


            this.tableDates.forEach(date => {
                let row = [date];
                names.forEach(name => {
                    let val = this.tableItems
                        .filter(i => i[column] === name)
                        .map(i => i[date+'__profit'])
                        .reduce((accumulator, currentValue) => {return accumulator + currentValue}, 0);
                    row.push(val);
                });
                data.push(row);
            });

            return data;
        },
        pieChartData() {
            let column = this.tableDefaultColumn;

            let data = [];
            let names = this.tableItems
                .map(i => i[column])
                .filter((value, index, self) => self.indexOf(value) === index)
                .sort();

            names.forEach(name => {
                let val = this.tableItems
                    .filter(i => i[column] === name)
                    .map(i => i.profitTotal)
                    .reduce((accumulator, currentValue) => {return accumulator + currentValue},0);
                data.push([name, val]);
            });
            data.sort((a, b) => b[1] - a[1]);
            data = data.slice(0, 20);

            let otherVal = this.tableItems
                .filter(i => !names.includes(i[column]))
                .map(i => i.profitTotal)
                .reduce((accumulator, currentValue) => {return accumulator + currentValue},0);
            data.push(['other', otherVal]);

            data.unshift(["Name", "Profit"]);
            return data;
        }
    },
    watch: {
        'selectedReportType': function () {
            this.selectedAccountManager = null;
            this.selectedSalesManager = null;
            this.selectedIntegrationType = null;
            this.items = [];
        },
        selectedSide(val) {
            if (!val) {
                this.items = [];
                return;
            }

            this.selectedReportType = this.reportTypes.find(i => i.side === val && i.label === this.selectedReportType?.label)
                ?? this.reportTypes.find(i => i.side === val);
        }

    },
    methods: {
        formatDate(date) {
            if (this.selectedGroupBy.code === 'month') {
                const [year, monthStr] = date.split('-');
                const month = parseInt(monthStr, 10);
                const date1 = new Date(year, month - 1);
                const monthName = date1.toLocaleString('en-US', { month: 'long' });
                return `${date} / ${monthName}`;
            }

            if (this.selectedGroupBy.code === 'week') {
                const [yearStr, weekStr] = date.split('-');
                const year = parseInt(yearStr, 10);
                const week = parseInt(weekStr, 10);
                let startDate = moment().isoWeekYear(year).isoWeek(week).startOf('isoWeek');
                let endDate = moment(startDate).endOf('isoWeek');
                const from = moment(this.fromDate, 'YYYY-MM-DD');
                const to = moment(this.toDate, 'YYYY-MM-DD');

                startDate = startDate.isBefore(from) ? from.format('DD/MM/YYYY') : startDate.format('DD/MM/YYYY');
                endDate = endDate.isAfter(to) ? to.format('DD/MM/YYYY') : endDate.format('DD/MM/YYYY');

                return `${startDate} - ${endDate}`;
            }

            return date;
        },
        tdColSpanForDate(indexDate) {
            let p1 = this.fieldsChecked.find(f => f.key === 'profit_percent')?.visible ? 1 : 0;
            let p2 = this.fieldsChecked.find(f => f.key === 'netProfit_percent')?.visible  ? 1 : 0;
            let delta = indexDate === 0 ? (p1+p2) : 0;

            return this.tableMetricColumns.length - delta;
        },
        saveSessionFilters() {
            window.sessionStorage.setItem('FinancialReportProfitBy', JSON.stringify({
                'period': this.selectedGroupBy,
                'from': this.fromDate,
                'to': this.toDate,
                'side': this.selectedSide,
                'type': this.selectedReportType,
                'selectedAccountManager': this.selectedAccountManager,
                'selectedSalesManager': this.selectedSalesManager,
                'integrationTypes': this.selectedIntegrationType
            }));
        },
        restoreSessionFilters() {
            let state = window.sessionStorage.getItem('FinancialReportProfitBy');
            if (state) {
                state = JSON.parse(state);
                this.selectedGroupBy = state.period;
                this.fromDate = moment(state.from).format('YYYY-MM-DD');
                this.toDate = moment(state.to).format('YYYY-MM-DD');
                this.selectedReportType = state.type;
                this.selectedSide = state.side && !state.side.includes('{') ? state.side : 'SSP';

                this.$nextTick(() => {
                    this.selectedAccountManager = state.selectedAccountManager;
                    this.selectedSalesManager = state.selectedSalesManager;
                    this.selectedIntegrationType = state.integrationTypes;
                });
            }
        },
        getReport() {
            this.saveSessionFilters();
            this.items = [];

            const dto = this.getParams();

            statisticService
                .getFinancialReportByProfitData(dto)
                .then((response) => this.items = response.data.data)
                .then(this.isShownDiagrams = true)
            ;
        },
        getParams(isExport = false) {
            const dto = new StatisticFiltersDTO();
            dto.dateFrom = this.fromDate;
            dto.dateTo = this.toDate;
            dto.orderField = 'date';
            dto.orderDirection = 'asc';
            dto.addFilter('profit', '>', 0);

            let dateColumn = this.selectedGroupBy.column;

            dto.columns = [dateColumn, ...this.tableDimensionColumns, 'sspSpend', 'dspSpend', 'profit', 'netProfit'];

            if (this.selectedAccountManager && this.selectedSide === 'DSP') {
                dto.addFilter('dspAccountManagerId', '=', this.selectedAccountManager?.id);
            }

            if (this.selectedAccountManager && this.selectedSide === 'SSP') {
                dto.addFilter('sspAccountManagerId', '=', this.selectedAccountManager?.id);
            }

            if (this.selectedSalesManager &&this.selectedSide === 'DSP') {
                dto.addFilter('dspSalesManagerId', '=', this.selectedSalesManager.id);
            }

            if (this.selectedSalesManager && this.selectedSide === 'SSP') {
                dto.addFilter('sspSalesManagerId', '=', this.selectedSalesManager.id);
            }

            return dto;
        },
    },
}
</script>

<style lang="scss" scoped>
@use "@/sass/views/finance/financial-report/financial-report-all-profit-by" as *;
</style>
