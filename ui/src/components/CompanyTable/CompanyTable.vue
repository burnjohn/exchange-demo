<template>
    <div class="ctable">
        <div class="ctable__box">
            <div role="table" :aria-label="ariaLabel" class="tbl">
                <div role="row" class="tr tr--head">
                    <div role="columnheader" class="th">{{ nameHeader }}</div>
                    <div role="columnheader" class="th axisL th--end">
                        <span><span class="sw sw--sold" aria-hidden="true"></span>Sold to us</span>
                    </div>
                    <div role="columnheader" class="th">
                        <span><span class="sw sw--bought" aria-hidden="true"></span>Bought from us</span>
                    </div>
                    <div role="columnheader" class="th r">
                        <span>Net<br /><span class="th__sub">bought − sold</span></span
                        ><InfoTip label="Net (bought − sold)" :text="tips.net" />
                    </div>
                    <div role="columnheader" class="th r">
                        <span>Net profit</span><InfoTip label="Net profit" :text="tips.netProfit" />
                    </div>
                    <div role="columnheader" class="th r">
                        <span>Δ vs<br />{{ previousLabel }}</span><InfoTip label="Δ" :text="tips.delta" />
                    </div>
                    <div role="columnheader" class="th">
                        <span>Net profit,<br />12 months</span><InfoTip label="12 months" :text="sparkTip" align="end" />
                    </div>
                </div>

                <template v-for="row in rows">
                    <div
                        :key="`r${row.id}`"
                        role="row"
                        class="tr"
                        :class="{ sel: row.id === selectedId }"
                        data-test="row"
                    >
                        <div role="cell" class="td td--name">
                            <button
                                type="button"
                                class="rowbtn"
                                :aria-pressed="String(row.id === selectedId)"
                                :aria-expanded="String(row.id === expandedId)"
                                @click="$emit('select', row.id)"
                            >
                                <svg
                                    class="chev"
                                    :class="{ 'chev--open': row.id === expandedId }"
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path d="m9 6 6 6-6 6"></path></svg
                                >{{ row.name }}
                            </button>
                            <span class="pills">
                                <SidePill v-for="s in row.sides" :key="s" :side="s" />
                            </span>
                        </div>
                        <div role="cell" class="td axisL td--gap">
                            <span class="num v v--sold" :class="{ 'v--none': row.sold === null }">{{ money(row.sold) }}</span>
                            <span class="track track--sold"
                                ><span class="bar bar--sold" data-test="bar-sold" :style="{ width: width(row.sold) }"></span
                            ></span>
                        </div>
                        <div role="cell" class="td td--gap">
                            <span class="track"
                                ><span class="bar bar--bought" data-test="bar-bought" :style="{ width: width(row.bought) }"></span
                            ></span>
                            <span class="num v v--bought" :class="{ 'v--none': row.bought === null }">{{
                                money(row.bought)
                            }}</span>
                        </div>
                        <div role="cell" class="td r num td--net">{{ signed(row.net) }}</div>
                        <div role="cell" class="td r num td--profit" :class="{ loss: row.netProfit < 0 }" data-test="profit">
                            {{ money(row.netProfit) }}
                        </div>
                        <div role="cell" class="td r num">
                            <DeltaBadge :delta="row.delta" :loss="row.netProfit < 0" />
                        </div>
                        <div role="cell" class="td">
                            <Sparkline v-if="row.sparkline" :values="row.sparkline" :label="sparkLabel(row)" />
                        </div>
                    </div>

                    <template v-if="row.id === expandedId">
                        <div
                            v-for="e in row.endpoints || []"
                            :key="`e${row.id}-${e.id}`"
                            role="row"
                            class="tr sub"
                            data-test="endpoint"
                        >
                            <div role="cell" class="td td--endpoint">
                                <span class="ep__name">{{ e.name }}</span>
                                <span class="ep__meta">{{ e.meta }}</span>
                            </div>
                            <div role="cell" class="td axisL td--gap">
                                <span class="num v v--sold" :class="{ 'v--none': e.sold === null }">{{ money(e.sold) }}</span>
                                <span class="track track--sold"
                                    ><span class="bar bar--sold bar--sub" :style="{ width: width(e.sold) }"></span
                                ></span>
                            </div>
                            <div role="cell" class="td td--gap">
                                <span class="track"
                                    ><span class="bar bar--bought bar--sub" :style="{ width: width(e.bought) }"></span
                                ></span>
                                <span class="num v v--bought" :class="{ 'v--none': e.bought === null }">{{
                                    money(e.bought)
                                }}</span>
                            </div>
                            <div role="cell" class="td r num td--net">{{ signed(e.net) }}</div>
                            <div role="cell" class="td r num td--profit td--profit-sub" :class="{ loss: e.netProfit < 0 }">
                                {{ money(e.netProfit) }}
                            </div>
                            <div role="cell" class="td r num td--small">
                                <DeltaBadge :delta="e.delta" :loss="e.netProfit < 0" />
                            </div>
                            <div role="cell" class="td">
                                <Sparkline
                                    v-if="e.sparkline"
                                    variant="endpoint"
                                    :values="e.sparkline"
                                    :label="`${row.name}, ${e.name} net profit by month, ${rangeWords}`"
                                />
                            </div>
                        </div>
                        <div v-if="!row.endpoints" :key="`l${row.id}`" role="row" class="tr sub tr--note">
                            <div role="cell" class="td td--note">Loading endpoints…</div>
                        </div>
                        <div v-else-if="subNote(row)" :key="`n${row.id}`" role="row" class="tr sub tr--note" data-test="sub-note">
                            <div role="cell" class="td td--note">{{ subNote(row) }}</div>
                        </div>
                    </template>
                </template>

                <div v-if="total" role="row" class="tr tr--total" data-test="total">
                    <div role="cell" class="td">Total, {{ total.companies }} {{ total.unit || 'companies' }}</div>
                    <div role="cell" class="td axisL r num">{{ money(total.sold) }}</div>
                    <div role="cell" class="td num">{{ money(total.bought) }}</div>
                    <div role="cell" class="td r td--dash" title="Not shown: the sum over all companies is gross profit">
                        <span aria-hidden="true">—</span><span class="sr-only">Not shown: the sum over all companies is gross profit</span>
                    </div>
                    <div role="cell" class="td r num" :class="{ loss: total.netProfit < 0 }">{{ money(total.netProfit) }}</div>
                    <div role="cell" class="td r num"><DeltaBadge :delta="total.delta" :tone-down="false" /></div>
                    <div role="cell" class="td"></div>
                </div>
            </div>
        </div>
        <div class="ctable__foot">
            <p class="ctable__note" data-test="overlap">
                Rows overlap: a deal between two listed companies counts in both rows, so row profits add up to more than
                Total. Total is computed once from all deals.
            </p>
            <slot name="action"></slot>
        </div>
    </div>
