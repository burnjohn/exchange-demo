// Both-sided cabinet, My numbers (canvas Both), opened as Both · BrightBid.
import { expect, waitFor, within } from '@storybook/test';
import BothCabinet from './BothCabinet.vue';

export default {
    title: 'Screens/Both cabinet',
    component: BothCabinet,
    parameters: { layout: 'fullscreen', persona: 'both-brightbid' },
};

export const MyNumbers = {
    name: 'My numbers, BrightBid: Sold − bought in words · AC-25, AC-26',
    tags: ['screen'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await waitFor(() => expect(canvasElement).toHaveTextContent('−$167,200'), { timeout: 4000 });
        await expect(canvasElement).toHaveTextContent('You bought $167.2K more than you sold.');
        await expect(canvasElement).toHaveTextContent('Jun–Aug 2026: −$152,900');
        const nav = within(canvas.getByRole('navigation', { name: 'Cabinet' }));
        await expect(nav.getByRole('link', { name: 'My numbers' })).toHaveAttribute('aria-current', 'page');
        await expect(nav.getByRole('link', { name: 'My sales' })).toBeInTheDocument();
        await expect(nav.getByRole('link', { name: 'My purchases' })).toBeInTheDocument();
        const table = canvas.getByRole('table', { name: 'Your sales and purchases by month' });
        await expect(table).toHaveTextContent('−$167,200');
    },
};

export const MonthReadout = {
    name: 'Month readout on focus · AC-25',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await waitFor(() => expect(canvasElement).toHaveTextContent('−$167,200'), { timeout: 4000 });
        const readout = canvasElement.querySelector('.hero [aria-live="polite"]');
        await expect(readout).toHaveTextContent('Nov 2026: sold $20,900, bought $78,500');
        canvas.getByRole('button', { name: /^Sep 2026/ }).focus();
        await waitFor(() => expect(readout).toHaveTextContent(/^Sep 2026: sold \$19,900/));
    },
};
