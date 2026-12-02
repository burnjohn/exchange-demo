<template>
    <div class="sheet">
        <section v-if="show === 'color'" aria-labelledby="tok-color">
            <h2 id="tok-color" class="sheet__title">Colour</h2>
            <ul class="sheet__grid">
                <li v-for="c in colours" :key="c.name" class="sheet__colour">
                    <span class="sheet__swatch" :style="{ background: c.css }" aria-hidden="true"></span>
                    <span class="sheet__name">{{ c.name }}</span>
                    <code class="sheet__value num">{{ c.value }}</code>
                </li>
            </ul>
        </section>

        <section v-if="show === 'contrast'" aria-labelledby="tok-contrast">
            <h2 id="tok-contrast" class="sheet__title">Text contrast, WCAG AA ≥ 4.5:1</h2>
            <ul class="sheet__pairs">
                <li v-for="p in pairs" :key="p.fg + p.bg" class="sheet__pair" :style="{ background: p.bgCss, color: p.fgCss }">
                    <span>{{ p.fg }} on {{ p.bg }}</span>
                    <span class="num">{{ p.ratio }}:1</span>
                </li>
            </ul>
        </section>

        <section v-if="show === 'type'" aria-labelledby="tok-type">
            <h2 id="tok-type" class="sheet__title">Type: Archivo</h2>
            <p class="sheet__hero wide num">$268.4K</p>
            <p class="sheet__note">Headline numbers: expanded width (wdth 125), weight 800, tabular figures.</p>
            <table class="sheet__table">
                <caption class="sr-only">Type scale</caption>
                <thead>
                    <tr><th scope="col">Token</th><th scope="col">Size</th><th scope="col">Sample</th></tr>
                </thead>
                <tbody>
                    <tr v-for="s in sizes" :key="s.name">
                        <td>{{ s.name }}</td>
                        <td class="num">{{ s.value }}</td>
                        <td :style="{ fontSize: s.css }" class="num">Bought from us $1,312.9K</td>
                    </tr>
                </tbody>
            </table>
        </section>

        <section v-if="show === 'space'" aria-labelledby="tok-space">
            <h2 id="tok-space" class="sheet__title">Spacing and radius</h2>
            <ul class="sheet__list">
                <li v-for="s in spaces" :key="s.name" class="sheet__row">
                    <span class="sheet__name num">space-{{ s.name }} · {{ s.value }}</span>
                    <span class="sheet__bar" :style="{ width: s.css }" aria-hidden="true"></span>
                </li>
            </ul>
            <ul class="sheet__list sheet__list--radius">
                <li v-for="r in radii" :key="r.name" class="sheet__row">
                    <span class="sheet__corner" :style="{ borderRadius: r.css }" aria-hidden="true"></span>
                    <span class="sheet__name num">radius-{{ r.name }} · {{ r.value }}</span>
                </li>
            </ul>
            <p class="sheet__note">
                Focus ring: <button type="button" class="sheet__focus">Focus me</button> ({{ focusText }})
            </p>
        </section>
    </div>
</template>

<script setup>
import { contrast, TEXT_PAIRS } from './contrast.js';
import { color, focus, radius, size, space } from './tokens.js';

defineProps({
    show: { type: String, required: true, validator: (v) => ['color', 'contrast', 'type', 'space'].includes(v) },
});

const entries = (group, values) => Object.entries(values).map(([name, value]) => ({ name, value, css: `var(--${group}-${name})` }));

const colours = entries('color', color);
const sizes = entries('size', size);
const spaces = entries('space', space);
const radii = entries('radius', radius);
const pairs = TEXT_PAIRS.map(([fg, bg]) => ({
    fg,
    bg,
    fgCss: `var(--color-${fg})`,
    bgCss: `var(--color-${bg})`,
    ratio: contrast(color[fg], color[bg]).toFixed(1),
}));
const focusText = `${focus.width} solid ${focus.color}, offset ${focus.offset}`;
</script>

<style scoped>
.sheet {
    padding: var(--space-10);
    font-family: var(--font-family);
    color: var(--color-ink);
}

.sheet__title {
    margin: 0 0 var(--space-8);
    font-size: var(--size-2xl);
    font-weight: var(--weight-semibold);
}

.sheet__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: var(--space-6);
    margin: 0;
    padding: 0;
    list-style: none;
}

.sheet__colour {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-5);
    background: var(--color-surface);
    border-radius: var(--radius-card);
}

.sheet__swatch {
    display: block;
    height: 48px;
    border-radius: var(--radius-control);
    box-shadow: inset 0 0 0 1px var(--color-line);
}

.sheet__name {
    font-size: var(--size-md);
    font-weight: var(--weight-semibold);
}

.sheet__value {
    font-size: var(--size-sm);
    color: var(--color-secondary);
}

.sheet__pairs {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
}

.sheet__pair {
    display: flex;
    justify-content: space-between;
    padding: var(--space-6);
    border-radius: var(--radius-control);
    box-shadow: inset 0 0 0 1px var(--color-line);
    font-size: var(--size-base);
}

.sheet__hero {
    margin: 0;
    font-size: var(--size-hero);
    font-weight: var(--weight-heavy);
    line-height: 0.95;
    letter-spacing: -0.025em;
}

.sheet__note {
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.sheet__table {
    border-collapse: collapse;
    background: var(--color-surface);
    border-radius: var(--radius-card);
}

.sheet__table th,
.sheet__table td {
    padding: var(--space-3) var(--space-6);
    border-bottom: 1px solid var(--color-line);
    text-align: left;
}

.sheet__table th {
    font-size: var(--size-sm-plus);
    font-weight: var(--weight-medium);
    color: var(--color-secondary);
}

.sheet__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0 0 var(--space-10);
    padding: 0;
    list-style: none;
}

.sheet__list--radius {
    flex-direction: row;
    flex-wrap: wrap;
    gap: var(--space-8);
}

.sheet__row {
    display: flex;
    align-items: center;
    gap: var(--space-6);
}

.sheet__bar {
    display: block;
    height: 12px;
    background: var(--color-bought);
}

.sheet__corner {
    display: block;
    width: 48px;
    height: 48px;
    background: var(--color-surface);
    border: 1px solid var(--color-line-strong);
}

.sheet__focus {
    min-height: var(--layout-control-height);
    padding: 0 var(--space-7);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    cursor: pointer;
}
</style>
