<template>
    <div class="dt">
        <!-- Own scroll box: a pivot of ~90 columns scrolls here, the first column stays in view (redesign S6). -->
        <div class="dt__box" tabindex="0" role="region" :aria-label="caption">
            <table class="dt__table">
                <caption class="sr-only">{{ caption }}</caption>
                <thead>
                    <tr v-if="groups.length" class="dt__groups">
                        <th
                            v-for="(group, i) in groups"
                            :key="`g${i}`"
                            :colspan="group.colspan"
                            scope="colgroup"
                            class="dt__group"
                            :class="{ 'dt__sticky': i === 0 && stickyFirst, 'dt__group--named': group.label }"
                        >
                            {{ group.label }}
                        </th>
                    </tr>
                    <tr>
                        <th
                            v-for="(field, i) in fields"
                            :key="field.key"
                            scope="col"
                            class="dt__th"
                            :class="{ 'dt__sticky': i === 0, 'dt__num': !isDimension(field) }"
                            :aria-sort="ariaSort(field)"
                        >
                            <button v-if="field.sortable !== false" type="button" class="dt__sort" @click="sortOn(field)">
                                {{ field.label }}
                                <span class="dt__arrow" aria-hidden="true">{{ arrow(field) }}</span>
                            </button>
                            <span v-else>{{ field.label }}</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="(item, r) in sorted" :key="r" class="dt__tr" :class="{ 'dt__tr--hl': rowClass && rowClass(item) }">
                        <component
                            :is="i === 0 ? 'th' : 'td'"
                            v-for="(field, i) in fields"
                            :key="field.key"
                            :scope="i === 0 ? 'row' : null"
                            class="dt__td"
                            :class="[cellClasses(item[field.key], field), { 'dt__sticky': i === 0 }]"
                        >
                            {{ show(item[field.key]) }}
                        </component>
                    </tr>
                </tbody>
                <tfoot v-if="!noFooter && items.length">
                    <tr class="dt__total">
                        <component
                            :is="i === 0 ? 'th' : 'td'"
                            v-for="(field, i) in fields"
                            :key="field.key"
                            :scope="i === 0 ? 'row' : null"
                            class="dt__td"
                            :class="{ 'dt__sticky': i === 0, 'dt__num': !isDimension(field) }"
                        >
                            {{ i === 0 && !hasValue(totals[field.key]) ? 'Total' : show(totals[field.key]) }}
                        </component>
                    </tr>
                </tfoot>
            </table>
        </div>
    </div>
</template>

<script setup>
// Kit data table of the S6 reports (Financial overview, Profit by, ARPC): pivoted period columns under a group
// header row, a Total row, a sticky first column, sorting by any column, percent cells coloured by sign. The
// numbers come in as they are; the table only formats them (two decimals, thousands separators).
import { computed, ref, watch } from 'vue';
import { formatCell } from '../../reports/format.js';

const props = defineProps({
    /** [{ key, label, sortable?, tdClass?, sortDirection? }] in display order. */
    fields: { type: Array, required: true },
    items: { type: Array, required: true },
    totals: { type: Object, default: () => ({}) },
    /** Group header row: [{ label, colspan }]. */
    topHeaders: { type: Array, default: () => [] },
    noFooter: { type: Boolean, default: false },
    /** Truthy for a highlighted row (new companies). */
    rowClass: { type: Function, default: null },
    /** (value, key) => 'text-success' marks a value that is good (ARPC at or above the general one). */
    cellClass: { type: Function, default: null },
    /** Keys sorted as dates or as priorities instead of as numbers. */
    sorting: { type: Object, default: () => ({ dates: [], priority: [] }) },
    sortBy: { type: String, default: null },
    sortDesc: { type: Boolean, default: false },
    emptyValue: { type: String, default: '' },
    caption: { type: String, default: 'Report table' },
});

const by = ref(props.sortBy);
const desc = ref(props.sortDesc);
watch(() => [props.sortBy, props.sortDesc], ([nextBy, nextDesc]) => {
    by.value = nextBy;
    desc.value = nextDesc;
});

const groups = computed(() => props.topHeaders.filter((h) => h.colspan > 0));
const stickyFirst = computed(() => groups.value.length > 0 && groups.value[0].colspan === 1);

const DIMENSION = /-field$/;
const isDimension = (field) => DIMENSION.test(field.tdClass || '') || field.key === 'manager';
const isPercent = (key) => String(key).includes('percent');

const PRIORITY_ORDER = ['null', 'low', 'medium', 'high'];

function time(value) {
    if (value === null || value === undefined || value === '' || value === '-') return null;
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? null : parsed;
}

