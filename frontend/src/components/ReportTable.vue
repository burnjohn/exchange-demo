<script setup>
import { computed, ref, watch } from 'vue';
import VuePerfectScrollbar from 'vue-perfect-scrollbar';
import { formatCell } from '@/reports/format';

const props = defineProps({
    fields: { type: Array, required: true },
    items: { type: Array, required: true },
    totals: { type: Object, default: () => ({}) },
    topHeaders: { type: Array, default: () => [] },
    noFooter: { type: Boolean, default: false },
    rowClass: { type: Function, default: null },
    cellClass: { type: Function, default: null },
    sorting: { type: Object, default: () => ({ dates: [], priority: [] }) },
    sortBy: { type: String, default: null },
    sortDesc: { type: Boolean, default: false },
    emptyValue: { type: String, default: '' },
    tableClass: { type: String, default: 'finance-report-table' },
});

const by = ref(props.sortBy);
const desc = ref(props.sortDesc);
watch(() => [props.sortBy, props.sortDesc], ([nextBy, nextDesc]) => { by.value = nextBy; desc.value = nextDesc; });

const PRIORITY_ORDER = ['null', 'low', 'medium', 'high'];

function time(value) {
    if (value === null || value === undefined || value === '' || value === '-') return null;
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? null : parsed;
}

// bootstrap-vue applies the sort direction itself, so the comparators return the ascending order only.
function compare(a, b, key) {
    if (props.sorting.dates?.includes(key)) {
        const x = time(a[key]);
        const y = time(b[key]);
        return x === y ? 0 : x === null ? -1 : y === null ? 1 : x - y;
    }
    if (props.sorting.priority?.includes(key)) {
        return PRIORITY_ORDER.indexOf(a[key]) - PRIORITY_ORDER.indexOf(b[key]);
    }
    const x = a[key] ?? 0;
    const y = b[key] ?? 0;
    return x === y ? 0 : x > y ? 1 : -1;
}

/** Dimension columns stay in view while the periods scroll: each one is offset by the widths before it. */
const stickyStyle = computed(() => {
    const style = {};
    const widths = [];
    props.fields.filter((field) => field.tdClass?.endsWith('-field')).forEach((field) => {
        style[`--${field.tdClass}-left`] = widths.length ? `calc(${widths.join(' + ')})` : '0px';
        widths.push(`var(--${field.tdClass}-width)`);
    });
    return style;
});

const show = (value, key) => {
    if (value === null || value === undefined || value === '') return props.emptyValue;
    return formatCell(value);
};
const percentClass = (item, key) => (String(key).includes('percent') ? { 'table-text-red': item.value < 0, 'table-text-green': item.value > 0 } : {});
</script>

<template>
    <div class="table-wrap portlet-body">
        <div class="table-scrollable">
            <VuePerfectScrollbar>
                <b-table
                    hover
                    :fields="fields"
                    :items="items"
                    :class="[tableClass, 'b-table']"
                    :sort-by="by"
                    :sort-desc="desc"
                    :sort-compare="compare"
                    :foot-clone="!noFooter"
                    no-footer-sorting
                    :tbody-tr-class="rowClass ? (item, type) => (type === 'row' ? rowClass(item) : '') : undefined"
                    :style="stickyStyle"
                    @update:sortBy="by = $event"
                    @update:sortDesc="desc = $event"
                >
                    <template v-if="topHeaders.length" #thead-top>
                        <b-tr>
                            <b-th v-for="(header, index) in topHeaders.filter((h) => h.colspan > 0)" :key="index" :colspan="header.colspan" :class="header.cls">{{ header.label || '\u00a0' }}</b-th>
                        </b-tr>
                    </template>
                    <template #cell()="data">
                        <span :class="[percentClass(data, data.field.key), cellClass ? cellClass(data.value, data.field.key) : '']">{{ show(data.item[data.field.key], data.field.key) }}</span>
                    </template>
                    <template v-if="!noFooter" #foot()="row">{{ show(totals[row.column], row.column) }}</template>
                </b-table>
            </VuePerfectScrollbar>
        </div>
    </div>
</template>
