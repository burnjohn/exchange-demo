<template>
    <aside class="panel" :aria-label="`${name} details`" :aria-busy="loading ? 'true' : null">
        <div v-if="loading" role="status" class="panel__loading" data-test="loading">
            <span class="sr-only">Loading {{ name || 'company' }} details…</span>
            <span v-for="h in [30, 16, 48, 72, 120]" :key="h" aria-hidden="true" class="skel" :style="{ height: `${h}px` }"></span>
        </div>

        <template v-else>
            <div class="panel__head">
                <div class="panel__title-row">
                    <h2 class="panel__title wide">{{ name }}</h2>
                    <SidePill v-for="s in sides" :key="s" :side="s" />
                </div>
                <p class="panel__accounts" data-test="accounts">{{ accounts }}</p>
            </div>

            <dl class="panel__figures">
                <div>
                    <dt><span class="sw sw--sold" aria-hidden="true"></span>Sold to us</dt>
                    <dd class="num" :class="{ 'is-none': sold === null }">{{ money(sold) }}</dd>
                </div>
                <div>
                    <dt><span class="sw sw--bought" aria-hidden="true"></span>Bought</dt>
                    <dd class="num" :class="{ 'is-none': bought === null }">{{ money(bought) }}</dd>
                </div>
                <div>
                    <dt>Net (b − s)</dt>
                    <dd class="num" :class="{ 'is-none': net === null }">{{ signed(net) }}</dd>
                </div>
            </dl>

            <div class="panel__profit">
                <div class="panel__profit-row">
                    <span class="panel__profit-label">Our net profit from it</span>
                    <span class="panel__profit-value num wide" :class="{ 'is-loss': netProfit < 0 }" data-test="profit">{{
                        money(netProfit)
                    }}</span>
                </div>
                <div v-if="showSplit" class="panel__split" aria-hidden="true" data-test="split-bar">
                    <span class="panel__split-b" :style="{ width: share(split.onPurchases) }"></span>
                    <span class="panel__split-s" :style="{ width: share(split.onSales) }"></span>
                </div>
                <p class="panel__split-text" data-test="split-text">{{ splitText }}</p>
            </div>

            <p v-if="trafficLinks.length" class="panel__traffic" data-test="traffic-links">
                <span class="panel__traffic-label">Where its traffic goes, {{ periodLabel }}</span>
                <a
                    v-for="l in trafficLinks"
                    :key="l.side"
                    :href="l.href"
                    class="panel__link"
                    :title="`Open Traffic for ${name} as a ${l.side}, same period`"
                    :data-test="`traffic-${l.side}`"
                    @click="open($event, l.href)"
                    >Traffic as a {{ l.side }}</a
                >
            </p>

            <MirroredBarChart
                v-if="months && months.length"
                :months="months"
                variant="mini"
                heading-tag="h3"
                title="Sold and bought by month"
                :plot-height="104"
                :aria-label="`${name}, sold and bought by month, ${rangeWords}`"
                caption="Bought above the line, sold below, on one dollar scale. Darker months are the selected period."
            />

            <div v-if="selectedMonths.length" role="table" :aria-label="`${name} by month`" class="ptab" data-test="months">
                <div role="row" class="ptab__row ptab__row--head">
                    <span role="columnheader">Month</span>
                    <span role="columnheader" class="r">Sold</span>
                    <span role="columnheader" class="r">Bought</span>
                    <span role="columnheader" class="r">Profit</span>
                </div>
                <div v-for="m in selectedMonths" :key="m.month" role="row" class="ptab__row num">
                    <span role="cell">{{ m.label }}</span>
                    <span role="cell" class="r" :class="{ 'is-none': m.sold === null }">{{ money(m.sold) }}</span>
                    <span role="cell" class="r" :class="{ 'is-none': m.bought === null }">{{ money(m.bought) }}</span>
                    <span role="cell" class="r ptab__profit" :class="{ 'is-loss': m.netProfit < 0 }">{{ money(m.netProfit) }}</span>
                </div>
            </div>

            <div v-if="counterparts && counterparts.length" class="panel__cps">
                <h3 class="panel__h3">Main counterparts, {{ periodLabel }}</h3>
                <div v-for="g in counterparts" :key="g.title" class="cp" data-test="counterparts">
                    <p class="cp__title"><span class="sw" :class="g.side === 'buyer' ? 'sw--bought' : 'sw--sold'" aria-hidden="true"></span>{{ g.title }}</p>
                    <div role="table" :aria-label="g.title" class="cp__table">
                        <div
                            v-for="it in g.items"
                            :key="it.id === null ? 'other' : it.id"
                            role="row"
                            class="cp__row"
                            :class="{ 'cp__row--other': it.id === null }"
                        >
                            <span role="cell" class="cp__name">{{ it.name }}</span>
                            <span role="cell" aria-hidden="true" class="cp__track"
                                ><span class="cp__bar" :class="`cp__bar--${g.side}`" :style="{ width: barWidth(g, it) }"></span
                            ></span>
                            <span role="cell" class="num r">{{ money(it.amount) }}</span>
                            <span role="cell" class="num r cp__share">{{ pct(it.share) }}</span>
                        </div>
                    </div>
                </div>
                <p class="panel__note">
                    Volume through the exchange. Share of this company's own purchases or sales. Exchange only: cabinets
                    never show counterparts.
                </p>
            </div>
        </template>
    </aside>
