<template>
    <div class="form-group">
        <span v-if="title" class="help-block">{{title}}</span>
        <div class="multiselect">
            <div class="multiselect__select" @click="toggleDatePicker"></div>

            <div :class="{ 'has-error' : localErrors.has(name) }" class="input-wrap">

                <v-md-date-range-picker
                    ref="md-date-range-picker"
                    :start-date="dateStart"
                    :end-date="dateEnd"
                    :presets="ranges"
                    @change="dateChange($event)"
                    :opens="opens || 'right'"
                    class="with-icon-calendar ml-auto"
                    :auto-apply="autoApply"
                    show-custom-range-label
                    show-year-select
                    min-year="2020"
                    :max-year="maxYear"
                    :show-activator-bar="false"
                >

                    <template #input>
                        <CustomActivator :value="value_"
                                         :errorsBag="errorsBag"
                                         ref="defaultActivator"
                                         name="dateEnd"
                                         readonly/>
                    </template>
                </v-md-date-range-picker>
                <icon v-if="showIcon" name="faCalendarO" size="28" color="inherit" class="calendar-icon" @click="toggleDatePicker()" />
                <div v-show="localErrors.has(name)" class="help-text">{{ localErrors.first(name) }}</div>
            </div>

        </div>

    </div>
</template>

