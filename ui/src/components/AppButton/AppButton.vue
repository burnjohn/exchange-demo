<template>
    <a v-if="href" class="btn" :href="href" @click="emit('click', $event)">
        <svg v-if="icon" v-bind="svgAttrs" aria-hidden="true"><path v-for="d in paths" :key="d" :d="d" /></svg>
        <slot />
    </a>
    <button v-else :type="type" class="btn" :class="{ 'btn--primary': variant === 'primary' }" :disabled="disabled" @click="emit('click', $event)">
        <svg v-if="icon" v-bind="svgAttrs" aria-hidden="true"><path v-for="d in paths" :key="d" :d="d" /></svg>
        <slot />
    </button>
</template>

<script>
const ICONS = {
    link: ['M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7', 'M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7'],
    download: ['M12 3v12', 'm7 10 5 5 5-5', 'M5 21h14'],
    retry: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5'],
};
</script>

<script setup>
// Secondary button of the canvas (Copy link, Export, Try again, Clear filters). A link when `href` is given.
import { computed } from 'vue';

const props = defineProps({
    type: { type: String, default: 'button' },
    href: { type: String, default: '' },
    icon: { type: String, default: '', validator: (v) => v === '' || v in ICONS },
    disabled: { type: Boolean, default: false },
    /** 'primary': the one main action of a filter row (Generate). */
    variant: { type: String, default: 'secondary', validator: (v) => ['secondary', 'primary'].includes(v) },
});

const emit = defineEmits(['click']);

const paths = computed(() => ICONS[props.icon] || []);
const svgAttrs = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
};
</script>

<style scoped>
.btn {
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    min-height: var(--layout-control-height);
    padding: 0 var(--space-7);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    font-size: var(--size-base);
    color: var(--color-ink);
    text-decoration: none;
    cursor: pointer;
}

.btn:hover {
    border-color: var(--color-line-hover);
    color: var(--color-ink);
}

.btn--primary,
.btn--primary:hover {
    border-color: var(--color-ink);
    background: var(--color-ink);
    color: var(--color-surface);
    font-weight: var(--weight-semibold);
}

.btn--primary:hover {
    background: var(--color-ink-soft);
}

.btn:disabled {
    cursor: not-allowed;
    color: var(--color-secondary);
}
</style>
