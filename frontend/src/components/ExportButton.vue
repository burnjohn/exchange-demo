<script setup>
import { ref } from 'vue';
import { exportReport } from '@/api';

const props = defineProps({
    report: { type: String, required: true },
    buildRequest: { type: Function, required: true },
});

const loading = ref(false);
const open = ref(false);
const failed = ref('');

async function download(format) {
    if (loading.value) return;
    loading.value = true;
    open.value = false;
    failed.value = '';
    try {
        // The same request as the screen, so the file has the same rows and columns.
        const { blob, fileName } = await exportReport(props.report, props.buildRequest(), format);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        URL.revokeObjectURL(url);
    } catch (error) {
        failed.value = error?.apiError?.message ?? 'Export failed';
    } finally {
        loading.value = false;
    }
}
</script>

<template>
    <div class="btn-group export-button" :class="{ open }">
        <button type="button" class="btn blue btn-outline btn-left" :disabled="loading" @click="download('xlsx')">
            {{ loading ? 'Exporting…' : 'Export' }}
        </button>
        <button type="button" class="btn blue btn-outline btn-right dropdown-toggle" aria-label="Export formats" @click="open = !open">
            <span class="caret" />
        </button>
        <ul class="dropdown-menu dropdown-menu-right" role="menu">
            <li><a href="javascript:void(0)" @click="download('xlsx')">Excel</a></li>
            <li><a href="javascript:void(0)" @click="download('csv')">CSV</a></li>
        </ul>
        <span v-if="failed" class="text-danger m-l-15px" role="alert">{{ failed }}</span>
    </div>
</template>