<script>
    import VMdDateRangePicker from "@/design/vendor/v-md-date-range-picker/components/Picker.vue";
    import moment from "moment";
    import CustomActivator from "@/components/DatePicker/CustomActivator.vue";

    export default {
        name: 'DateSelect',

        components: {CustomActivator, VMdDateRangePicker},

        props: {
            maxDate: '',
            presets:{},
            errorsBag: {
                default: () => ({
                    has: () => false,
                    first: () => false,
                }),
                type: Object,

            },
            'dateStart': {},
            'dateEnd': {},
            'name': {},
            'value': {},
            'opens': {},
            autoApply: true,
            presetsWithoutToday: false,
            presetsLongMonthlyRanges: false,
            showIcon: false,
            dateFormat: {
                type: String,
                default: 'YYYY-MM-DD'
            },
            title: {
                type: String
            }
        },

        data: function () {
            return {
                localErrors: this.errorsBag,
                value_: this.value,
                rightYear: null,
                leftYear: null
            };
        },
        computed: {
            ranges() {
                const lastYear = Math.max(this.rightYear, this.leftYear);

                return [
                    {
                        label: 'Today',
                        range: [moment(), moment()]
                    },
                    {
                        label: 'Yesterday',
                        range: [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
                    },
                    {
                        label: 'Last 7 Days',
                        range: [moment().subtract(7, 'days'), moment().subtract(1, 'days')],
                    },
                    {
                        label: 'Last 30 Days',
                        range: [moment().subtract(30, 'days'), moment().subtract(1, 'days')]
                    },
                    {
                        label: 'This Month',
                        range: [moment().startOf('month'), moment().endOf('month')]
                    },
                    {
                        label: 'Last Month',
                        range: [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')]
                    },
                    {
                        label: 'First Quarter ' + lastYear,
                        range: [moment().year(lastYear).startOf('year').startOf('month'), moment().year(lastYear).startOf('year').add(2, 'months').endOf('month')]
                    },
                    {
                        label: 'Second Quarter ' + lastYear,
                        range: [moment().year(lastYear).startOf('year').add(3, 'months').startOf('month'), moment().year(lastYear).startOf('year').add(5, 'months').endOf('month')]
                    },
                    {
                        label: 'Third Quarter ' + lastYear,
                        range: [moment().year(lastYear).startOf('year').add(6, 'months').startOf('month'), moment().year(lastYear).startOf('year').add(8, 'months').endOf('month')]
                    },
                    {
                        label: 'Fourth Quarter ' + lastYear,
                        range: [moment().year(lastYear).startOf('year').add(9, 'months').startOf('month'), moment().year(lastYear).startOf('year').add(11, 'months').endOf('month')]
                    },
                    {
                        label: 'This Year',
                        range: [moment().startOf('year').startOf('month'), moment().endOf('year').endOf('month')]
                    },
                    {
                        label: 'Last Year',
                        range: [moment().subtract(1, 'year').startOf('year').startOf('month'), moment().subtract(1, 'year').endOf('year').endOf('month')]
                    }
                ]
            },
            localDateStart: {
                get() {
                    return this.dateStart;
                },
                set(value) {
                    this.$emit('update:dateStart', value);
                }
            },
            localDateEnd: {
                get() {
                    return this.dateEnd;
                },
                set(value) {
                    this.$emit('update:dateEnd', value);
                }
            },
            maxYear() {
                return moment().year().toString();
            }
        },

        created: function () {
            this.refresh();
        },
        mounted() {
            this.formatYearSelectStyle();
            this.interval = setInterval(this.findSelectedYears, 1000);
            this.shiftCalendarOnOneMonthLeft();
        },
        beforeDestroy() {
            this.clearFindSelectedYearsInterval();
        },
        beforeUnmount() {
            this.clearFindSelectedYearsInterval();
        },
        watch: {
            value: function () {
                this.value_ = this.value;
            },
            localDateStart() {
                this.shiftCalendarOnOneMonthLeft();
                this.refresh();
            },
            localDateEnd() {
                this.refresh();
            },
        },
        methods: {
            clearFindSelectedYearsInterval() {
                clearInterval(this.interval);
            },
            shiftCalendarOnOneMonthLeft() {
                if (this.$refs["md-date-range-picker"].leftCalendarMonth_?.month() != moment().month()) {
                    return;
                }
                if (moment(this.localDateEnd).month() == moment().month()) {
                    this.$refs['md-date-range-picker'].clickPrevMonth();
                }
            },
            findSelectedYears() {
                this.rightYear = this.$refs["md-date-range-picker"].rightCalendarMonth_?.year();
                this.leftYear = this.$refs["md-date-range-picker"].leftCalendarMonth_?.year();
            },
            formatYearSelectStyle() {
                // we need change <select> for year - decrease height
                const selectElements = document.querySelectorAll('.yearselect');
                selectElements.forEach(select => {
                    select.addEventListener('focus', function() {
                        this.size = 10;
                    });

                    select.addEventListener('blur', function() {
                        this.size = 1;
                    });

                    select.addEventListener('change', function() {
                        this.size = 1;
                        this.blur();
                    });
                });
            },
            refresh() {
                this.localErrors = this.errorsBag || this.errors;
                this.value_ = this.value;
                this.value_ = this.getRangeLabel(this.localDateStart, this.localDateEnd);
            },
            getRangeLabel(from, to) {
                const range = this.ranges.find(i => i.range[0].format('YYYY-MM-DD') === from && i.range[1].format('YYYY-MM-DD') === to);
                const customRange = moment(from).format(this.dateFormat) + ' - ' + moment(to).format(this.dateFormat);

                return range ? range.label : customRange;
            },
            toggleDatePicker() {
                this.$refs["md-date-range-picker"].togglePicker();
            },
            dateChange(dateRange) {
                this.localDateStart = dateRange[0].format('YYYY-MM-DD');
                this.localDateEnd = dateRange[1].format('YYYY-MM-DD');
                this.value_ = this.getRangeLabel(dateRange[0].format('YYYY-MM-DD'), dateRange[1].format('YYYY-MM-DD'));

                if(this.maxDate){
                    if(
                        moment(this.maxDate).isBefore(dateRange[1].format('YYYY-MM-DD')) ||
                        moment(this.maxDate).isBefore(dateRange[0].format('YYYY-MM-DD'))
                    ){
                       return;
                    } else {
                        this.$emit('change', {
                            dateStart: dateRange[0].format('YYYY-MM-DD'),
                            dateEnd: dateRange[1].format('YYYY-MM-DD'),
                            periodName: this.value_
                        });
                    }


                } else {
                    this.$emit('change', {
                        dateStart: dateRange[0].format('YYYY-MM-DD'),
                        dateEnd: dateRange[1].format('YYYY-MM-DD'),
                        periodName: this.value_
                    });
                }
            }
        },
    };
</script>


<style lang="scss" scoped>
    .help-block {
        color: black;
    }
    .multiselect__select {
        z-index: 2;
        &:before {
            content: none;
        }
    }
    :deep(.with-icon-calendar) {
        &.mdrp-root,
        .mdrp__activator,
        .activator-wrapper {
            width: 240px;
        }

        .activator-wrapper {
            .text-field {
                cursor: pointer;
                text-align: left;
                min-height: 34px;
                display: block;
                padding: 4px 30px 1px 9px;
                border-radius: 5px;
                border: 1px solid #cdcdcd;
                background: #fff;
                font-size: 14px !important;
                box-sizing: border-box;
                width: 240px;
                min-width: 240px;

                &:focus {
                    border-color: #4285f4;
                    outline: none;
                }
            }
            .bar {
                width: 240px;
            }
            & > label {
                display: none;
            }
            &:after {
                content: url(/img/chevron_down.svg);
                position: absolute;
                top: 5px;
                right: 10px;
            }
        }
        .multiselect__select {
            z-index: 2;
        }
        .multiselect {
            width: 240px;
        }
        .ranges {
            font-size: 12px;
            float: none;
            margin-top: 8px;
            text-align: left;
            max-height: 280px;
            overflow-y: auto;
            min-width: 160px;
        }
        .yearselect {
            max-height: 80px;
            margin-bottom: -87px;
            background-color: white;
            position: absolute;
            z-index: 1000;
            margin-left: 3px;
            margin-top: -2px;
        }

        @media (max-width:600px) {
            .dropdown-menu {
                width: 100%;
                margin-top: 15px;
            }
        }

        @media (max-width:400px) {
            .dropdown-menu {
                width: 90%;
                margin-right: 0;
            }
        }
    }

    :deep(table.calendar-table.calendar) {
        th {
            line-height: normal;
            padding-top: 0;
            padding-bottom: 0;
            height: 34px;
            .arrow-left.v-drp__css-icon {
                display: block;
                &:before {
                    top: 13px;
                }
            }
            .arrow-right.v-drp__css-icon {
                display: block;
                &:before {
                    top: 13px;
                }
            }
        }
    }

    :deep(.calendar-icon) {
        cursor: pointer;
    }

    :deep(.calendar-cell) {
        border: none !important;
        height: 34px !important;
    }
</style>
