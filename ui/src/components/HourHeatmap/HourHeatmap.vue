<template>
    <ChartCard :title="title" :lead="lead" :level="level" :sentence="sentence" :table="table" :table-label="title">
        <div class="heat" :style="{ '--tone': color }">
            <p class="heat__readout num" aria-live="polite" data-test="readout">{{ readout || 'Hover or focus a cell to read its value.' }}</p>
            <div ref="grid" class="heat__scroll">
                <div role="grid" :aria-label="aria" class="heat__grid" @keydown="onKey">
                    <div v-for="row in rows" :key="row.day" role="row" class="heat__row">
                        <span role="rowheader" class="heat__day" :title="row.name">{{ row.short }}</span>
                        <span v-if="row.empty" role="gridcell" class="heat__empty" data-test="empty-day">{{ row.emptyText }}</span>
                        <template v-else>
                            <span v-for="cell in row.cells" :key="cell.hour" role="gridcell" class="heat__slot">
                                <button
                                    type="button"
                                    class="heat__cell"
                                    :class="{ 'heat__cell--loss': cell.loss }"
                                    :style="cell.loss ? { background: `color-mix(in srgb, var(--color-loss) ${cell.level}%, var(--color-surface))` } : { background: `color-mix(in srgb, var(--tone) ${cell.level}%, var(--color-surface))` }"
                                    :tabindex="isActive(cell) ? 0 : -1"
                                    :aria-label="cell.label"
                                    :data-cell="`${cell.day}-${cell.hour}`"
                                    @mouseenter="show(cell)"
                                    @focus="onFocus(cell)"
                                ></button>
                            </span>
                        </template>
                    </div>
                    <div class="heat__row heat__row--hours" aria-hidden="true">
                        <span></span>
                        <span v-for="h in 24" :key="h" class="heat__hour num">{{ (h - 1) % 3 === 0 ? String(h - 1).padStart(2, '0') : '' }}</span>
                    </div>
                </div>
            </div>
            <div class="heat__legend" aria-hidden="true">
                <span class="num">{{ minText }}</span>
                <span class="heat__ramp"></span>
                <span class="num">{{ maxText }}</span>
                <span v-if="hasLoss" class="heat__loss"><i class="heat__swatch"></i>Loss</span>
            </div>
        </div>
    </ChartCard>
</template>

<script setup>
// Hour × weekday heatmap (traffic spec 2026-12-03-traffic-charts-v2 AC-12 … AC-15, AC-25): a 7 × 24 grid of the average
// per day of each weekday, in one hue of the side's colour (ink for the exchange), a loss cell in the loss colour, a
// min–max legend, an aria-live readout of the hovered or focused cell and the same numbers as a table. A weekday the
// period does not contain is an empty row with a sentence. Keyboard: one cell is in the tab order, the arrows, Home and
// End move between the cells. Every value, label and sentence arrives in the props (reports/traffic.js heatmapView).
import { computed, nextTick, ref } from 'vue';
import ChartCard from '../ChartCard/ChartCard.vue';

const TONES = { ink: 'var(--color-ink)', bought: 'var(--color-bought)', sold: 'var(--color-sold)' };

const props = defineProps({
    /** heatmapView().rows: [{ day, short, name, empty, emptyText, cells: [{ day, hour, level, loss, label }] }] */
    rows: { type: Array, required: true },
    title: { type: String, required: true },
    /** "Average per day of each weekday, Sep–Nov 2026. Hours in UTC." */
    lead: { type: String, default: '' },
    /** Accessible name of the grid: what it shows, with its peak and weakest cell. */
    aria: { type: String, required: true },
    minText: { type: String, default: '' },
    maxText: { type: String, default: '' },
    hasLoss: { type: Boolean, default: false },
    sentence: { type: String, default: '' },
    tone: { type: String, default: 'ink', validator: (v) => ['ink', 'bought', 'sold'].includes(v) },
    table: { type: Object, default: null },
    level: { type: Number, default: 2 },
});

const color = computed(() => TONES[props.tone]);
const readout = ref('');
const grid = ref(null);

const first = computed(() => {
    const row = props.rows.find((r) => !r.empty);
    return row ? { day: row.day, hour: 0 } : { day: -1, hour: -1 };
});
const active = ref(null);
const isActive = (cell) => {
    const at = active.value && props.rows.some((r) => !r.empty && r.day === active.value.day) ? active.value : first.value;
    return cell.day === at.day && cell.hour === at.hour;
};

function show(cell) {
    readout.value = cell.label;
}

function onFocus(cell) {
    active.value = { day: cell.day, hour: cell.hour };
    show(cell);
}

function focusCell(day, hour) {
    const button = grid.value && grid.value.querySelector(`[data-cell="${day}-${hour}"]`);
    if (button) nextTick(() => button.focus());
}

/** Arrows move by one cell (skipping empty weekdays), Home and End go to the ends of the row. */
function onKey(event) {
    const target = event.target;
    const at = target && target.dataset && target.dataset.cell;
    if (!at) return;
    const [day, hour] = at.split('-').map(Number);
    const days = props.rows.filter((r) => !r.empty).map((r) => r.day);
    const index = days.indexOf(day);
    let next = null;
    if (event.key === 'ArrowRight') next = [day, Math.min(23, hour + 1)];
    else if (event.key === 'ArrowLeft') next = [day, Math.max(0, hour - 1)];
    else if (event.key === 'ArrowDown') next = [days[Math.min(days.length - 1, index + 1)], hour];
    else if (event.key === 'ArrowUp') next = [days[Math.max(0, index - 1)], hour];
    else if (event.key === 'Home') next = [day, 0];
    else if (event.key === 'End') next = [day, 23];
    if (!next) return;
    event.preventDefault();
    focusCell(next[0], next[1]);
}
</script>

<style scoped>
.heat {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
}

.heat__readout {
    margin: 0;
    min-height: 22px;
    font-size: var(--size-base);
    color: var(--color-ink-soft);
}

.heat__scroll {
    overflow-x: auto;
    padding: var(--space-2);
}

.heat__grid {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 640px;
}

.heat__row {
    display: grid;
    grid-template-columns: 40px repeat(24, minmax(0, 1fr));
    gap: 3px;
    align-items: center;
}

.heat__row--hours {
    margin-top: var(--space-2);
}

.heat__day {
    font-size: var(--size-sm);
    color: var(--color-secondary);
}

.heat__slot {
    display: block;
}

.heat__cell {
    display: block;
    width: 100%;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    cursor: pointer;
}

.heat__cell:hover {
    box-shadow: 0 0 0 2px var(--color-ink);
}

.heat__empty {
    grid-column: 2 / span 24;
    display: flex;
    align-items: center;
    height: 28px;
    padding: 0 var(--space-6);
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--radius-sm);
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.heat__hour {
    text-align: center;
    font-size: var(--size-2xs);
    color: var(--color-secondary);
}

.heat__legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-4);
    font-size: var(--size-sm-plus);
    color: var(--color-secondary);
}

.heat__ramp {
    display: block;
    width: 140px;
    height: 10px;
    border-radius: var(--radius-xs);
    background: linear-gradient(90deg, color-mix(in srgb, var(--tone) 8%, var(--color-surface)), color-mix(in srgb, var(--tone) 95%, var(--color-surface)));
}

.heat__loss {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    margin-left: var(--space-6);
}

.heat__swatch {
    display: inline-block;
    width: 14px;
    height: 10px;
    border-radius: var(--radius-xs);
    background: var(--color-loss);
}
</style>
