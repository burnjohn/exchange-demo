<template>
    <div class="page-container">
        <div class="page-content-wrapper">
            <page-head-title title="Financial Report" />
            <div class="page-content content-show-scrollbar">
                <div class="container-fluid">
                    <!-- BEGIN PAGE CONTENT INNER -->
                    <div class="page-content-inner">
                        <div class="row">
                            <div class="col-md-12 col-sm-12">
                                <div class="finance-report-wrap">
                                    <div class="tabbable-line m-b-20px">
                                        <route-tabs page="financial_report"/>
                                    </div>
                                    <table-general-arpc
                                        :report-type="reportType"
                                        title="General ARPC"
                                        tooltip-content="Average revenue per company within a priority"
                                    />
                                    <div class="tab-content">
                                        <div class="tab-pane active" id="financial-report">
                                            <div class="top-filter">
                                                <DateSelect
                                                    :dateStart="fromDate" @update:dateStart="fromDate = $event"
                                                    :dateEnd="toDate" @update:dateEnd="toDate = $event"
                                                    title="Date"
                                                    opens="left"
                                                    @change="onPeriodChange($event)"
                                                />
                                                <div class="form-group">
                                                    <div class="group-title m-t-5px m-b-5px">
                                                        Report type
                                                    </div>
                                                    <v-multiselect
                                                        v-model="selectedReportType"
                                                        :options="reportTypes"
                                                        placeholder="All"
                                                        :multiple="false"
                                                        item-label="label"
                                                        item-value="code"
                                                        class="input-small"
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
                                                        class="input-small"
                                                        :allow-empty="false"
                                                    />
                                                </div>

                                                <select-ssp-company
                                                    v-if="selectedReportType.code === 'ssp'"
                                                    v-model="selectedSspCompany"
                                                    title="Company"
                                                    placeholder="All"
                                                    :multiple="true"
                                                    :allow-empty="true"
                                                    class="input-medium"
                                                />

                                                <select-dsp-company
                                                    v-if="selectedReportType.code === 'dsp'"
                                                    v-model="selectedDspCompany"
                                                    title="Company"
                                                    placeholder="All"
                                                    :multiple="true"
                                                    :allow-empty="true"
                                                    class="input-medium"
                                                />

                                                <select-manager
                                                    v-if="selectedReportType.code === 'dsp' && selectedReportType.code !== 'region'"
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
                                                    v-if="selectedReportType.code === 'ssp' && selectedReportType.code !== 'region'"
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
                                                    v-if="selectedReportType.code === 'dsp' && selectedReportType.code !== 'region'"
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
                                                    v-if="selectedReportType.code === 'ssp' && selectedReportType.code !== 'region'"
                                                    v-model="selectedSalesManager"
                                                    title="Bizdev"
                                                    class="w-100"
                                                    type="sales"
                                                    placeholder="All"
                                                    :multiple="false"
                                                    :has-ssp="true"
                                                    :has-dsp="false"
                                                />
                                                <div class="form-group" v-if="selectedReportType.code !== 'region'">
                                                    <div class="group-title m-t-5px m-b-5px">
                                                        Integration Date
                                                    </div>
                                                    <month-picker-input
                                                        @input="inputIntDate($event)"
                                                        :no-default="true"
                                                        placeholder="(Select Period)"
                                                        :range="true"
                                                    />
                                                </div>
                                                <div class="form-group" v-if="selectedReportType.code !== 'region'">
                                                    <div class="group-title m-t-5px m-b-5px">
                                                        Date Lost
                                                    </div>
                                                    <month-picker-input
                                                        @input="inputDateLost($event)"
                                                        :no-default="true"
                                                        placeholder="(Select Period)"
                                                        :range="true"
                                                    />
                                                </div>
                                                <div class="form-group" v-if="selectedReportType.code !== 'region'">
                                                    <div class="group-title m-t-5px m-b-5px">
                                                        Priority
                                                    </div>
                                                    <select-company-potential
                                                        v-model="selectedPriority"
                                                        placeholder="All"
                                                        :multiple="true"
                                                        class="input-small"
                                                    />
                                                </div>
                                                <div class="form-group" v-if="selectedReportType.code !== 'region'">
                                                    <select-company-statuses
                                                        v-model="filterStatus"
                                                        title="Status"
                                                        placeholder="All"
                                                        :multiple="true"
                                                        class="input-small"
                                                    />
                                                </div>
                                                <div class="form-group" v-if="selectedReportType.code !== 'region'">
                                                    <select-country
                                                        v-model="filterCountry"
                                                        title="Country"
                                                        placeholder="All"
                                                        :hide-selected="true"
                                                        :clear-on-select="false"
                                                        :show-groups="true"
                                                        class="input-medium"
                                                    />
                                                </div>
                                                <div class="form-group m-t-10px">
                                                    <div class="group-title">&nbsp;</div>
                                                    <button @click="getReport" class="btn btn-primary btn-block">Generate</button>
                                                </div>

                                            </div>

                                            <div class="graph-wrap" v-if="items.length">
                                                <div class="top-actions">
                                                    <button-download
                                                        class="m-l-15px"
                                                        v-show="items.length"
                                                        :params="getParams(true).toArray()"
                                                        route="finance.financial-report.download"
                                                        file-name="FinancialReport"
                                                    />
                                                    <div class="inline-block v-alig-m"
                                                         v-b-tooltip
                                                         style="margin-left: 15px; margin-top: 6px; width: 24px; height: 24px; border: 1px solid #C2CAD8; background:#dbf7f9; border-radius: 4px !important;"
                                                         title="New companies (first three months after the integration date) are highlighted. TTV: High: 8k$, Medium: 1200$ Low: 400$"
                                                    />
                                                    <div class="item m-r-15px m-t-5px" :class="{active: isShownDiagrams}" @click="isShownDiagrams = !isShownDiagrams">
                                                        <icon name="diagram" style="display: block;" :color="isShownDiagrams ? '#457ab2' : '#C2CAD8'" size="27"/>
                                                    </div>

                                                    <table-fields-settings
                                                        :table-fields="fieldsChecked"
                                                        :countFieldsInColumn="5"
                                                    />
                                                </div>

                                                <div class="wrapper" v-if="isShownDiagrams">
                                                    <div class="item left">
                                                        <chart-panel
                                                            :title="'Net Profit for ' + selectedReportType.label"
                                                            :show-download-button="true"
                                                            :chart-data="lineChartData"
                                                            :chart-option="lineChartOptions"
                                                            ref-chart="lineChart"
                                                            type-chart="LineChart"
                                                        />
                                                    </div>
                                                    <div class="item right">
                                                        <chart-panel
                                                            :title="'Net Profit for ' + selectedReportType.label"
                                                            :show-download-button="true"
                                                            :chart-data="pieChartData"
                                                            :chart-option="pieChartOptions"
                                                            ref-chart="pieChart"
                                                            type-chart="PieChart"
                                                        />
                                                    </div>
                                                </div>

                                            </div>

                                            <div class="table-wrap portlet-body text-center" v-if="items.length==0">
                                                No data to display
                                            </div>
                                            <div class="table-wrap portlet-body" :hidden="items.length<=0">
                                                <div class="table-scrollable">
                                                    <VuePerfectScrollbar>
                                                        <b-table hover
                                                                 :fields="tableFields"
                                                                 :items="tableItems"
                                                                 empty-text="No data to display"
                                                                 :show-empty="true"
                                                                 class="finance-report-table b-table"
                                                                 :sort-by="sortBy" @update:sortBy="sortBy = $event"
                                                                 :sort-desc="sortDesc" @update:sortDesc="sortDesc = $event"
                                                                 :sort-compare="customSort"
                                                                 foot-clone
                                                                 no-footer-sorting
                                                                 ref="finReportTable"
                                                                 :style="tableStickyStyles"
                                                                 :tbody-tr-class="rowClass"
                                                        >
                                                            <template #thead-top>
                                                                <b-tr>
                                                                    <b-th :colspan="tableDimensionColumns.length" class="empty-top">&nbsp;</b-th>
                                                                    <b-th v-for="(date, idx) in tableDates" :key="idx" :colspan="tdColSpanForDate(idx)" class="date">
                                                                        {{ formatDate(date) }}
                                                                    </b-th>
                                                                    <b-th :colspan="tableTotalColumns.length">
                                                                        Total
                                                                    </b-th>
                                                                    <b-th :colspan="tableAverageColumns.length">
                                                                        Average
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
import {MonthPickerInput} from '@/js/vendor/vue-month-picker';
import ButtonDownload from "@/js/components/Buttons/ButtonDownload.vue";
import SelectCompanyPotential from "@/js/components/Selects/SelectCompanyPotential.vue";
import StatisticFiltersDTO from "@/js/lib/dto/StatisticFiltersDTO";
import SelectManager from "@/js/components/Selects/SelectManager.vue";
import TableFieldsSettings from "@/js/components/TableFieldsSettings.vue";
import StatisticService from "@/js/lib/services/StatisticService";

