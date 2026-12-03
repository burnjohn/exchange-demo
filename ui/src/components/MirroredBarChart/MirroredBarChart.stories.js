import { expect, waitFor, within } from '@storybook/test';
import MirroredBarChart from './MirroredBarChart.vue';
import { brightBidMonths, exchangeMonths } from '../charts/storyMonths.js';

export default {
    title: 'Kit/Charts/MirroredBarChart',
    component: MirroredBarChart,
    parameters: { layout: 'padded' },
    render: (args) => ({
        components: { MirroredBarChart },
        data: () => ({ args }),
        template:
            '<div style="background:var(--color-surface);border-radius:var(--radius-card);padding:clamp(22px,3.4vw,44px);max-width:760px"><MirroredBarChart v-bind="args" /></div>',
    }),
};

export const Exchange = {
    name: 'Bought above, sold below one $0 axis · AC-6',
    args: { months: exchangeMonths },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getAllByRole('button')).toHaveLength(12);
        await expect(canvas.getByText('$0')).toBeInTheDocument();
        await expect(canvas.getByText('Selected period')).toBeInTheDocument();
        // Layout guard: a <button> column must give its bars width (Chromium's button default is align-items: flex-start).
        const bar = canvasElement.querySelectorAll('[data-test="bar-up"]')[11];
        await expect(bar.getBoundingClientRect().width).toBeGreaterThan(10);
    },
};

export const Readout = {
    name: 'Focus a month: readout announced · AC-7, AC-35',
    args: { months: exchangeMonths },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const readout = canvasElement.querySelector('[aria-live="polite"]');
        await expect(readout).toHaveTextContent('Nov 2026: bought $447.2K, sold $319.4K, gross $127.8K, net profit $94.5K');
        canvas.getByRole('button', { name: /^Sep 2026/ }).focus();
        await waitFor(() =>
            expect(readout).toHaveTextContent('Sep 2026: bought $428.6K, sold $306.9K, gross $121.7K, net profit $84.9K'),
        );
    },
};

export const CurrentMonth = {
    name: 'Current month left out: "so far" · AC-23',
    args: { months: exchangeMonths, partialMonth: { label: 'December', value: 98400 } },
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent(
            'December so far: $98.4K. Not in the chart until the month is complete.',
        );
        await expect(within(canvasElement).queryByRole('button', { name: /^Dec 2026/ })).toBeNull();
    },
};

export const BothSides = {
    name: 'Both sides cabinet: sold and bought · AC-25',
    args: {
        months: brightBidMonths,
        title: 'Sold and bought by month, Dec 2025 – Nov 2026',
        legendUp: 'Bought, above',
        legendDown: 'Sold, below',
        fields: [
            { key: 'sold', label: 'sold' },
            { key: 'bought', label: 'bought' },
        ],
        format: 'full',
        plotHeight: 190,
        partialMonth: { label: 'December', value: 21300 },
    },
    play: async ({ canvasElement }) => {
        await expect(canvasElement.querySelector('[aria-live="polite"]')).toHaveTextContent(
            'Nov 2026: sold $20,900, bought $78,500',
        );
    },
};

export const Mini = {
    name: 'Side panel: 12 months, one scale · AC-14',
    args: {
        months: brightBidMonths,
        variant: 'mini',
        headingTag: 'h3',
        title: 'Sold and bought by month',
        plotHeight: 104,
        ariaLabel: 'BrightBid, sold and bought by month, Dec 2025 to Nov 2026',
        caption: 'Bought above the line, sold below, on one dollar scale. Darker months are the selected period.',
    },
    render: (args) => ({
        components: { MirroredBarChart },
        data: () => ({ args }),
        template:
            '<div style="background:var(--color-surface);border-radius:var(--radius-card);padding:26px 24px;max-width:390px"><MirroredBarChart v-bind="args" /></div>',
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('img', { name: /BrightBid, sold and bought/ })).toBeInTheDocument();
        await expect(canvas.queryAllByRole('button')).toHaveLength(0);
    },
};
