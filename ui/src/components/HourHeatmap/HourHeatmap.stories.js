// Hour × weekday heatmap (traffic spec 2026-12-03-traffic-charts-v2 AC-12 … AC-15, AC-25). The sums are made here with
// the daily curve of the design (an evening peak at 20:00 UTC, weekends about a fifth lower), as the API sums them.
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { heatmapView } from '../../reports/traffic.js';
import HourHeatmap from './HourHeatmap.vue';

export default {
    title: 'Kit/Traffic/HourHeatmap',
    component: HourHeatmap,
};

const shape = (d, h) => {
    const hour = 0.3 + (0.7 * (1 + Math.cos(((h - 20) / 24) * 2 * Math.PI))) / 2;
    const week = d >= 5 ? 0.8 : 1 + (d === 3 ? 0.05 : 0);
    return hour * week * (0.92 + 0.16 * ((Math.sin(d * 7.3 + h * 1.7) + 1) / 2));
};

/** Sums over the period: `perDay` is the average of one hour of the largest weekday; `days` how many of each weekday. */
function sums(perDay, days) {
    return Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => Math.round(perDay * shape(d, h) * days[d])));
}

const DAYS_91 = [13, 13, 13, 13, 13, 13, 13];
const DAYS_5 = [1, 1, 1, 1, 1, 0, 0];

function props({ measure = 'money', side = 'exchange', viewer = 'exchange', tone = 'ink', perDay = 221, days = DAYS_91, periodLabel = 'Sep–Nov 2026', tweak }) {
    const values = sums(perDay, days);
    if (tweak) tweak(values);
    const view = heatmapView({ values, daysPerWeekday: days }, { measure, side, viewer, periodLabel });
    return { rows: view.rows, title: view.title, lead: view.lead, aria: view.aria, minText: view.minText, maxText: view.maxText, hasLoss: view.hasLoss, sentence: view.sentence, tone, table: view.table };
}

const story = (args, extra = {}) => ({
    ...extra,
    render: () => ({ components: { HourHeatmap }, data: () => ({ args }), template: '<div style="max-width: 1100px; padding: 20px"><HourHeatmap v-bind="args" /></div>' }),
});

export const Money = story(props({}), {
    name: 'Net profit by hour and weekday, 7 × 24, hours in UTC · AC-12',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const grid = canvas.getByRole('grid', { name: /^Net profit by hour and weekday\. Peak/ });
        await expect(within(grid).getAllByRole('row').length).toBeGreaterThanOrEqual(7);
        await expect(within(grid).getAllByRole('button')).toHaveLength(7 * 24);
        await expect(canvasElement.querySelector('[data-test="lead"]')).toHaveTextContent('Average per day of each weekday, Sep–Nov 2026. Hours in UTC.');
    },
});

export const Impressions = story(props({ measure: 'impressions', perDay: 6.01e6 / 24, tone: 'bought', side: 'buyer', viewer: 'buyer' }), {
    name: 'Impressions in the side colour · AC-14',
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByRole('heading', { name: 'Impressions by hour and weekday' })).toBeInTheDocument();
    },
});

export const OwnSpend = story(props({ side: 'buyer', viewer: 'buyer', tone: 'bought', perDay: 90 }), {
    name: 'A buyer reads its own spend · AC-12',
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByRole('heading', { name: 'Your spend by hour and weekday' })).toBeInTheDocument();
    },
});

export const LossHour = story(props({ side: 'seller', tone: 'sold', perDay: 42, tweak: (values) => { values[6][5] = -1560; } }), {
    name: 'A loss-making hour is red and reads Loss · AC-14',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const cell = canvas.getByRole('button', { name: /^Sunday, 05:00–06:00: Loss: −\$120 net profit per day$/ });
        await expect(cell).toHaveClass('heat__cell--loss');
        await userEvent.hover(cell);
        await expect(canvasElement.querySelector('[data-test="readout"]')).toHaveTextContent('Loss: −$120 net profit per day');
        await expect(canvasElement).toHaveTextContent('−$120');
    },
});

export const FiveDays = story(props({ days: DAYS_5, perDay: 120, periodLabel: 'Nov 2–6' }), {
    name: 'A 5-day period: Saturday and Sunday are empty rows with a sentence · AC-13',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const empty = canvasElement.querySelectorAll('[data-test="empty-day"]');
        await expect(empty).toHaveLength(2);
        await expect(empty[0]).toHaveTextContent('No Saturday in this period.');
        await expect(canvas.getAllByRole('button').filter((b) => b.dataset.cell)).toHaveLength(5 * 24);
        await expect(canvasElement.querySelector('[data-test="sentence"]')).toHaveTextContent('The period has no Saturday or Sunday, so those rows are empty.');
    },
});

export const KeyboardFocus = story(props({}), {
    name: 'A focused cell is read aloud in the live readout, arrows move between cells · AC-15',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const readout = canvasElement.querySelector('[data-test="readout"]');
        await expect(readout).toHaveAttribute('aria-live', 'polite');
        await userEvent.tab();
        await userEvent.tab(); // the "Show as table" button, then the grid
        const cells = canvas.getAllByRole('button').filter((b) => b.dataset.cell);
        cells[0].focus();
        await waitFor(() => expect(readout).toHaveTextContent(/^Monday, 00:00–01:00: \$\d+ net profit per day$/));
        await userEvent.keyboard('{ArrowRight}');
        await waitFor(() => expect(readout).toHaveTextContent(/^Monday, 01:00–02:00:/));
        await userEvent.keyboard('{ArrowDown}');
        await waitFor(() => expect(readout).toHaveTextContent(/^Tuesday, 01:00–02:00:/));
        await userEvent.keyboard('{End}');
        await waitFor(() => expect(readout).toHaveTextContent(/^Tuesday, 23:00–00:00:/));
    },
});

export const ShowAsTable = story(props({}), {
    name: 'Show as table: one row per hour, one column per weekday · AC-25',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Show as table' }));
        const table = canvas.getByRole('table', { name: 'Net profit by hour and weekday' });
        await expect(within(table).getAllByRole('row')).toHaveLength(25);
        await expect(within(table).getByRole('columnheader', { name: 'Sun' })).toBeInTheDocument();
    },
});
