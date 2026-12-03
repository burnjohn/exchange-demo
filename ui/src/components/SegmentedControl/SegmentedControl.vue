<template>
    <div class="seg" role="group" :aria-label="label">
        <template v-for="option in options">
            <a
                v-if="option.href"
                :key="option.value"
                :href="option.href"
                class="seg__item"
                :class="{ 'seg__item--on': option.value === value }"
                :aria-current="option.value === value ? 'page' : null"
                @click="onLink($event, option)"
                >{{ option.label }}<span v-if="option.count !== undefined" class="seg__count num">{{ option.count }}</span></a
            >
            <button
                v-else
                :key="option.value"
                type="button"
                class="seg__item"
                :class="{ 'seg__item--on': option.value === value }"
                :aria-pressed="option.value === value ? 'true' : 'false'"
                @click="pick(option)"
            >
                {{ option.label }}<span v-if="option.count !== undefined" class="seg__count num">{{ option.count }}</span>
            </button>
        </template>
    </div>
</template>

<script setup>
// Segmented control (redesign AC-35): a group of real buttons with aria-pressed, or of links with aria-current
// when each option is a page (persona switch, Totals / By period). Controlled: `value` in, `change` out.
const props = defineProps({
    /** [{ value, label, href?, count? }]: a count shows beside the label (What changed: kinds). */
    options: { type: Array, required: true },
    value: { type: [String, Number], default: null },
    /** Accessible name of the group, e.g. "Report type". */
    label: { type: String, required: true },
    /** Links: emit `change` and let the screen route (no page load), instead of following the href. */
    routed: { type: Boolean, default: false },
});

const emit = defineEmits(['change']);

function pick(option) {
    if (option.value !== props.value) emit('change', option.value);
}

function onLink(event, option) {
    if (!props.routed) return;
    event.preventDefault();
    pick(option);
}
</script>

<style scoped>
.seg {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    padding: 3px;
    background: var(--color-surface-seg);
    border-radius: var(--radius-track);
}

.seg__item {
    display: inline-flex;
    align-items: center;
    min-height: var(--layout-seg-height);
    padding: 0 var(--space-7);
    border: 0;
    border-radius: var(--radius-seg);
    background: transparent;
    font-size: var(--size-base);
    color: var(--color-ink-soft);
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
}

.seg__item:hover {
    color: var(--color-ink);
}

.seg__count {
    margin-left: var(--space-3);
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
}

.seg__item--on {
    background: var(--color-surface);
    color: var(--color-ink);
    font-weight: var(--weight-semibold);
    box-shadow: 0 0 0 1px var(--color-line-seg);
}
</style>
