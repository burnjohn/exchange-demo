import { expect, waitFor, within } from '@storybook/test';
import SideBarChart from './SideBarChart.vue';
import { apexMonths, streamNestMonths } from '../charts/storyMonths.js';

export default {
    title: 'Kit/Charts/SideBarChart',
    component: SideBarChart,
    parameters: { layout: 'padded' },
    render: (args) => ({
        components: { SideBarChart },
        data: () => ({ args }),
        template:
            '<div style="background:var(--color-surface);border-radius:var(--radius-card);padding:clamp(22px,3.4vw,44px);max-width:720px"><SideBarChart v-bind="args" /></div>',
    }),
};

export const Buyer = {
    name: 'Spend from $0, Show as table · AC-20, AC-24',
    args: {
        months: apexMonths,
        valueKey: 'bought',
        title: 'Spend by month, Dec 2025 – Nov 2026',
        partialMonth: { label: 'December', value: 5100 },
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('link', { name: 'Show as table' })).toHaveAttribute('href', '#table');
        const bars = canvasElement.querySelectorAll('[data-test="bar"]');
        await expect(bars[11].getBoundingClientRect().width).toBeGreaterThan(10);
        await expect(canvasElement.querySelector('[data-test="summary"]')).toHaveTextContent(
            'highest $79,800 in Nov 2026, lowest $58,900 in Jan 2026',
        );
        canvas.getByRole('button', { name: /^Oct 2026/ }).focus();
        await waitFor(() =>
            expect(canvasElement.querySelector('[aria-live="polite"]')).toHaveTextContent(
                'Oct 2026: you bought $77,300, 32.4M impressions',
            ),
        );
    },
};

export const CurrentMonth = {
    name: 'Current month as "so far" · AC-23',
    args: { ...Buyer.args },
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent('December so far: $5,100. Not in the chart until the month is complete.');
        await expect(within(canvasElement).getAllByRole('button')).toHaveLength(12);
    },
};

export const NewSeller = {
    name: 'Empty months as a baseline: No sales before · AC-21, AC-22',
    args: {
        months: streamNestMonths,
        valueKey: 'sold',
        title: 'Earnings by month, Dec 2025 – Nov 2026',
        partialMonth: { label: 'December', value: 2300 },
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('No sales before Oct 2026')).toBeInTheDocument();
        canvas.getByRole('button', { name: 'Sep 2026: no sales' }).focus();
        await waitFor(() =>
            expect(canvasElement.querySelector('[aria-live="polite"]')).toHaveTextContent('Sep 2026: no sales yet'),
        );
    },
};
