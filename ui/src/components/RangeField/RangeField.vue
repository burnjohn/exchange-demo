<template>
    <fieldset class="range">
        <legend class="range__label">{{ label }}<InfoTip v-if="tip" class="range__tip" :label="label" :text="tip" /></legend>
        <div class="range__inputs">
            <input
                class="range__input"
                :type="kind"
                :value="from"
                :max="to || null"
                :aria-label="`${label} from`"
                @change="emit('change', { from: $event.target.value, to })"
            />
            <span class="range__dash" aria-hidden="true">–</span>
            <input
                class="range__input"
                :type="kind"
                :value="to"
                :min="from || null"
                :aria-label="`${label} to`"
                @change="emit('change', { from, to: $event.target.value })"
            />
        </div>
    </fieldset>
</template>

<script setup>
// Date or month range of the S6 report filters: two native inputs (YYYY-MM-DD or YYYY-MM, the values the report
// configs keep in the URL). Controlled: `from`/`to` in, `change({ from, to })` out.
import InfoTip from '../InfoTip/InfoTip.vue';

defineProps({
    label: { type: String, required: true },
    /** What the range filters, in an info tooltip beside the label. */
    tip: { type: String, default: '' },
    /** 'date' (days) or 'month'. */
    kind: { type: String, default: 'date', validator: (v) => ['date', 'month'].includes(v) },
    from: { type: String, default: '' },
    to: { type: String, default: '' },
});

const emit = defineEmits(['change']);
</script>

<style scoped>
.range {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
}

.range__label {
    float: left;
    padding: 0;
    margin-bottom: var(--space-3);
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.range__tip {
    margin-left: var(--space-1);
}

.range__inputs {
    clear: both;
    display: flex;
    align-items: center;
    gap: var(--space-3);
}

.range__input {
    min-height: var(--layout-control-height);
    padding: 0 var(--space-5);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    font-size: var(--size-base);
    color: var(--color-ink);
}

.range__input:hover {
    border-color: var(--color-line-hover);
}

.range__dash {
    color: var(--color-secondary);
}
</style>
