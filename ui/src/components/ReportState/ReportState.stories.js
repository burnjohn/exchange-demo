import { expect, userEvent, within } from '@storybook/test';
import ReportState from './ReportState.vue';

export default {
    title: 'Kit/ReportState',
    component: ReportState,
    parameters: { layout: 'padded' },
};

const withData = (args) => ({
    components: { ReportState },
    data: () => ({ args, events: [] }),
    template: `<div><ReportState v-bind="args" @retry="events.push('retry')" @clear-filters="events.push('clear-filters')"
            @show-loss-making="events.push('show-loss-making')" @earliest-period="events.push('earliest-period')">
            <section aria-label="Last loaded report" style="background:var(--color-surface);border-radius:var(--radius-card);padding:24px">
                <p style="margin:0 0 8px;color:var(--color-secondary)">Exchange net profit, Sep–Nov 2026</p>
                <p class="wide num" style="margin:0;font-size:64px;font-weight:800">$268.4K</p>
            </section>
        </ReportState><p style="font-size:13px;color:var(--color-secondary)">Last event: <span>{{ events[events.length - 1] || 'none' }}</span></p></div>`,
});

export const Loading = {
    name: 'Loading · AC-3',
    render: () => withData({ status: { state: 'loading', periodLabel: 'Sep–Nov 2026' } }),
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Loading Sep–Nov 2026…');
    },
};

export const LoadingCabinet = {
    name: 'Loading, cabinet · AC-3',
    render: () => withData({ status: { state: 'loading', periodLabel: 'Sep–Nov 2026' }, context: 'buyer' }),
};

export const EmptyFilters = {
    name: 'Empty filters · AC-3',
    render: () => withData({ status: { state: 'empty', lossMakingShown: false } }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('No companies match these filters.')).toBeInTheDocument();
        await userEvent.click(canvas.getByRole('button', { name: 'Show loss-making' }));
        await expect(canvas.getByText('show-loss-making')).toBeInTheDocument();
    },
};

export const EmptyCabinet = {
    name: 'Empty, buyer cabinet · AC-3',
    render: () => withData({ status: { state: 'empty', periodLabel: 'Sep–Nov 2026' }, context: 'buyer' }),
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText('No purchases in Sep–Nov 2026. Try a longer period.')).toBeInTheDocument();
    },
};

export const NoData = {
    name: 'No data for the period · AC-3',
    render: () => withData({ status: { state: 'no-data', periodLabel: 'Jan–Mar 2025', dataStartsLabel: 'Oct 2025' } }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('No statistics for Jan–Mar 2025. Data starts in Oct 2025.')).toBeInTheDocument();
        await userEvent.click(canvas.getByRole('button', { name: 'Use the earliest available period' }));
        await expect(canvas.getByText('earliest-period')).toBeInTheDocument();
    },
};

export const ErrorOutOfDate = {
    name: 'Error, last data out of date · AC-3',
    render: () => withData({ status: { state: 'error', stale: true } }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('alert')).toHaveTextContent("Couldn't load the report. Your filters are kept.");
        await expect(canvas.getByText('Out of date')).toBeInTheDocument();
        await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
        await expect(canvas.getByText('retry')).toBeInTheDocument();
    },
};

export const Forbidden = {
    name: 'Forbidden · AC-32',
    render: () =>
        withData({
            status: { state: 'forbidden', forbidden: { persona: 'Buyer', company: 'Apex Demand', cabinetLabel: 'My purchases' } },
            cabinetHref: '#cabinet-purchases',
        }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('This report is not available for Buyer · Apex Demand.')).toBeInTheDocument();
        await expect(canvas.getByRole('link', { name: 'Go to My purchases' })).toHaveAttribute('href', '#cabinet-purchases');
    },
};
