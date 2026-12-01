<template>
    <div class="page-container">
        <div class="page-content-wrapper">
            <page-head-title title="Financial Report" />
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
                                    <div>
                                        <table-general-arpc
                                            :report-type="model.reportType"
                                            title="General ARPC"
                                            tooltip-content="Average revenue per company within a priority"
                                            @loaded="generalArpcData = $event"
                                        />
                                        <div class="box-shadow p-20 bg-white">
                                            <h3 class="inline-block m-b-20px">Filtered ARPC</h3>
                                            <div class="filters" :class="{ 'm-b-20px': filteredItems.length }">
                                                <div class="input-large">
                                                    <div class="group-title m-t-5px m-b-5px">Date</div>
                                                    <month-picker-input
                                                        ref="monthPickerInput"
                                                        class="non-clearable"
                                                        placeholder="Choose period"
                                                        :range="true"
                                                        @change="handleChangeDate"
                                                    />
                                                </div>
                                                <div class="input-medium">
                                                    <div class="group-title m-t-5px m-b-5px">Report Type</div>
                                                    <v-multiselect
                                                        item-label="label"
                                                        item-value="key"
                                                        v-model="model.reportType"
                                                        :options="reportTypes"
                                                        :multiple="false"
                                                        :allow-empty="false"
                                                    />
                                                </div>
                                                <select-manager
                                                    ref="select-account-managers"
                                                    v-if="isAccountManagerReport"
                                                    v-model="model.manager"
                                                    title="Account Manager"
                                                    class="input-medium"
                                                    type="account"
                                                    placeholder="All"
                                                    :multiple="false"
                                                    :has-ssp="true"
                                                    :has-dsp="true"
                                                />

                                                <select-manager
                                                    ref="select-sales-managers"
                                                    v-if="!isAccountManagerReport"
                                                    v-model="model.manager"
                                                    title="Bizdev"
                                                    class="input-medium"
                                                    type="sales"
                                                    placeholder="All"
                                                    :multiple="false"
                                                    :has-ssp="true"
                                                    :has-dsp="true"
                                                />
                                                <div class="button-generate">
                                                    <button
                                                        @click="handleFilteredArpc"
                                                        class="btn btn-primary btn-block"
                                                        :disabled="isGenerateBtnDisabled"
                                                    >
                                                        Generate
                                                    </button>
                                                </div>
                                            </div>
                                            <div class="m-t-25px text-center" v-if="filteredItems.length==0">
                                                No data to display
                                            </div>
                                            <vue-perfect-scrollbar v-if="filteredItems.length" class="p-b-15">
                                                <b-table
                                                    class="m-b-0px"
                                                    hover
                                                    :fields="filteredFields"
                                                    :items="filteredItems"
                                                    empty-text="No data to display"
                                                    :show-empty="true"
                                                >
                                                    <template #thead-top>
                                                        <b-tr>
                                                            <b-th :colspan="1" class="empty-top first-column" />
                                                            <b-th
                                                                v-for="month in filteredMonths"
                                                                :key="month.key"
                                                                :colspan="3"
                                                                class="text-center month-column"
                                                                v-text="month.label"
                                                            />
                                                            <b-th :colspan="1" class="empty-top last-column" v-text="'text'" />
                                                        </b-tr>
                                                    </template>
                                                    <template #cell()="{ item, field }">
                                                        <span :class="getCellClass(item[field.key], field.key)">
                                                          {{ formatNumber(item[field.key]) }}
                                                        </span>
                                                    </template>
                                                </b-table>
                                            </vue-perfect-scrollbar>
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
import moment from "moment/moment";
import { MonthPickerInput } from '@/js/vendor/vue-month-picker';
import VuePerfectScrollbar from "vue-perfect-scrollbar";
import PageHeadTitle from "@/js/components/PageHeadTitle.vue";
import bTableStickyHeader from "@/js/mixins/bTableStickyHeader";
import { potentialColumns, ReportType, reportTypes } from '@/js/lib/finance/arpc';
import SelectManager from "@/js/components/Selects/SelectManager.vue";
import StatisticFiltersDTO from "@/js/lib/dto/StatisticFiltersDTO";
import StatisticService from "@/js/lib/services/StatisticService";
import RouteTabs from "@/js/components/RouteTabs.vue";
import TableGeneralArpc from "@/js/views/finance/financialReport/TableGeneralArpc.vue";

const statisticService = new StatisticService();