</template>

<script>
import { moneyCompact } from '../format/index.js';

const LOSS_TEXT =
    'Loss-making in this period: what we pay it for traffic is more than buyers pay for that traffic after revenue share.';
</script>

<script setup>
// Side panel of the selected company (redesign AC-14, AC-15, AC-30): linked accounts and who linked them; Sold /
// Bought / Net; our net profit with its split on purchases and sales (bar + sentence), or the loss sentence
// instead of the bar; a 12-month mirrored chart; the selected months; the main counterparts per side (top 5 +
// "Other (n)", volume and share of the company's own side). Takes the CompanyPanel view model as props
// (`v-bind="panel"`); prints the given numbers and computes no metric.
import { computed } from 'vue';
import MirroredBarChart from '../MirroredBarChart/MirroredBarChart.vue';
import SidePill from '../SidePill/SidePill.vue';

const props = defineProps({
    /** StateInfo: 'loading' shows the panel skeleton; the screen handles the other states. */
    status: { type: Object, default: null },
    id: { type: Number, default: null },
    name: { type: String, default: '' },
    sides: { type: Array, default: () => [] },
    accounts: { type: String, default: '' },
    sold: { type: Number, default: null },
    bought: { type: Number, default: null },
    net: { type: Number, default: null },
    netProfit: { type: Number, default: 0 },
    /** { onPurchases, onSales } | null (null when loss-making). */
    split: { type: Object, default: null },
    lossMaking: { type: Boolean, default: false },
    /** MonthPoint[] (12 months). */
    months: { type: Array, default: () => [] },
    /** [{ title, side, items: Counterpart[] }] */
    counterparts: { type: Array, default: () => [] },
    /** 'Sep – Nov 2026' for the counterparts heading. */
    periodLabel: { type: String, default: '' },
    /** [{ side, href }]: the Traffic screen with this company and side selected, for the same period (one per side). */
    trafficLinks: { type: Array, default: () => [] },
});
const emit = defineEmits(['navigate']);

/** A plain click goes through the router (the screen emits it); a modified click keeps the browser's behaviour. */
function open(event, href) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    emit('navigate', href);
}

const loading = computed(() => props.status && props.status.state === 'loading');
const money = (v) => moneyCompact(v);
const signed = (v) => moneyCompact(v, { signed: true });
const pct = (v) => (typeof v === 'number' ? `${Math.round(v)}%` : '—');

const showSplit = computed(() => !props.lossMaking && props.split && props.netProfit > 0);
const share = (v) => `${Math.max(0, (v / props.netProfit) * 100).toFixed(1)}%`;

const splitText = computed(() => {
    if (props.lossMaking || !props.split) return LOSS_TEXT;
    const buyer = props.sides.includes('buyer');
    const seller = props.sides.includes('seller');
    if (buyer && seller) return `${money(props.split.onPurchases)} on its purchases + ${money(props.split.onSales)} on its sales.`;
    if (buyer) return 'All of it on its purchases: it has no seller account.';
    return 'All of it on its sales: it has no buyer account.';
});

const selectedMonths = computed(() => props.months.filter((m) => m.selected));
const rangeWords = computed(() => {
    const m = props.months;
    return m.length ? `${m[0].label} to ${m[m.length - 1].label}` : '';
});

function barWidth(group, item) {
    const max = Math.max(0, ...group.items.map((x) => x.amount));
    return max > 0 ? `${((item.amount / max) * 100).toFixed(1)}%` : '0%';
}
</script>

