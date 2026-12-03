<template>
    <header class="header">
        <div class="header__inner" :class="{ 'header__inner--wide': persona === 'exchange' }">
            <a :href="homeHref" class="brand" @click="go($event, homeHref)">
                <svg class="brand__logo" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                    <path v-if="hasBought" class="brand__bought" d="M3 12.5a11 11 0 0 1 22 0z" />
                    <path v-else class="brand__rule" d="M3 15.5h22" />
                    <path v-if="hasSold" class="brand__sold" d="M3 15.5h22a11 11 0 0 1-22 0z" />
                    <path v-else class="brand__rule" d="M3 12.5h22" />
                </svg>
                <span class="brand__name wide">{{ title }}</span>
                <SidePill v-if="hasBoughtPill" side="buyer" />
                <SidePill v-if="hasSoldPill" side="seller" />
            </a>
            <nav class="nav" :aria-label="persona === 'exchange' ? 'Reports' : 'Cabinet'">
                <a
                    v-for="item in nav"
                    :key="item.to"
                    :href="item.to"
                    class="nav__link"
                    :class="{ 'nav__link--on': item.current }"
                    :aria-current="item.current ? 'page' : null"
                    @click="go($event, item.to)"
                    >{{ item.label }}</a
                >
            </nav>
            <div v-if="viewAs" class="header__view-as">
                <span class="header__view-as-label">View as</span>
                <SegmentedControl
                    label="Persona"
                    :options="viewAs.options"
                    :value="viewAs.value"
                    :routed="routed"
                    @change="emit('view-as', $event)"
                />
                <span class="header__demo">Demo</span>
            </div>
        </div>
    </header>
</template>

<script setup>
// App header (redesign AC-26): the brand shows who is looking: "Exchange", or the company with its side pills
// (Buyer, Seller, both); navigation per persona; an optional "View as" persona switch for the demo.
// Persona, company and nav come in as props (CabinetHeader of viewModels.js for cabinets).
import { computed } from 'vue';
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue';
import SidePill from '../SidePill/SidePill.vue';

const props = defineProps({
    persona: { type: String, required: true, validator: (v) => ['exchange', 'buyer', 'seller', 'both'].includes(v) },
    /** 'Buyer', 'Seller', 'Both sides': part of CabinetHeader, so `v-bind="header"` works; the pills show it. */
    personaLabel: { type: String, default: '' },
    /** Company of a cabinet; null for the exchange. */
    company: { type: String, default: null },
    /** [{ label, to, current }] */
    nav: { type: Array, default: () => [] },
    /** Optional demo switch: { options: [{ value, label, href }], value } */
    viewAs: { type: Object, default: null },
    /** Links emit `navigate` / `view-as` instead of loading a page. */
    routed: { type: Boolean, default: false },
});

const emit = defineEmits(['navigate', 'view-as']);

const hasBought = computed(() => props.persona !== 'seller');
const hasSold = computed(() => props.persona !== 'buyer');
const hasBoughtPill = computed(() => props.persona === 'buyer' || props.persona === 'both');
const hasSoldPill = computed(() => props.persona === 'seller' || props.persona === 'both');
const title = computed(() => (props.persona === 'exchange' ? 'Exchange' : props.company));
const homeHref = computed(() => (props.nav[0] && props.nav[0].to) || '#');

function go(event, to) {
    if (!props.routed) return;
    event.preventDefault();
    emit('navigate', to);
}
</script>

<style scoped>
.header {
    border-bottom: 1px solid var(--color-line-header);
    background: var(--color-ground);
}

.header__inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-12);
    max-width: var(--layout-max-cabinet);
    min-height: var(--layout-header-height);
    margin: 0 auto;
    padding: 0 var(--layout-gutter);
}

.header__inner--wide {
    max-width: var(--layout-max-exchange);
}

.brand {
    display: flex;
    align-items: center;
    gap: var(--space-5);
    color: var(--color-ink);
    text-decoration: none;
}

.brand:hover {
    color: var(--color-ink);
}

.brand__name {
    font-size: var(--size-3xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.brand__bought {
    fill: var(--color-bought);
}

.brand__sold {
    fill: var(--color-sold);
}

.brand__rule {
    fill: none;
    stroke: var(--color-line-strong);
    stroke-width: 1.5;
}

.nav {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-10);
}

.nav__link {
    padding: 21px var(--space-1);
    border-bottom: 2px solid transparent;
    font-size: var(--size-base-plus);
    color: var(--color-secondary);
    text-decoration: none;
}

.nav__link:hover {
    color: var(--color-ink);
}

.nav__link--on {
    border-bottom-color: var(--color-ink);
    color: var(--color-ink);
    font-weight: var(--weight-semibold);
}

.header__view-as {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-5);
    margin-left: auto;
    padding: var(--space-5) 0;
}

.header__view-as-label {
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.header__demo {
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--color-sold-pill);
    color: var(--color-sold-pill-ink);
    font-size: var(--size-sm);
    font-weight: var(--weight-semibold);
}
</style>