function compare(a, b, key) {
    if (props.sorting.dates && props.sorting.dates.includes(key)) {
        const x = time(a[key]);
        const y = time(b[key]);
        return x === y ? 0 : x === null ? -1 : y === null ? 1 : x - y;
    }
    if (props.sorting.priority && props.sorting.priority.includes(key)) {
        return PRIORITY_ORDER.indexOf(a[key]) - PRIORITY_ORDER.indexOf(b[key]);
    }
    const x = a[key] ?? 0;
    const y = b[key] ?? 0;
    if (typeof x === 'string' || typeof y === 'string') return String(x).localeCompare(String(y));
    return x === y ? 0 : x > y ? 1 : -1;
}

// A copy: the items keep their own order for whoever else reads them.
const sorted = computed(() => {
    if (!by.value) return props.items;
    const key = by.value;
    const sign = desc.value ? -1 : 1;
    return [...props.items].sort((a, b) => sign * compare(a, b, key));
});

function sortOn(field) {
    if (by.value === field.key) {
        desc.value = !desc.value;
    } else {
        by.value = field.key;
        desc.value = field.sortDirection === 'desc';
    }
}

const arrow = (field) => (by.value === field.key ? (desc.value ? '↓' : '↑') : '');
const ariaSort = (field) => (by.value === field.key ? (desc.value ? 'descending' : 'ascending') : null);

const hasValue = (value) => !(value === null || value === undefined || value === '');
const show = (value) => (hasValue(value) ? formatCell(value) : props.emptyValue);

function cellClasses(value, field) {
    const classes = [];
    if (!isDimension(field)) classes.push('dt__num');
    if (isPercent(field.key) && typeof value === 'number') {
        if (value < 0) classes.push('dt__neg');
        if (value > 0) classes.push('dt__pos');
    }
    if (props.cellClass && props.cellClass(value, field.key)) classes.push('dt__good');
    return classes;
}
</script>

<style scoped>
.dt {
    min-width: 0;
}

.dt__box {
    max-height: 72vh;
    overflow: auto;
    border-radius: var(--radius-card);
    background: var(--color-surface);
}

.dt__table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: var(--size-base);
    font-variant-numeric: var(--font-numeric);
}

thead th {
    position: sticky;
    z-index: 2;
    background: var(--color-surface);
}

.dt__groups th {
    top: 0;
}

.dt__group {
    padding: var(--space-7) var(--space-8) var(--space-3);
    border-bottom: 1px solid var(--color-line);
    font-size: var(--size-sm-plus);
    font-weight: var(--weight-semibold);
    color: var(--color-ink);
    text-align: center;
    white-space: nowrap;
}

.dt__group--named {
    border-left: 1px solid var(--color-line);
}

.dt__th {
    top: 0;
    padding: var(--space-6) var(--space-8);
    border-bottom: 1px solid var(--color-line-strong);
    font-size: var(--size-sm-plus);
    font-weight: var(--weight-medium);
    color: var(--color-secondary);
    text-align: left;
    white-space: nowrap;
    vertical-align: bottom;
}

.dt__groups + tr .dt__th {
    top: 41px;
}

.dt__sort {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
}

.dt__sort:hover {
    color: var(--color-ink);
}

.dt__arrow {
    min-width: 10px;
    color: var(--color-ink);
}

.dt__td {
    height: 52px;
    padding: var(--space-6) var(--space-8);
    border-bottom: 1px solid var(--color-line);
    background: var(--color-surface);
    font-weight: var(--weight-regular);
    color: var(--color-ink);
    text-align: left;
    white-space: nowrap;
}

.dt__tr:hover .dt__td {
    background: var(--color-surface-hover);
}

.dt__tr--hl .dt__td {
    background: var(--color-highlight-row);
}

.dt__num {
    text-align: right;
}

.dt__th.dt__num .dt__sort {
    flex-direction: row-reverse;
}

.dt__sticky {
    position: sticky;
    left: 0;
    z-index: 1;
    max-width: 280px;
    overflow: hidden;
    text-overflow: ellipsis;
    box-shadow: inset -1px 0 0 var(--color-line);
}

thead .dt__sticky {
    z-index: 3;
}

.dt__neg {
    color: var(--color-loss);
}

.dt__pos,
.dt__good {
    color: var(--color-gain);
}

.dt__good {
    font-weight: var(--weight-semibold);
}

.dt__total .dt__td {
    position: sticky;
    bottom: 0;
    border-bottom: 0;
    border-top: 1px solid var(--color-line-strong);
    background: var(--color-surface-muted);
    font-weight: var(--weight-bold);
}

.dt__total .dt__sticky {
    z-index: 2;
}
</style>