</template>

<script>
import { moneyCompact } from '../format/index.js';

const ONE_ENDPOINT = 'One endpoint: same as the company row.';
const TIPS = {
    net: 'Positive: the company paid us more than we paid it. Negative: we paid it more. This is not profit.',
    netProfit:
        "Exchange net profit on this company's purchases plus on its sales. A deal between two listed companies counts in both rows.",
    delta: 'Net profit compared with the previous period of the same length. New: no activity before. Lost: no activity now.',
};
</script>

<script setup>
// Companies by net profit, Totals layout (redesign AC-8–AC-12, AC-27, AC-29, AC-35): one row per company with
// side pills, Sold and Bought as values plus bars growing from one centre line on one scale, Net (bought − sold),
// Net profit (loss colour, true minus, "▼ Loss"), Δ (New, Lost), the 12-month sparkline; "—" for a side the
// company has no account on. The row button selects the company and opens its endpoint rows (the screen keeps
// `selectedId` and `expandedId`); the Total row prints "—" for Net, with the overlap footnote under the table. It
// fits 1280 px and scrolls inside its own box on a phone. Prints the given numbers; computes no metric.
import { computed } from 'vue';
import DeltaBadge from '../DeltaBadge/DeltaBadge.vue';
import InfoTip from '../InfoTip/InfoTip.vue';
import SidePill from '../SidePill/SidePill.vue';
import Sparkline from '../Sparkline/Sparkline.vue';

