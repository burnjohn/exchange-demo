<template>
    <div class="scroll" tabindex="0" role="region" :aria-label="`${label}, table`">
        <table class="table">
            <caption class="sr-only">{{ label }}</caption>
            <thead>
                <tr>
                    <th v-for="(column, c) in columns" :key="c" scope="col" :class="{ 'table__first': c === 0 }">{{ column }}</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(row, r) in rows" :key="r">
                    <th scope="row" class="table__first">{{ row[0] }}</th>
                    <td v-for="(cell, c) in row.slice(1)" :key="c" class="num">{{ cell }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<script setup>
// The numbers of a chart as a plain table ("Show as table", traffic spec AC-25): the same cells as text, no bars or
// colour. The first column heads each row. It scrolls sideways inside its own box, so a wide table never widens the page.
defineProps({
    /** Accessible name: what the table holds, e.g. "Where the traffic goes". */
    label: { type: String, required: true },
    columns: { type: Array, required: true },
    /** Rows of strings; the first cell of a row is its heading. */
    rows: { type: Array, required: true },
});
</script>

<style scoped>
.scroll {
    overflow-x: auto;
}

.table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--size-base);
}

.table th,
.table td {
    padding: var(--space-4) var(--space-6);
    border-top: 1px solid var(--color-line);
    text-align: right;
    white-space: nowrap;
}

.table thead th {
    border-top: 0;
    font-size: var(--size-sm-plus);
    font-weight: var(--weight-regular);
    color: var(--color-secondary);
}

.table .table__first {
    text-align: left;
    font-weight: var(--weight-semibold);
}

.table thead .table__first {
    font-weight: var(--weight-regular);
}
</style>
