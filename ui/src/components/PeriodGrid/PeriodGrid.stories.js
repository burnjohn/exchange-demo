import { expect, userEvent, waitFor, within } from '@storybook/test';
import PeriodGrid from './PeriodGrid.vue';
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue';
import { METRIC_OPTIONS, TITLES, byPeriod } from './storyPeriods.js';

const common = { previousLabel: 'Dec – May', totalLabel: 'Total, 24 companies' };

export default {
    title: 'Kit/PeriodGrid',
    component: PeriodGrid,
    parameters: { layout: 'padded' },
    render: (args) => ({
        components: { PeriodGrid },
        data: () => ({ args }),
        template: '<div style="max-width:1344px"><PeriodGrid v-bind="args" /></div>',
    }),
};

export const NetProfit = {
    name: 'Net profit by month: two hues around zero · AC-16, AC-17',
    args: { ...byPeriod('netProfit'), ...common, ariaLabel: `${TITLES.netProfit}, Jun – Nov 2026` },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getAllByRole('columnheader').map((h) => h.textContent.trim())).toEqual([
            'Company', 'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026', 'Total', 'Δ vs Dec – May',
        ]);
        await expect(canvasElement.querySelector('[data-test="legend"]')).toHaveTextContent(/Loss\s*Profit/);
        await expect(canvasElement).toHaveTextContent('Shading is a hint; every value is printed. Each column has its own scale.');
        await expect(canvasElement.querySelector('[data-test="total"]')).toHaveTextContent('Total, 24 companies');
    },
};

export const Bought = {
    name: 'Bought from us: one hue, "—" without a buyer account · AC-17, AC-19',
    args: { ...byPeriod('dspSpend'), ...common, ariaLabel: `${TITLES.dspSpend}, Jun – Nov 2026` },
    play: async ({ canvasElement }) => {
        const row = within(canvasElement).getAllByRole('row').find((r) => r.textContent.includes('BlueOrbit'));
        await expect(within(row).getAllByText('—').length).toBeGreaterThanOrEqual(6);
        await expect(canvasElement.querySelector('[data-test="legend"]')).toHaveTextContent(/Less\s*More/);
    },
};

export const SwitchMetric = {
    name: 'One metric at a time · AC-16',
    render: () => ({
        components: { PeriodGrid, SegmentedControl },
        data: () => ({ metric: 'netProfit', options: METRIC_OPTIONS, common }),
        computed: {
            grid() {
                return byPeriod(this.metric);
            },
            title() {
                return `${TITLES[this.metric]}, Jun – Nov 2026`;
            },
        },
        template: `<div style="max-width:1344px;display:flex;flex-direction:column;gap:16px">
            <div style="display:flex;flex-wrap:wrap;gap:14px 20px;align-items:flex-end;justify-content:space-between">
                <h2 class="wide" style="margin:0;font-size:var(--size-5xl);font-weight:var(--weight-heavy)">{{ title }}</h2>
                <SegmentedControl label="Metric" :options="options" :value="metric" @change="metric = $event" />
            </div>
            <PeriodGrid v-bind="{ ...grid, ...common }" :aria-label="title" />
        </div>`,
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Net (bought − sold)' }));
        await waitFor(() => expect(canvasElement.querySelector('[data-test="legend"]')).toHaveTextContent(/Sold more\s*Bought more/));
        await expect(canvas.getByRole('table')).toHaveAccessibleName('Net (bought − sold), by company and month, Jun – Nov 2026');
    },
};

export const TooMany = {
    name: 'More than 13 columns: no grid, two ways out · AC-18',
    args: { ...byPeriod('netProfit'), ...common, groupBy: 'week', guard: { tooMany: true, columns: 28 } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.queryByRole('table')).toBeNull();
        await expect(canvasElement).toHaveTextContent("28 weeks don't fit. Switch to Month, or narrow the period.");
        await expect(canvas.getByRole('button', { name: 'Switch to Month' })).toBeInTheDocument();
        await expect(canvas.getByRole('button', { name: 'Narrow the period' })).toBeInTheDocument();
    },
};