const props = defineProps({
    /** CompanyRow[] of viewModels.js. */
    rows: { type: Array, required: true },
    /** First column header: Company, Buyer, Seller or Region (the report type of the screen). */
    nameHeader: { type: String, default: 'Company' },
    /** ExchangeTotals.total: { companies, sold, bought, netProfit, delta }. */
    total: { type: Object, default: null },
    selectedId: { type: Number, default: null },
    expandedId: { type: Number, default: null },
    /** 'Jun – Aug' for the Δ header. */
    previousLabel: { type: String, default: '' },
    /** Month labels of the sparkline, oldest first: ['Dec 2025', …, 'Nov 2026'] (for its words). */
    sparkMonths: { type: Array, default: () => [] },
    ariaLabel: { type: String, default: 'Companies by net profit' },
});

defineEmits(['select']);

const tips = TIPS;
const money = (v) => moneyCompact(v);
const signed = (v) => moneyCompact(v, { signed: true });

// One scale for both bar columns: the largest side value in the table fills the column.
const max = computed(() =>
    Math.max(0, ...props.rows.flatMap((r) => [r.sold, r.bought]).filter((v) => typeof v === 'number')),
);
const width = (v) => (typeof v === 'number' && v > 0 && max.value > 0 ? `${((v / max.value) * 100).toFixed(1)}%` : '0%');

const rangeWords = computed(() => {
    const m = props.sparkMonths;
    return m.length ? `${m[0]} to ${m[m.length - 1]}` : 'last 12 months';
});
const sparkTip = computed(() => {
    const m = props.sparkMonths;
    const range = m.length ? `${m[0]} – ${m[m.length - 1]}` : 'last 12 months';
    return `Net profit by month, ${range}. Shape only: each row has its own scale.`;
});

function sparkLabel(row) {
    const v = row.sparkline;
    const lo = Math.min(...v);
    const hi = Math.max(...v);
    const at = (x) => {
        const label = props.sparkMonths[v.indexOf(x)];
        return label ? ` in ${label.split(' ')[0]}` : '';
    };
    return `${row.name} net profit, ${rangeWords.value}, low ${money(lo)}${at(lo)}, high ${money(hi)}${at(hi)}`;
}

function subNote(row) {
    if (row.subNote) return row.subNote;
    return row.endpoints && row.endpoints.length === 1 ? ONE_ENDPOINT : '';
}
</script>

<style scoped>
.ctable {
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
    min-width: 0;
}

/* Own scroll box: on a phone the table scrolls here, never the page (AC-12). */
.ctable__box {
    background: var(--color-surface);
    border-radius: var(--radius-card);
    overflow-x: auto;
    padding: var(--space-2) var(--space-6);
}

.tbl {
    --cols: minmax(150px, 1.3fr) minmax(132px, 1fr) minmax(132px, 1fr) minmax(90px, 0.7fr) minmax(86px, 0.7fr)
        minmax(78px, 0.6fr) minmax(112px, 0.8fr);
    min-width: 780px;
}

.tr {
    display: grid;
    grid-template-columns: var(--cols);
    align-items: stretch;
    position: relative;
    border-bottom: 1px solid var(--color-line);
}

.tr:hover {
    background: var(--color-surface-hover);
}

.tr--head,
.tr--head:hover {
    background: none;
    border-bottom-color: var(--color-line-strong);
}

.tr.sel {
    background: var(--color-surface-selected);
}

.tr.sub {
    background: var(--color-surface-sub);
}