<style scoped>
.panel {
    flex: 1 1 320px;
    max-width: 390px;
    background: var(--color-surface);
    border-radius: var(--radius-card);
    padding: 26px var(--space-10);
    display: flex;
    flex-direction: column;
    gap: var(--space-9);
    min-width: 0;
}

.panel__head {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.panel__title-row {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    flex-wrap: wrap;
}

.panel__title {
    margin: 0 var(--space-2) 0 0;
    font-size: var(--size-6xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.015em;
}

.panel__accounts {
    margin: 0;
    font-size: var(--size-md);
    line-height: 1.5;
    color: var(--color-secondary);
}

.panel__figures {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-6);
    margin: 0;
}

.panel__figures dt {
    margin: 0 0 var(--space-2);
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
}

.panel__figures dd {
    margin: 0;
    font-size: var(--size-3xl);
    font-weight: var(--weight-bold);
}

.panel__figures dd.is-none {
    color: var(--color-secondary);
    font-weight: var(--weight-regular);
}

.panel__profit {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-7) var(--space-8);
    background: var(--color-surface-muted);
    border-radius: var(--radius-control);
}

.panel__profit-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-6);
}

.panel__profit-label {
    font-size: var(--size-base);
    font-weight: var(--weight-semibold);
}

.panel__profit-value {
    font-size: var(--size-4xl);
    font-weight: var(--weight-heavy);
}

.is-loss {
    color: var(--color-loss);
}

.panel__split {
    display: flex;
    gap: var(--space-1);
    height: 10px;
}

.panel__split-b,
.panel__split-s {
    display: block;
    border-radius: var(--radius-xs);
}

.panel__split-b {
    background: var(--color-bought);
}

.panel__split-s {
    background: var(--color-sold);
}

.panel__split-text {
    margin: 0;
    font-size: var(--size-md);
    color: var(--color-ink-soft);
    line-height: 1.45;
}

.ptab__row {
    display: grid;
    grid-template-columns: 1fr repeat(3, auto);
    column-gap: var(--space-7);
    font-size: var(--size-md);
    padding: 7px 0;
    border-bottom: 1px solid var(--color-line-soft);
}

.ptab__row--head {
    color: var(--color-secondary);
    font-size: var(--size-sm);
}

.ptab__profit {
    font-weight: var(--weight-semibold);
}

.r {
    text-align: right;
}

.is-none {
    color: var(--color-secondary);
}

.panel__cps {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    border-top: 1px solid var(--color-line);
    padding-top: 18px;
}

.panel__h3 {
    margin: 0;
    font-size: var(--size-base);
    font-weight: var(--weight-semibold);
}

.cp {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.cp__table {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
}

.cp__title,
.panel__traffic {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2) var(--space-6);
    font-size: var(--size-sm-plus);
}

.panel__traffic-label {
    flex: 1 0 100%;
    color: var(--color-secondary);
}

.panel__link {
    font-weight: var(--weight-semibold);
    color: var(--color-bought);
    text-decoration: underline;
    text-underline-offset: 3px;
}

.panel__link:hover {
    color: var(--color-link-hover);
}

.panel__link:focus-visible {
    outline: var(--focus-width) solid var(--focus-color);
    outline-offset: var(--focus-offset);
}

.panel__note {
    margin: 0;
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
    line-height: 1.45;
}

.cp__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 44px 56px 34px;
    gap: var(--space-4);
    align-items: center;
    font-size: var(--size-md);
}

.cp__name {
    line-height: 1.25;
}

.cp__row--other .cp__name,
.cp__share {
    color: var(--color-secondary);
}

.cp__track {
    display: block;
    height: 8px;
    background: var(--color-ground);
    border-radius: var(--radius-xs);
}

.cp__bar {
    display: block;
    height: 8px;
    border-radius: var(--radius-xs);
}

.cp__bar--buyer {
    background: var(--color-bought);
}

.cp__bar--seller {
    background: var(--color-sold);
}

/* "Other (n)" is the rest, not one counterpart: the tint instead of the full colour. */
.cp__row--other .cp__bar--buyer {
    background: var(--color-bought-tint);
}

.cp__row--other .cp__bar--seller {
    background: var(--color-sold-tint);
}

.panel__loading {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
}

.skel {
    display: block;
    border-radius: var(--radius-md);
    background: var(--color-surface-muted);
}
</style>
