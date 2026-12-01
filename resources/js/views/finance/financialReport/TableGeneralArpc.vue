<template>
    <div class="box-shadow p-20 m-b-20px bg-white">
        <div>
            <h3 v-if="title" class="inline-block m-b-20px">{{ title }}</h3>
            <tooltip v-if="tooltipContent" class="inline-block" :content="tooltipContent"/>
        </div>
        <vue-perfect-scrollbar class="p-b-15">
            <b-table
                class="m-b-0px table-general-arpc"
                hover
                :fields="fields"
                :items="items"
            >
                <template #thead-top>
                    <b-tr>
                        <b-th :colspan="1" class="empty-top first-column" />
                        <b-th
                            v-for="month in months"
                            :key="month.key"
                            :colspan="3"
                            class="text-center month-column"
                        >
                            {{ month.label }}
                        </b-th>
                        <b-th :colspan="1" class="empty-top last-column" />
                    </b-tr>
                </template>
            </b-table>
        </vue-perfect-scrollbar>
    </div>
</template>

<script>
import formatNumber from "@/js/mixins/formatNumber";
import moment from "moment";
import VuePerfectScrollbar from "vue-perfect-scrollbar";
import StatisticFiltersDTO from "@/js/lib/dto/StatisticFiltersDTO";
import StatisticService from "@/js/lib/services/StatisticService";
import { potentialColumns, ReportType } from "@/js/lib/finance/arpc";
const statisticService = new StatisticService();

export default {
    name: "TableGeneralArpc",
    mixins: [
        formatNumber,
    ],
    components: { VuePerfectScrollbar },
    props: {
        reportType: Object,
        title: {
            type: String,
            default: null
        },
        tooltipContent: {
            type: String,
            default: null
        }
    },

    data() {
        return {
            months: [],
            fields: [],
            items: []
        };
    },

    computed: {
        generalDateRange() {
            return {
                from: moment().startOf("year"),
                to: moment().subtract(1, "month").endOf("month")
            };
        }
    },

    methods: {
        getMonths(from, to, labelFormat) {
            const months = [];
            const current = from.clone();

            while (current.isSameOrBefore(to, "month")) {
                months.push({
                    key: current.format("YYYY-MM"),
                    label: current.format(labelFormat)
                });
                current.add(1, "month");
            }

            return months;
        },

        setMonths() {
            this.months = this.getMonths(
                this.generalDateRange.from,
                this.generalDateRange.to,
                "YYYY-MM / MMMM"
            );
        },

        setFields() {
            const result = [];

            this.months.forEach(month => {
                const columns = potentialColumns.map(column => ({
                    key: `${month.key}_${column.key}`,
                    label: column.label,
                    sortable: false,
                    formatter: (v) => v ? this.formatNumber(v) : v
                }));

                result.push(...columns);
            });

            this.fields = [
                { key: "empty_start", label: "" },
                ...result,
                { key: "empty_end", label: "" }
            ];
        },

        fetchData() {
            const dto = new StatisticFiltersDTO();

            dto.dateFrom = this.generalDateRange.from.format("YYYY-MM-DD");
            dto.dateTo = this.generalDateRange.to.format("YYYY-MM-DD");

            dto.perPage = 100000;
            dto.orderField = "dateMonth";

            dto.addFilter("potential", "!=", "null");
            dto.addFilter("dspSpend", ">", 0);

            dto.columns = [
                "dateMonth",
                "potential",
                "dspSpend",
                "uniqueCompaniesCount"
            ];

            const managerColumn =
                this.reportType.key === ReportType.ACCOUNT_MANAGER
                    ? "dspAccountManager"
                    : "dspSalesManager";

            const managerIdColumn = `${managerColumn}Id`;

            dto.columns.push(managerColumn, managerIdColumn);

            statisticService.getStatisticData(dto).then(response => {
                // подготовим данные и сразу отбросим пустые приоритеты
                const data = response.data.data
                    .filter(record => record.potential && record.potential.trim() !== "")
                    .map(record => ({
                        dateMonth: record.dateMonth,
                        potential: record.potential,
                        dspSpend: Number(record.dspSpend),
                        companies: Number(record.uniqueCompaniesCount)
                    }));

                // агрегируем по месяц + приоритет
                const temp = {};
                data.forEach(record => {
                    const key = `${record.dateMonth}_${record.potential}`;
                    if (!temp[key]) temp[key] = { spend: 0, companies: 0 };
                    temp[key].spend += record.dspSpend;
                    temp[key].companies += record.companies;
                });

                // считаем ARPC
                const row = { empty_start: "", empty_end: "" };
                Object.keys(temp).forEach(key => {
                    const { spend, companies } = temp[key];
                    row[key] = companies ? Number((spend / companies).toFixed(2)) : 0;
                });

                this.items = [row];
                this.$emit("loaded", row);
            });
        }
    },

    mounted() {
        this.setMonths();
        this.setFields();
        this.fetchData();
    }
};
</script>
<style lang="scss" scoped>
@use "@/sass/views/finance/financial-report/table-general-arpc" as *;
</style>