.tr.sub:hover {
    background: var(--color-surface-sub-hover);
}

.tr.sub .td {
    min-height: 52px;
}

.tr--note {
    border-bottom-color: var(--color-line-strong);
}

.tr--total,
.tr--total:hover {
    border-bottom: 0;
    background: var(--color-surface-muted);
    font-weight: var(--weight-bold);
}

.th {
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
    font-weight: var(--weight-medium);
    padding: var(--space-6) var(--space-6) var(--space-5);
    display: flex;
    align-items: flex-end;
    gap: var(--space-1);
    line-height: 1.3;
}

.th--end {
    justify-content: flex-end;
}

.th__sub {
    font-size: var(--size-xs);
}

.td {
    padding: var(--space-5) var(--space-6);
    font-size: var(--size-base);
    white-space: nowrap;
    display: flex;
    align-items: center;
    min-height: 60px;
}

.r {
    justify-content: flex-end;
    text-align: right;
}

.axisL {
    border-right: 1px solid var(--color-line-axis);
}

.td--name {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 5px;
    white-space: normal;
}

.td--endpoint {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 3px;
    white-space: normal;
    padding-left: 34px;
}

.td--gap {
    gap: var(--space-4);
}

.td--net {
    color: var(--color-ink-soft);
}

.td--profit {
    font-weight: var(--weight-bold);
}

.td--profit-sub {
    font-weight: var(--weight-semibold);
}

.tr.sub .v,
.tr.sub .td--net,
.tr.sub .td--profit,
.td--small {
    font-size: var(--size-md-plus);
}

.td--dash {
    color: var(--color-secondary);
    font-weight: var(--weight-regular);
}

.td--note {
    grid-column: 1 / -1;
    padding-left: 34px;
    min-height: 40px;
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
    white-space: normal;
}

.tr.sub .td--note {
    min-height: 40px;
}

.loss {
    color: var(--color-loss);
}

.rowbtn {
    border: 0;
    background: none;
    padding: 0;
    cursor: pointer;
    font-weight: var(--weight-semibold);
    font-size: var(--size-base-plus);
    text-align: left;
    color: var(--color-ink);
    display: flex;
    align-items: center;
    gap: var(--space-4);
}

/* The whole row is the click target; the button stays the one control. */
.rowbtn::after {
    content: '';
    position: absolute;
    inset: 0;
}

.chev {
    flex: none;
    fill: none;
    stroke: var(--color-secondary);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform var(--motion-fast);
}

.chev--open {
    transform: rotate(90deg);
}

.pills {
    display: flex;
    gap: var(--space-2);
    padding-left: 22px;
}

.ep__name {
    font-size: var(--size-md-plus);
    font-weight: var(--weight-semibold);
}

.ep__meta {
    font-size: var(--size-sm);
    color: var(--color-secondary);
}

.v--sold {
    width: 62px;
}

.v--bought {
    width: 70px;
    text-align: right;
}

/* A side the company has no account on: "—" in secondary ink (AA on every row background). */
.v--none {
    color: var(--color-secondary);
}

.track {
    flex: 1;
    display: flex;
}

.track--sold {
    justify-content: flex-end;
}

.bar {
    display: block;
    height: 16px;
}

.bar--sub {
    height: 10px;
}

.bar--sold {
    background: var(--color-sold);
    border-radius: var(--radius-sm) 0 0 var(--radius-sm);
}

.bar--bought {
    background: var(--color-bought);
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

.bar--sub.bar--sold {
    border-radius: var(--radius-xs) 0 0 var(--radius-xs);
}

.bar--sub.bar--bought {
    border-radius: 0 var(--radius-xs) var(--radius-xs) 0;
}

.ctable__foot {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4) var(--space-10);
    justify-content: space-between;
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.ctable__note {
    margin: 0;
    max-width: 72ch;
    line-height: 1.5;
}

@media (prefers-reduced-motion: reduce) {
    .chev {
        transition: none;
    }
}
</style>
