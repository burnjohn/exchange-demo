<script setup>
import { computed, ref, watch } from 'vue';
import VuePerfectScrollbar from 'vue-perfect-scrollbar';
import { runReport } from '@/api';
import Tooltip from './Tooltip.vue';
import { generalArpcRow, generalFields, generalRequest, monthsBetween } from '@/reports/arpc';
import { formatNumber } from '@/reports/format';

const props = defineProps({ type: { type: String, default: 'account_manager' } });
const emit = defineEmits(['loaded']);

const request = computed(() => generalRequest(props.type));
const months = computed(() => (request.value ? monthsBetween(request.value.dateFrom.slice(0, 7), request.value.dateTo.slice(0, 7)) : []));
const fields = computed(() => generalFields(months.value).map((field) => ({ ...field, formatter: field.key.startsWith('empty') ? undefined : (v) => (v ? formatNumber(v) : v) })));
const items = ref([]);

watch(request, async (value) => {
    if (!value) {
        items.value = [];
        return;
    }
    try {
        const page = await runReport('arpc', value);
        const row = { empty_start: '', empty_end: '', ...generalArpcRow(page.data ?? []) };
        items.value = [row];
        emit('loaded', row);
    } catch {
        items.value = [];
    }
}, { immediate: true });
</script>

<template>
    <div class="box-shadow p-20 m-b-20px bg-white">
        <div>
            <h3 class="inline-block m-b-20px">General ARPC</h3>
            <Tooltip class="inline-block" content="Average revenue per company within a priority" />
        </div>
        <VuePerfectScrollbar class="p-b-15">
            <b-table class="m-b-0px table-general-arpc" hover :fields="fields" :items="items">
                <template #thead-top>
                    <b-tr>
                        <b-th :colspan="1" class="empty-top first-column" />
                        <b-th v-for="month in months" :key="month.key" :colspan="3" class="text-center month-column">{{ month.label }}</b-th>
                        <b-th :colspan="1" class="empty-top last-column" />
                    </b-tr>
                </template>
            </b-table>
        </VuePerfectScrollbar>
    </div>
</template>
