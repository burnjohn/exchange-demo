<template>
    <div class="state">
        <!-- Loading: skeleton of the final size; the text is for screen readers (polite). -->
        <div v-if="state === 'loading'" class="state__loading">
            <p class="sr-only" role="status" aria-live="polite">{{ copy.loading }}</p>
            <div class="skeleton" aria-hidden="true">
                <div class="skeleton__card skeleton__hero">
                    <div class="skeleton__col">
                        <span class="skeleton__line skeleton__line--label"></span>
                        <span class="skeleton__line skeleton__line--figure"></span>
                        <span class="skeleton__line skeleton__line--delta"></span>
                        <span v-for="n in heroLines" :key="`h${n}`" class="skeleton__line skeleton__line--row"></span>
                    </div>
                    <div class="skeleton__col skeleton__col--chart">
                        <span class="skeleton__line skeleton__line--title"></span>
                        <span class="skeleton__chart"></span>
                    </div>
                </div>
                <div class="skeleton__card skeleton__table">
                    <span v-for="n in tableRows" :key="`r${n}`" class="skeleton__tr"></span>
                </div>
            </div>
        </div>

        <!-- Empty filters / no data for the period / forbidden: a message with its action. -->
        <div v-else-if="state === 'empty'" class="state__card">
            <p class="state__message">{{ copy.empty }}</p>
            <div v-if="context === 'exchange'" class="state__actions">
                <AppButton @click="emit('clear-filters')">Clear filters</AppButton>
                <AppButton v-if="status.lossMakingShown === false" @click="emit('show-loss-making')">Show loss-making</AppButton>
            </div>
        </div>

        <div v-else-if="state === 'no-data'" class="state__card">
            <p class="state__message">{{ copy.noData }}</p>
            <div class="state__actions">
                <AppButton @click="emit('earliest-period')">Use the earliest available period</AppButton>
            </div>
        </div>

        <div v-else-if="state === 'forbidden'" class="state__card">
            <p class="state__message">{{ copy.forbidden }}</p>
            <div class="state__actions">
                <AppButton :href="cabinetHref" @click="emit('go-to-cabinet', $event)">Go to {{ forbidden.cabinetLabel }}</AppButton>
            </div>
        </div>

        <!-- Error: an alert with "Try again"; the last good data stays below, greyed and marked "Out of date". -->
        <template v-else-if="state === 'error'">
            <div role="alert" class="state__alert">
                <p class="state__message">Couldn't load the report. Your filters are kept.</p>
                <AppButton icon="retry" @click="emit('retry')">Try again</AppButton>
            </div>
            <div v-if="status.stale" class="state__stale">
                <span class="state__stale-tag">Out of date</span>
                <div class="state__stale-body">
                    <slot />
                </div>
            </div>
        </template>

        <slot v-else />
    </div>
</template>

<script setup>
// Report states with the exact copy of financial-report-views.md §4 and §6 (redesign AC-3, AC-32): loading
// skeleton, empty filters, no data for the period, error (role=alert, Try again, last data "Out of date") and
// forbidden (buyer or seller on an exchange URL, with the link to their cabinet). `ready` renders the slot.
import { computed } from 'vue';
import AppButton from '../AppButton/AppButton.vue';

const props = defineProps({
    /** StateInfo of viewModels.js */
    status: { type: Object, required: true },
    /** Whose screen: picks the empty copy and the skeleton. */
    context: { type: String, default: 'exchange', validator: (v) => ['exchange', 'buyer', 'seller', 'both'].includes(v) },
    /** Link of "Go to {cabinet}" in the forbidden state. */
    cabinetHref: { type: String, default: '#' },
});

const emit = defineEmits(['retry', 'clear-filters', 'show-loss-making', 'earliest-period', 'go-to-cabinet']);

const state = computed(() => props.status.state);
const forbidden = computed(() => props.status.forbidden || { persona: '', company: '', cabinetLabel: 'your cabinet' });

const EMPTY = {
    exchange: () => 'No companies match these filters.',
    buyer: (p) => `No purchases in ${p}. Try a longer period.`,
    seller: (p) => `No sales in ${p}. Try a longer period.`,
    both: (p) => `No activity in ${p}.`,
};

const copy = computed(() => {
    const period = props.status.periodLabel || 'this period';
    const starts = props.status.dataStartsLabel;
    return {
        loading: `Loading ${period}…`,
        empty: EMPTY[props.context](period),
        noData: `No statistics for ${period}.${starts ? ` Data starts in ${starts}.` : ''}`,
        forbidden: `This report is not available for ${forbidden.value.persona} · ${forbidden.value.company}.`,
    };
});

const heroLines = computed(() => (props.context === 'exchange' ? 5 : 2));
const tableRows = computed(() => (props.context === 'exchange' ? 8 : 6));
</script>

<style scoped>
.state {
    display: flex;
    flex-direction: column;
    gap: var(--space-9);
}

.state__card,
.state__alert {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-6) var(--space-10);
    padding: var(--space-10);
    border-radius: var(--radius-card);
    background: var(--color-surface);
}

.state__alert {
    box-shadow: inset 4px 0 0 var(--color-loss);
}

.state__message {
    margin: 0;
    font-size: var(--size-xl);
    line-height: 1.45;
    color: var(--color-ink);
}

.state__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
}

.state__stale {
    position: relative;
}

.state__stale-tag {
    position: absolute;
    z-index: 1;
    top: var(--space-6);
    right: var(--space-6);
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--color-ink);
    color: var(--color-surface);
    font-size: var(--size-sm);
    font-weight: var(--weight-semibold);
}

/* Greyed without lowering text contrast (axe AA): side colours turn grey, a dashed frame marks the block. */
.state__stale-body {
    border-radius: var(--radius-card);
    outline: 2px dashed var(--color-line-hover);
    outline-offset: var(--space-2);
    filter: grayscale(1);
}

/* Skeleton: static blocks of the final size (nothing animates, redesign AC-36). */
.skeleton {
    display: flex;
    flex-direction: column;
    gap: var(--space-9);
}

.skeleton__card {
    border-radius: var(--radius-card);
    background: var(--color-surface);
}

.skeleton__hero {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-13) var(--space-14);
    min-height: 440px;
    padding: clamp(22px, 3.4vw, 44px);
}

.skeleton__col {
    display: flex;
    flex: 1 1 380px;
    flex-direction: column;
    gap: var(--space-7);
    min-width: 0;
}

.skeleton__col--chart {
    flex: 1.4 1 540px;
}

.skeleton__line,
.skeleton__chart,
.skeleton__tr {
    display: block;
    border-radius: var(--radius-md);
    background: var(--color-surface-muted);
}

.skeleton__line--label {
    width: 45%;
    height: 18px;
}

.skeleton__line--figure {
    width: 60%;
    height: 80px;
}

.skeleton__line--delta {
    width: 55%;
    height: 20px;
}

.skeleton__line--row {
    height: 22px;
}

.skeleton__line--title {
    width: 50%;
    height: 22px;
}

.skeleton__chart {
    flex: 1;
    min-height: 280px;
}

.skeleton__table {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-6);
}

.skeleton__tr {
    height: 56px;
}
</style>
