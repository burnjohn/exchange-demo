<template>
    <label class="field">
        {{ label }}
        <select class="field__select" :value="selectedIndex" @change="onChange">
            <option v-for="(option, i) in options" :key="i" :value="i">{{ option.label }}</option>
        </select>
    </label>
</template>

<script setup>
// Labelled native select (redesign AC-35). Options keep their own value type (a manager id, null for "All
// managers"): the select works on indexes and emits the option's value. Controlled: `value` in, `change` out.
import { computed } from 'vue';

const props = defineProps({
    label: { type: String, required: true },
    /** [{ value, label }] */
    options: { type: Array, required: true },
    value: { type: [String, Number, Boolean], default: null },
});

const emit = defineEmits(['change']);

const selectedIndex = computed(() => Math.max(0, props.options.findIndex((o) => o.value === props.value)));

function onChange(event) {
    const option = props.options[Number(event.target.value)];
    if (option && option.value !== props.value) emit('change', option.value);
}
</script>

<style scoped>
.field {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.field__select {
    min-height: var(--layout-control-height);
    padding: 0 var(--space-6);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    font-size: var(--size-base);
    color: var(--color-ink);
}

.field__select:hover {
    border-color: var(--color-line-hover);
}
</style>
