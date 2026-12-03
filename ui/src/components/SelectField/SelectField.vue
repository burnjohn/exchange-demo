<template>
    <div ref="root" class="field" :class="{ 'field--inline': inline }">
        <span class="field__head">
            <span :id="`${uid}-label`" class="field__label">{{ label }}</span>
            <InfoTip v-if="tip" :label="label" :text="tip" />
        </span>
        <button
            :id="`${uid}-button`"
            ref="button"
            type="button"
            role="combobox"
            class="field__button"
            :class="{ 'field__button--open': open, 'field__button--compact': compact }"
            :aria-labelledby="`${uid}-label`"
            :aria-expanded="open ? 'true' : 'false'"
            :aria-controls="`${uid}-list`"
            aria-haspopup="listbox"
            :aria-activedescendant="open && active >= 0 ? `${uid}-opt-${active}` : null"
            @click="toggle"
            @keydown="onKey"
        >
            <span class="field__value">{{ current ? current.label : '' }}</span>
            <svg class="field__chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
            </svg>
        </button>
        <ul v-show="open" :id="`${uid}-list`" ref="list" role="listbox" class="field__list" :aria-labelledby="`${uid}-label`" tabindex="-1">
            <template v-for="(option, i) in options">
                <li v-if="option.group && (i === 0 || options[i - 1].group !== option.group)" :key="`g${i}`" role="presentation" class="field__group">
                    {{ option.group }}
                </li>
                <li
                    :id="`${uid}-opt-${i}`"
                    :key="i"
                    role="option"
                    class="field__option"
                    :class="{ 'field__option--active': i === active, 'field__option--grouped': option.group }"
                    :aria-selected="i === selectedIndex ? 'true' : 'false'"
                    @mousedown.prevent
                    @mousemove="active = i"
                    @click="choose(i)"
                >
                    <span>{{ option.label }}</span>
                    <svg v-if="i === selectedIndex" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
                        <path d="m5 12 5 5 9-10" />
                    </svg>
                </li>
            </template>
        </ul>
    </div>
</template>

<script>
let seq = 0;
</script>

<script setup>
// Labelled select of the kit (redesign AC-35): a button (ARIA select-only combobox) that opens a styled listbox,
// instead of the browser's native select. Options keep their own value type (a manager id, null for "All
// managers"); an option with `group` is listed under that group heading. `tip` adds an info button with what the
// filter does. Keyboard: Enter, Space or arrows open; arrows, Home, End and typing move; Enter or Space picks;
// Escape or Tab closes. Controlled: `value` in, `change` out.
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import InfoTip from '../InfoTip/InfoTip.vue';

const props = defineProps({
    label: { type: String, required: true },
    /** [{ value, label, group? }] */
    options: { type: Array, required: true },
    value: { type: [String, Number, Boolean], default: null },
    /** What the select does, in an info tooltip beside the label. */
    tip: { type: String, default: '' },
    /** Label beside the button instead of above it (the demo strip). */
    inline: { type: Boolean, default: false },
    /** A lower button (the demo strip). */
    compact: { type: Boolean, default: false },
});

const emit = defineEmits(['change']);

seq += 1;
const uid = `select-${seq}`;
const open = ref(false);
const active = ref(-1);
const root = ref(null);
const button = ref(null);
const list = ref(null);
let typed = '';
let typedAt = 0;

const selectedIndex = computed(() => Math.max(0, props.options.findIndex((o) => o.value === props.value)));
const current = computed(() => props.options[selectedIndex.value] || null);

function outside(event) {
    if (root.value && !root.value.contains(event.target)) close();
}

async function show() {
    open.value = true;
    active.value = selectedIndex.value;
    document.addEventListener('mousedown', outside);
    await nextTick();
    scrollToActive();
}

function close() {
    open.value = false;
    document.removeEventListener('mousedown', outside);
}

function toggle() {
    if (open.value) close();
    else show();
}

function choose(i) {
    const option = props.options[i];
    close();
    if (button.value) button.value.focus();
    if (option && option.value !== props.value) emit('change', option.value);
}

