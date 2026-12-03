<template>
    <div ref="root" class="ms" @keydown.esc="close">
        <span class="ms__head">
            <span :id="labelId" class="ms__label">{{ label }}</span>
            <InfoTip v-if="tip" :label="label" :text="tip" />
        </span>
        <button
            type="button"
            class="ms__button"
            :aria-labelledby="`${labelId} ${summaryId}`"
            :aria-expanded="open ? 'true' : 'false'"
            aria-haspopup="listbox"
            @click="toggle"
        >
            <span :id="summaryId" class="ms__summary">{{ summary }}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <div v-if="open" class="ms__pop">
            <input
                v-if="options.length > 8"
                ref="search"
                v-model="query"
                type="search"
                class="ms__search"
                :aria-label="`Search ${label}`"
                placeholder="Search"
            />
            <div class="ms__tools">
                <button type="button" class="ms__link" @click="emit('change', [])">Clear</button>
            </div>
            <ul class="ms__list" role="listbox" :aria-label="label" aria-multiselectable="true">
                <li v-for="option in shown" :key="option.code" class="ms__item">
                    <label class="ms__option" :class="{ 'ms__option--group': option.codes }">
                        <input type="checkbox" :checked="isOn(option)" @change="flip(option, $event.target.checked)" />
                        <span>{{ option.label }}</span>
                    </label>
                </li>
                <li v-if="shown.length === 0" class="ms__none">Nothing found</li>
            </ul>
        </div>
    </div>
</template>

<script>
let seq = 0;
</script>

<script setup>
// Multi-select of the S6 report filters (companies, priority, status, country): a button that opens a checkbox
// list. An option with `codes` is a group (a country group): ticking it adds its members, never itself.
// Controlled: `value` (codes) in, `change(codes)` out. Escape or a click outside closes it.
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import InfoTip from '../InfoTip/InfoTip.vue';

const props = defineProps({
    label: { type: String, required: true },
    /** [{ code, label, codes? }] */
    options: { type: Array, required: true },
    /** Selected codes. */
    value: { type: Array, default: () => [] },
    /** Text when nothing is selected. */
    placeholder: { type: String, default: 'All' },
    /** What the filter does, in an info tooltip beside the label. */
    tip: { type: String, default: '' },
});

const emit = defineEmits(['change']);

seq += 1;
const labelId = `ms-${seq}`;
const summaryId = `${labelId}-summary`;
const open = ref(false);
const query = ref('');
const root = ref(null);
const search = ref(null);

const selected = computed(() => new Set(props.value.map(String)));
const summary = computed(() => {
    const picked = props.options.filter((o) => !o.codes && selected.value.has(String(o.code)));
    if (picked.length === 0) return props.placeholder;
    if (picked.length <= 2) return picked.map((o) => o.label).join(', ');
    return `${picked.length} selected`;
});
const shown = computed(() => {
    const q = query.value.trim().toLowerCase();
    return q ? props.options.filter((o) => String(o.label).toLowerCase().includes(q)) : props.options;
});

const isOn = (option) => (option.codes ? option.codes.length > 0 && option.codes.every((c) => selected.value.has(String(c))) : selected.value.has(String(option.code)));

function flip(option, on) {
    const codes = (option.codes ?? [option.code]).map(String);
    const next = new Set(selected.value);
    codes.forEach((code) => (on ? next.add(code) : next.delete(code)));
    emit('change', [...next]);
}

function outside(event) {
    if (root.value && !root.value.contains(event.target)) close();
}

function close() {
    open.value = false;
    query.value = '';
    document.removeEventListener('mousedown', outside);
}

async function toggle() {
    if (open.value) return close();
    open.value = true;
    document.addEventListener('mousedown', outside);
    await nextTick();
    if (search.value) search.value.focus();
}

onBeforeUnmount(() => document.removeEventListener('mousedown', outside));
</script>

<style scoped>
.ms {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.ms__head {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 18px;
}

.ms__button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-width: 160px;
    max-width: 260px;
    min-height: var(--layout-control-height);
    padding: 0 var(--space-6);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    font-size: var(--size-base);
    color: var(--color-ink);
    text-align: left;
    cursor: pointer;
}

.ms__button:hover {
    border-color: var(--color-line-hover);
}

.ms__summary {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.ms__pop {
    position: absolute;
    z-index: 20;
    top: 100%;
    left: 0;
    width: max-content;
    min-width: 100%;
    max-width: 340px;
    margin-top: var(--space-2);
    padding: var(--space-4);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    box-shadow: 0 8px 24px color-mix(in srgb, var(--color-ink) 12%, transparent);
}

.ms__search {
    width: 100%;
    min-height: 34px;
    margin-bottom: var(--space-3);
    padding: 0 var(--space-5);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
}

.ms__tools {
    display: flex;
    justify-content: flex-end;
    padding-bottom: var(--space-2);
}

.ms__link {
    padding: var(--space-1) var(--space-2);
    border: 0;
    background: none;
    font-size: var(--size-sm-plus);
    color: var(--color-bought);
    cursor: pointer;
}

.ms__list {
    max-height: 280px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
}

.ms__option {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
    font-size: var(--size-base);
    font-weight: var(--weight-regular);
    color: var(--color-ink);
    cursor: pointer;
}

.ms__option:hover {
    background: var(--color-surface-hover);
}

.ms__option input {
    margin: 0;
    accent-color: var(--color-ink);
}

.ms__option--group {
    font-weight: var(--weight-semibold);
}

.ms__none {
    padding: var(--space-4);
    color: var(--color-secondary);
}
</style>
