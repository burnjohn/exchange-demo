<template>
    <span class="toggle-wrap">
        <label class="toggle">
            <input
                type="checkbox"
                class="toggle__input"
                :checked="checked"
                @change="emit('change', $event.target.checked)"
            />
            <span>{{ label }}</span>
        </label>
        <InfoTip v-if="tip" :label="label" :text="tip" />
    </span>
</template>

<script setup>
// On/off filter such as "Show loss-making" (redesign AC-35): a real checkbox with its label, as on the canvas.
// Controlled: `checked` in, `change(boolean)` out.
import InfoTip from '../InfoTip/InfoTip.vue';

defineProps({
    checked: { type: Boolean, default: false },
    label: { type: String, required: true },
    /** What the switch does, in an info tooltip beside the label. */
    tip: { type: String, default: '' },
});

const emit = defineEmits(['change']);
</script>

<style scoped>
.toggle-wrap {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
}

.toggle {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    min-height: var(--layout-control-height);
    font-size: var(--size-base);
    color: var(--color-ink);
    cursor: pointer;
}

.toggle__input {
    width: 18px;
    height: 18px;
    margin: 0;
    accent-color: var(--color-ink);
    cursor: pointer;
}
</style>