export default {
    name: 'financialReportArpc',

    components: {TableGeneralArpc, RouteTabs, SelectManager, PageHeadTitle, MonthPickerInput, VuePerfectScrollbar },

    mixins: [bTableStickyHeader, formatNumber],

    data() {
        return {
            model: {
                dateFrom: null,
                dateTo: null,
                reportType: reportTypes[0],
                manager: null,
            },

            filteredItems: [],
            generalArpcData: null,

            filteredMonths: [],
            filteredFields: [],
            isGenerateBtnDisabled: false
        }
    },

    computed: {

        reportTypes() {
            return reportTypes;
        },

        isAccountManagerReport() {
            return this.model.reportType.key === ReportType.ACCOUNT_MANAGER;
        },

        managers() {
            return this.isAccountManagerReport ? this.$refs['select-account-managers'].filteredUsers : this.$refs['select-sales-managers'].filteredUsers;
        }
    },

    watch: {
        'model.reportType'() {
            this.model.manager = null;
        },
    },

    methods: {
        /**
         * Set the default date properties.
         *
         * @return { void }
         */
        setDefaultDate() {
            let [year, monthIndex] = moment().format('YYYY M').split(' ');
            year = Number(year);
            monthIndex = Number(monthIndex - 1);

            const monthPicker = this.$refs.monthPickerInput.$refs.monthPicker;
            monthPicker.firstRangeMonthIndex = monthIndex;
            monthPicker.firstSelectedYear = year;
            monthPicker.selectMonthRange(monthIndex, true);
        },

        /**
         * Set the filtered months property.
         *
         * @return { void }
         */
        setFilteredMonths() {
            if (!this.model.dateFrom || !this.model.dateTo) {
                this.filteredMonths = [];
            }

            this.filteredMonths = this.getMonths(this.model.dateFrom, this.model.dateTo, 'YYYY-MM / MMMM');
        },

        /**
         * Set the filtered fields property.
         *
         * @return { void }
         */
        setFilteredFields() {
            const result = [
                { key: 'manager', label: this.isAccountManagerReport ? 'Account Manager' : 'Bizdev', sortable: true }
            ];

            this.filteredMonths.forEach(month => {
                const columns = potentialColumns.map(column => {
                    return { key: `${month.key}_${column.key}`, label: column.label, sortable: column.sortable }
                });

                result.push(...columns)
            });

            this.filteredFields = [
                ...result,
                { key: 'empty_end', label: '', class: 'empty-top last-column' },
            ];
        },

        /**
         * Return an array of months.
         *
         * @param { moment.Moment } from
         * @param { moment.Moment } to
         * @param { string } labelFormat
         *
         * @return { { key: string, label: string }[] }
         */
        getMonths(from, to, labelFormat) {
            const months = [];
            const current = from.clone();

            while (current.isSameOrBefore(to, 'month')) {
                months.push({ key: current.format('YYYY-MM'), label: current.format(labelFormat) });
                current.add(1, 'month');
            }

            return months;
        },

        /**
         * Return an object of default filtered items.
         *
         * @return { { [key: number]: Object<string, 0> } }
         */
        getDefaultFilteredItems() {
            const values = Object.fromEntries(this.filteredFields.map(field => [field.key, 0]));

            if (this.model.manager) {
                return { [this.model.manager.id]: { ...values, manager: this.model.manager.name } };
            }

            return Object.fromEntries(this.managers.map(manager => {
                return [manager.id, { ...values, manager: manager.name }]
            }));
        },

        /**
         * @typedef { Object<string, number> } DateMonth
         * @property { number } rangeFrom
         * @property { number } rangeFromYear
         * @property { number } rangeTo
         * @property { number } rangeToYear
         */
        /**
         * Handle change event to set the date properties.
         *
         * @param { DateMonth|null } date
         *
         * @return { void }
         */
        handleChangeDate(date) {
            if (!date) {
                return;
            }

            this.model.dateFrom = moment(`${date.rangeFromYear}-${date.rangeFrom + 1}`, 'YYYY-MM').startOf('month');
            this.model.dateTo = moment(`${date.rangeToYear}-${date.rangeTo + 1}`, 'YYYY-MM').endOf('month');

            this.isGenerateBtnDisabled = !date.rangeToYear;

        },

        /**
         * Handle click event to fetch and set the filtered ARPC data.
         *
         * @return { void }
         */
        handleFilteredArpc() {
            this.$root.countRequests++;

            const managerId = this.model.manager?.id ?? 0;
            const managerColumn = this.model.reportType.key === ReportType.ACCOUNT_MANAGER ? 'dspAccountManager' : 'dspSalesManager';
            const managerIdColumn = `${managerColumn}Id`;

            const dto = new StatisticFiltersDTO();
            dto.dateFrom = this.model.dateFrom.format('YYYY-MM-DD');
            dto.dateTo = this.model.dateTo.format('YYYY-MM-DD');
            dto.perPage = 100_000;
            dto.orderField = 'dateMonth';
            dto.addFilter('potential', '!=', 'null');
            dto.addFilter('dspSpend', '>', 0);
            dto.columns = ['dateMonth', 'potential', 'dspSpend', 'uniqueCompaniesCount', managerColumn, managerIdColumn];

            if (this.model.reportType.key && this.model.manager !== null) {
                const operator = managerId !== 0 ? '=' : '!=';
                dto.addFilter(managerIdColumn, operator, managerId);
            }

            const promise = statisticService.getStatisticData(dto);
            promise.then(response => {

                const data = response.data.data.map(record => ({
                    dateMonth: record.dateMonth,
                    potential: record.potential,
                    managerId: Number(record[managerIdColumn]),
                    managerName: record[managerColumn],
                    averageRevenue: Number((record.dspSpend / Number(record.uniqueCompaniesCount)).toFixed(2))
                }));

                this.setFilteredMonths();
                this.setFilteredFields();

                const result = this.getDefaultFilteredItems();
                data.forEach(record => {
                    if (!Object.prototype.hasOwnProperty.call(result, record.managerId)) {
                        return;
                    }

                    const key = `${record.dateMonth}_${record.potential}`;
                    result[record.managerId][key] = record.averageRevenue;
                });

                this.filteredItems = Object.values(result);
            });
            promise.finally(() => this.$root.countRequests--);
        },

        getCellClass(value, key) {
            if (!this.generalArpcData) return '';

            const overall = this.generalArpcData[key];

            if (typeof overall === 'number' && typeof value === 'number' && value >= overall) {
                return 'text-success';
            }

            return '';
        },
    },

    mounted() {
        this.setDefaultDate();
    }
}
</script>

<style lang="scss" scoped>
@use "@/sass/views/finance/financial-report/financial-report-all-arpc" as *;
</style>