const statisticService = new StatisticService();
import ChartPanel from "@/js/components/Graphs/ChartPanel.vue";
import SelectSspCompany from "@/js/components/Selects/SelectSspCompany.vue";
import SelectDspCompany from "@/js/components/Selects/SelectDspCompany.vue";
import RouteTabs from "@/js/components/RouteTabs.vue";
import TableGeneralArpc from "@/js/views/finance/financialReport/TableGeneralArpc.vue";
import {reportTypes} from "@/js/lib/finance/arpc";
import SelectCountry from "@/js/components/Selects/SelectCountry.vue";
import SelectCompanyStatuses from "@/js/components/Selects/SelectCompanyStatuses.vue";

export default {
    name: 'financialReportAll',
    mixins: [
        formatNumber,
        bTableStickyHeader
    ],
    components: {
        SelectCompanyStatuses,
        SelectCountry,
        TableGeneralArpc,
        RouteTabs,
        SelectDspCompany,
        SelectSspCompany,
        ChartPanel,
        TableFieldsSettings,
        SelectManager,
        SelectCompanyPotential,
        ButtonDownload,
        PageHeadTitle,
        DateSelect,
        VuePerfectScrollbar,
        MonthPickerInput
    },
    data() {
        return {
            fromDate: moment().format('YYYY-MM-DD'),
            toDate: moment().format('YYYY-MM-DD'),
            reportTypes: [
                {code: 'dsp', label: 'by DSP'},
                {code: 'ssp', label: 'by SSP'},
                {code: 'region', label: 'by Region'},
            ],
            selectedReportType: {code: 'dsp', label: 'by DSP'},
            optionsGroupBy: [
                {code: 'day', label: 'Day', column: 'date'},
                {code: 'week', label: 'Week', column: 'dateWeek'},
                {code: 'month', label: 'Month', column: 'dateMonth'}
            ],
            selectedGroupBy: {code: 'month', label: 'Month', column: 'dateMonth'},
            selectedSalesManager: null,
            selectedAccountManager: null,
            filterIntDateFrom: null,
            filterIntDateTo: null,
            selectedPriority: null,
            selectedSspCompany: null,
            selectedDspCompany: null,
            filterDateLostFrom: null,
            filterDateLostTo: null,
            filterStatus: null,
            filterCountry: null,

            fieldsChecked: [
                {key: 'dspCompanyStatus', label: 'Status',  visible: true},
                {key: 'dspCompanyCountry', label: 'Country',  visible: false},
                {key: 'dspIntegrationDateYMD', label: 'Integration Date',  visible: false},
                {key: 'dspCompanyDateLost', label: 'Date Lost',  visible: false},
                {key: 'potentialDsp',       label: 'Priority',          visible: true},
                {key: 'dspSalesManager',    label: 'Bizdev',            visible: true},
                {key: 'dspAccountManager',  label: 'Account Manager',   visible: true},
                {key: 'sspSpend',           label: 'SSP Spend',         visible: true},
                {key: 'dspSpend',           label: 'DSP Spend',         visible: true},
                {key: 'profit',             label: 'Gross Profit',      visible: false},
                {key: 'profit_percent',     label: 'Gross Profit %',    visible: false},
                {key: 'netProfit',          label: 'Net Profit',        visible: true, tooltip: "Revshare’ % is deducted"},
                {key: 'netProfit_percent',  label: 'Net Profit %',      visible: true},
                {key: 'marginAverage',        label: 'Margin %',          visible: false},
                {key: 'shareAverage',         label: 'Share %',           visible: false},
            ],
            fields: [
                {key: 'dspCompanyName',     label: 'DSP',               sortable: true, thClass: 'text-left name-field',     tdClass: 'name-field'},
                {key: 'sspCompanyName',     label: 'SSP',               sortable: true, thClass: 'text-left name-field',     tdClass: 'name-field'},
                {key: 'dspCompanyStatus',   label: 'Status',            sortable: true, thClass: 'text-left status-field', tdClass: 'status-field'},
                {key: 'sspCompanyStatus',   label: 'Status',            sortable: true, thClass: 'text-left status-field', tdClass: 'status-field'},
                {key: 'dspCompanyCountry',   label: 'Country',            sortable: true, thClass: 'text-left country-field', tdClass: 'country-field'},
                {key: 'sspCompanyCountry',   label: 'Country',            sortable: true, thClass: 'text-left country-field', tdClass: 'country-field'},
                {key: 'region',             label: 'Region',            sortable: true, thClass: 'text-left region-field',     tdClass: 'region-field'},
                {key: 'dspIntegrationDateYMD', label: 'Integration Date',  sortable: true, thClass: 'text-left integration-field',     tdClass: 'integration-field'},
                {key: 'sspIntegrationDateYMD', label: 'Integration Date',  sortable: true, thClass: 'text-left integration-field',     tdClass: 'integration-field'},
                {key: 'dspCompanyDateLost', label: 'Date Lost',  sortable: true, thClass: 'text-left lost-field',     tdClass: 'lost-field'},
                {key: 'sspCompanyDateLost', label: 'Date Lost',  sortable: true, thClass: 'text-left lost-field',     tdClass: 'lost-field'},
                {key: 'potentialDsp',       label: 'Priority',          sortable: true, thClass: 'text-left priority-field', tdClass: 'priority-field'},
                {key: 'potentialSsp',       label: 'Priority',          sortable: true, thClass: 'text-left priority-field', tdClass: 'priority-field'},
                {key: 'dspSalesManager',    label: 'Bizdev',            sortable: true, thClass: 'text-left bizdev-field',   tdClass: 'bizdev-field'},
                {key: 'sspSalesManager',    label: 'Bizdev',            sortable: true, thClass: 'text-left bizdev-field',   tdClass: 'bizdev-field'},
                {key: 'dspAccountManager',  label: 'Account Manager',   sortable: true, thClass: 'text-left account-field',  tdClass: 'account-field'},
                {key: 'sspAccountManager',  label: 'Account Manager',   sortable: true, thClass: 'text-left account-field',  tdClass: 'account-field'},
                {key: 'sspSpend',           label: 'SSP Spend',         sortable: true, thClass: 'text-left'},
                {key: 'dspSpend',           label: 'DSP Spend',         sortable: true, thClass: 'text-left'},
                {key: 'profit',             label: 'Gross Profit',      sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td'},
                {key: 'profit_percent',     label: '%',                 sortable: true, thClass: 'percent-td',               tdClass: 'percent-td'},
                {key: 'netProfit',          label: 'Net Profit',        sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td', tooltip: "Revshare’ % is deducted"},
                {key: 'netProfit_percent',  label: '%',                 sortable: true, thClass: 'percent-td',               tdClass: 'percent-td'},
                {key: 'sspSpendTotal',      label: 'SSP Spend',         sortable: true, thClass: 'text-left'},
                {key: 'dspSpendTotal',      label: 'DSP Spend',         sortable: true, thClass: 'text-left'},
                {key: 'profitTotal',        label: 'Gross Profit',      sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td', sortDirection: 'desc'},
                {key: 'netProfitTotal',     label: 'Net Profit',        sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td', sortDirection: 'desc'},
                {key: 'sspSpendAverage',      label: 'SSP Spend',         sortable: true, thClass: 'text-left'},
                {key: 'dspSpendAverage',      label: 'DSP Spend',         sortable: true, thClass: 'text-left'},
                {key: 'profitAverage',        label: 'Gross Profit',      sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td', sortDirection: 'desc'},
                {key: 'netProfitAverage',     label: 'Net Profit',        sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td', sortDirection: 'desc'},
                {key: 'marginAverage',        label: 'Margin %',          sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td', sortDirection: 'desc'},
                {key: 'shareAverage',         label: 'Share %',           sortable: true, thClass: 'text-left profit-td',      tdClass: 'profit-td', sortDirection: 'desc'},
            ],
            items: [],
            sortBy: 'profitTotal',
            sortDesc: true,
            isShownDiagrams: false,
            lineChartOptions: {
                height: 800,
                series: {
                    19: { color: 'silver' },
                }
            },
            pieChartOptions: {
                height: 800,
                sliceVisibilityThreshold: .00001,
                slices: {
                    19: { color: 'silver' }
                },
            },
            orderPriority: ['null', 'low', 'medium', 'high'],
            reportType: reportTypes[0],
        }
    },
    created() {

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
        tableStickyStyles() {
            const styles = {};
            const precedingWidths = [];

            if (this.selectedReportType.code === 'region') {
                return styles;
            }

            this.tableDimensionColumns.forEach(key => {
                const field = this.fields.find(field => field.key === key);

                styles[`--${field.tdClass}-left`] = precedingWidths.length
                    ? `calc(${precedingWidths.join(' + ')})`
                    : '0px';

                precedingWidths.push(`var(--${field.tdClass}-width)`);
            });

            return styles;
        },
        tableFields() {
            if (!this.tableItems.length) {
                return this.fields;
            }

            let fields = [];
            this.tableDimensionColumns.forEach(key => fields.push(this.fields.find(field => field.key === key)));

            for (let i = 0; i < this.tableDates.length; i++) {
                let date = this.tableDates[i];

                this.tableMetricColumns.forEach(metric => {
                    if (i === 0 && ['profit_percent','netProfit_percent'].includes(metric)) {
                        //
                    } else {
                        let field = structuredClone(this.fields.find(i => i.key === metric));
                        field.key = date+'__'+metric;
                        fields.push(field);
                    }

                });
            }


            if (this.fieldsChecked.find(f => f.key === 'sspSpend')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'sspSpendTotal'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'dspSpend')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'dspSpendTotal'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'profit')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'profitTotal'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'netProfit')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'netProfitTotal'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'sspSpend')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'sspSpendAverage'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'dspSpend')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'dspSpendAverage'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'profit')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'profitAverage'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'netProfit')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'netProfitAverage'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'marginAverage')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'marginAverage'));
                fields.push(field);
            }

            if (this.fieldsChecked.find(f => f.key === 'shareAverage')?.visible) {
                let field = structuredClone(this.fields.find(i => i.key === 'shareAverage'));
                fields.push(field);
            }

            return fields;
        },
        tableTotalColumns() {
            return this.tableFields
                .filter(field => field.key.includes('Total'))
                .filter(field => this.fieldsChecked.find(f => f.label === field.label)?.visible)
                .map(field => field.key);
        },
        tableAverageColumns() {
            return this.tableFields
                .filter(field => field.key.includes('Average'))
                .filter(field => this.fieldsChecked.find(f => f.label === field.label)?.visible)
                .map(field => field.key);
        },
        tableMetricColumns() {
            return ['sspSpend', 'dspSpend', 'profit', 'profit_percent','netProfit', 'netProfit_percent'].filter(key => this.fieldsChecked.find(f => f.key === key)?.visible);
        },
        tableDimensionColumns() {
            let dimensions = [this.tableDefaultColumn];

            let statusChecked = this.fieldsChecked.find(f => f.label === 'Status')?.visible;
            let countryChecked = this.fieldsChecked.find(f => f.label === 'Country')?.visible;
            let intDateChecked = this.fieldsChecked.find(f => f.label === 'Integration Date')?.visible;
            let lostDateChecked = this.fieldsChecked.find(f => f.label === 'Date Lost')?.visible;
            let priorityChecked = this.fieldsChecked.find(f => f.label === 'Priority')?.visible;
            let accountManagerChecked = this.fieldsChecked.find(f => f.label === 'Account Manager')?.visible;
            let bizdevChecked = this.fieldsChecked.find(f => f.label === 'Bizdev')?.visible;

            if (this.selectedReportType.code === 'dsp') {
                if(statusChecked) { dimensions.push('dspCompanyStatus'); }
                if(countryChecked) { dimensions.push('dspCompanyCountry'); }
                if(intDateChecked) { dimensions.push('dspIntegrationDateYMD'); }
                if(lostDateChecked) { dimensions.push('dspCompanyDateLost'); }
                if(priorityChecked) { dimensions.push('potentialDsp'); }
                if(accountManagerChecked) { dimensions.push('dspAccountManager'); }
                if(bizdevChecked) { dimensions.push('dspSalesManager'); }
            }

            if (this.selectedReportType.code === 'ssp') {
                if(statusChecked) { dimensions.push('sspCompanyStatus'); }
                if(countryChecked) { dimensions.push('sspCompanyCountry'); }
                if(intDateChecked) { dimensions.push('sspIntegrationDateYMD'); }
                if(lostDateChecked) { dimensions.push('sspCompanyDateLost'); }
                if(priorityChecked) { dimensions.push('potentialSsp'); }
                if(accountManagerChecked) { dimensions.push('sspAccountManager'); }
                if(bizdevChecked) { dimensions.push('sspSalesManager'); }
            }

            return dimensions;
        },
        tableTotals() {
            return this.items.find(i => i[this.tableDefaultColumn] === 'Total') ?? [];
        },
        tableDefaultColumn() {
            if (this.selectedReportType.code === 'dsp') {
                return 'dspCompanyName';
            }

            if (this.selectedReportType.code === 'ssp') {
                return 'sspCompanyName';
            }

            if (this.selectedReportType.code === 'region') {
                return 'region';
            }

            return '';
        },
        lineChartData() {
            let column = this.tableDefaultColumn;


            let data = [];
            let names = this.tableItems
                .sort((a, b) => b.netProfitTotal - a.netProfitTotal)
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
                        .map(i => i[date+'__netProfit'])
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
                    .map(i => i.netProfitTotal)
                    .reduce((accumulator, currentValue) => {return accumulator + currentValue},0);
                data.push([name, val]);
            });
            data.sort((a, b) => b[1] - a[1]);
            data = data.slice(0, 20);

            let otherVal = this.tableItems
                .filter(i => !names.includes(i[column]))
                .map(i => i.netProfitTotal)
                .reduce((accumulator, currentValue) => {return accumulator + currentValue},0);
            data.push(['other', otherVal]);

            data.unshift(["Name", "Net Profit"]);
            return data;
        }
    },
    watch: {
        'selectedReportType': function (val) {
            this.selectedSalesManager = null;
            this.selectedAccountManager = null;
            this.selectedSspCompany = null;
            this.selectedDspCompany = null;

            if (val?.code === 'region') {
                this.filterIntDateFrom = null
                this.filterIntDateTo = null
                this.filterDateLostFrom = null
                this.filterDateLostTo = null
                this.filterStatus = null
                this.filterCountry = null
                this.selectedPriority = null;
                this.selectedSspCompany = null;
                this.selectedDspCompany = null;
            }
        },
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
        getReport() {
            this.items = [];
            const dto = this.getParams();
            statisticService.getFinancialReportData(dto).then((response) => this.items = response.data.data);
        },
        getParams(isExport = false) {
            const dto = new StatisticFiltersDTO();
            dto.dateFrom = this.fromDate;
            dto.dateTo = this.toDate;
            dto.orderField = this.sortBy;
            dto.orderDirection = 'asc';
            dto.addFilter('profit', '>', 0);
            dto.dateGroup = 'day';

            const dateColumn = this.selectedGroupBy.column;

            dto.columns = [dateColumn, ...this.tableDimensionColumns, 'sspSpend', 'dspSpend', 'profit', 'netProfit'];

            if (this.selectedAccountManager && this.selectedReportType.code === 'dsp') {
                dto.addFilter('dspAccountManagerId', '=', this.selectedAccountManager.id);
            }

            if (this.selectedAccountManager && this.selectedReportType.code === 'ssp') {
                dto.addFilter('sspAccountManagerId', '=', this.selectedAccountManager.id);
            }

            if (this.selectedSalesManager && this.selectedReportType.code === 'dsp') {
                dto.addFilter('dspSalesManagerId', '=', this.selectedSalesManager.id);
            }

            if (this.selectedSalesManager && this.selectedReportType.code === 'ssp') {
                dto.addFilter('sspSalesManagerId', '=', this.selectedSalesManager.id);
            }

            if (this.filterIntDateFrom && this.filterIntDateTo && this.selectedReportType.code === 'ssp') {
                dto.addFilter('sspIntegrationDateYMD', '>=', moment(this.filterIntDateFrom).startOf('month').format('YYYY-MM-DD'));
                dto.addFilter('sspIntegrationDateYMD', '<=', moment(this.filterIntDateTo).endOf('month').format('YYYY-MM-DD'));
            }

            if (this.filterIntDateFrom && this.filterIntDateTo && this.selectedReportType.code === 'dsp') {
                dto.addFilter('dspIntegrationDateYMD', '>=', moment(this.filterIntDateFrom).startOf('month').format('YYYY-MM-DD'));
                dto.addFilter('dspIntegrationDateYMD', '<=', moment(this.filterIntDateTo).endOf('month').format('YYYY-MM-DD'));
            }

            if (this.filterDateLostFrom && this.filterDateLostTo && this.selectedReportType.code === 'ssp') {
                dto.addFilter('sspCompanyDateLost', '>=', moment(this.filterDateLostFrom).startOf('month').format('YYYY-MM-DD'));
                dto.addFilter('sspCompanyDateLost', '<=', moment(this.filterDateLostTo).endOf('month').format('YYYY-MM-DD'));
            }

            if (this.filterDateLostFrom && this.filterDateLostTo && this.selectedReportType.code === 'dsp') {
                dto.addFilter('dspCompanyDateLost', '>=', moment(this.filterDateLostFrom).startOf('month').format('YYYY-MM-DD'));
                dto.addFilter('dspCompanyDateLost', '<=', moment(this.filterDateLostTo).endOf('month').format('YYYY-MM-DD'));
            }

            if (this.selectedPriority?.length && this.selectedReportType.code === 'ssp') {
                dto.addFilter('potentialSsp', 'IN', this.selectedPriority?.map((item) => item.code));
            }

            if (this.selectedPriority?.length && this.selectedReportType.code === 'dsp') {
                dto.addFilter('potentialDsp', 'IN', this.selectedPriority?.map((item) => item.code));
            }

            if (this.filterStatus?.length && this.selectedReportType.code === 'dsp') {
                dto.addFilter('dspCompanyStatus', 'IN', this.filterStatus?.map((item) => item.code));
            }

            if (this.filterStatus?.length && this.selectedReportType.code === 'ssp') {
                dto.addFilter('sspCompanyStatus', 'IN', this.filterStatus?.map((item) => item.code));
            }

            if (this.filterCountry?.length && this.selectedReportType.code === 'dsp') {
                dto.addFilter('dspCompanyCountry', 'IN', this.filterCountry?.map((item) => item.code));
            }

            if (this.filterCountry?.length && this.selectedReportType.code === 'ssp') {
                dto.addFilter('sspCompanyCountry', 'IN', this.filterCountry?.map((item) => item.code));
            }

            if (this.selectedDspCompany?.length && this.selectedReportType.code === 'dsp') {
                dto.addFilter('dspCompanyName', 'IN', this.selectedDspCompany?.map((item) => item.name));
            }

            if (this.selectedSspCompany?.length && this.selectedReportType.code === 'ssp') {
                dto.addFilter('sspCompanyName', 'IN', this.selectedSspCompany?.map((item) => item.name));
            }

            return dto;
        },
        onPeriodChange(event) {
            this.sortBy = 'profitTotal';
            this.sortDesc = true;
            this.items = [];
        },
        inputIntDate(date) {
            if (date) {
                this.filterIntDateFrom = moment(`${date.rangeFrom + 1}-${date.rangeFromYear}`, "MM-YYYY").startOf('month').format('YYYY-MM-DD')
                this.filterIntDateTo = moment(`${date.rangeTo + 1}-${date.rangeToYear}`, "MM-YYYY").endOf('month').format('YYYY-MM-DD')
            } else {
                this.filterIntDateFrom = null
                this.filterIntDateTo = null
            }
        },
        inputDateLost(date) {
            if (date) {
                this.filterDateLostFrom = moment(`${date.rangeFrom + 1}-${date.rangeFromYear}`, "MM-YYYY").startOf('month').format('YYYY-MM-DD')
                this.filterDateLostTo = moment(`${date.rangeTo + 1}-${date.rangeToYear}`, "MM-YYYY").endOf('month').format('YYYY-MM-DD')
            } else {
                this.filterDateLostFrom = null
                this.filterDateLostTo = null
            }
        },
        customSort(a, b, key, sortOptions) {
            const dateKeys = ['dspIntegrationDateYMD', 'sspIntegrationDateYMD', 'dspCompanyDateLost', 'sspCompanyDateLost'];
            if (dateKeys.includes(key)) {
                return this.compareDates(a[key], b[key]);
            }

            if (key === 'potentialDsp' || key === 'potentialSsp') {
                return this.comparePriority(a[key], b[key], sortOptions);
            }

            return this.compareValues(a[key], b[key]);
        },
        compareValues(aVal, bVal) {
            const aValue = aVal ?? 0;
            const bValue = bVal ?? 0;

            return aValue === bValue ? 0 : (aValue > bValue ? 1 : -1);
        },
        compareDates(aDateStr, bDateStr) {
            const parse = value => {
                if (
                    value === null ||
                    value === undefined ||
                    value === '' ||
                    value === '-'
                ) {
                    return null;
                }

                const time = new Date(value).getTime();

                return Number.isNaN(time) ? null : time;
            };

            const aTime = parse(aDateStr);
            const bTime = parse(bDateStr);

            if (aTime === bTime) return 0;
            if (aTime === null) return -1;
            if (bTime === null) return 1;

            return aTime - bTime;
        },
        comparePriority(aVal, bVal, sortOption) {
            const order = this.orderPriority;
            const aIndex = order.indexOf(aVal);
            const bIndex = order.indexOf(bVal);

            const result = aIndex - bIndex;

            return sortOption.sortDesc ? -result : result;
        },
        rowClass(item, type) {
            if (type !== 'row') return;

            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

            const checkDate = (dateStr) => {
                if (!dateStr) return false;
                const date = new Date(dateStr);
                return date > threeMonthsAgo;
            };

            if (checkDate(item.dspIntegrationDateYMD) || checkDate(item.sspIntegrationDateYMD)) {
                return 'row-highlight-integration-date';
            }

            return '';
        }
    },
}
</script>

<style lang="scss" scoped>
@use "@/sass/views/finance/financial-report/financial-report-all" as *;
</style>