function scrollToActive() {
    if (!list.value || active.value < 0) return;
    const el = list.value.querySelector(`#${uid}-opt-${active.value}`);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
}

function move(to) {
    const last = props.options.length - 1;
    active.value = Math.min(last, Math.max(0, to));
    nextTick(scrollToActive);
}

/** Type-ahead: the next option whose label starts with what was typed in the last half second. */
function seek(char) {
    const now = Date.now();
    typed = now - typedAt > 500 ? char : typed + char;
    typedAt = now;
    const from = open.value ? active.value : selectedIndex.value;
    const n = props.options.length;
    for (let k = 1; k <= n; k += 1) {
        const i = (from + (typed.length > 1 ? k - 1 : k) + n) % n;
        if (String(props.options[i].label).toLowerCase().startsWith(typed.toLowerCase())) {
            if (open.value) move(i);
            else choose(i);
            return;
        }
    }
}

function onKey(event) {
    const { key } = event;
    if (!open.value) {
        if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(key)) {
            event.preventDefault();
            show();
        } else if (key.length === 1 && /\S/.test(key)) {
            seek(key);
        }
        return;
    }
    if (key === 'ArrowDown') { event.preventDefault(); move(active.value + 1); }
    else if (key === 'ArrowUp') { event.preventDefault(); move(active.value - 1); }
    else if (key === 'Home') { event.preventDefault(); move(0); }
    else if (key === 'End') { event.preventDefault(); move(props.options.length - 1); }
    else if (key === 'Enter' || key === ' ') { event.preventDefault(); choose(active.value); }
    else if (key === 'Escape') { event.preventDefault(); close(); }
    else if (key === 'Tab') close();
    else if (key.length === 1 && /\S/.test(key)) seek(key);
}

onBeforeUnmount(() => document.removeEventListener('mousedown', outside));
</script>

<style scoped>
.field {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.field--inline {
    flex-direction: row;
    align-items: center;
    gap: var(--space-4);
}

.field__head {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 18px;
}

.field__button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-5);
    min-width: 120px;
    max-width: 280px;
    min-height: var(--layout-control-height);
    padding: 0 var(--space-5) 0 var(--space-6);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    font-size: var(--size-base);
    color: var(--color-ink);
    text-align: left;
    cursor: pointer;
    transition: border-color var(--motion-fast), box-shadow var(--motion-fast);
}

.field__button:hover {
    border-color: var(--color-line-hover);
}

.field__button--open {
    border-color: var(--color-ink);
    box-shadow: 0 0 0 1px var(--color-ink);
}

.field__button--compact {
    min-height: 32px;
    min-width: 200px;
}

.field__value {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.field__chev {
    flex: 0 0 auto;
    color: var(--color-secondary);
    transition: transform var(--motion-fast);
}

.field__button--open .field__chev {
    transform: rotate(180deg);
}

.field__list {
    position: absolute;
    z-index: 30;
    top: 100%;
    left: 0;
    min-width: 100%;
    width: max-content;
    max-width: 340px;
    max-height: 320px;
    margin: var(--space-2) 0 0;
    padding: var(--space-2);
    overflow-y: auto;
    list-style: none;
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    box-shadow: 0 10px 28px color-mix(in srgb, var(--color-ink) 14%, transparent);
}

.field--inline .field__list {
    left: auto;
    right: 0;
}

.field__group {
    padding: var(--space-4) var(--space-5) var(--space-2);
    font-size: var(--size-sm);
    font-weight: var(--weight-semibold);
    letter-spacing: 0.02em;
    color: var(--color-secondary);
    text-transform: uppercase;
}

.field__option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-6);
    padding: var(--space-4) var(--space-5);
    border-radius: var(--radius-md);
    font-size: var(--size-base);
    color: var(--color-ink);
    white-space: nowrap;
    cursor: pointer;
}

.field__option--grouped {
    padding-left: var(--space-8);
}

.field__option--active {
    background: var(--color-surface-hover);
}

.field__option[aria-selected='true'] {
    font-weight: var(--weight-semibold);
}
</style>
