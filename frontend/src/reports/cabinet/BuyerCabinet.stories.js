// Buyer cabinet, My purchases (canvas Buyer), opened as Buyer · Apex Demand. The screen has no props: persona and
// company come from the actor of the data layer (`parameters.persona`), states from `parameters.scenario`.
import { expect, userEvent, waitFor, within } from '@storybook/test';
import BuyerCabinet from './BuyerCabinet.vue';

export default {
    title: 'Screens/Buyer cabinet',
    component: BuyerCabinet,
    parameters: { layout: 'fullscreen', persona: 'buyer-apex' },
};

export const MyPurchases = {
    name: 'My purchases, Apex Demand · AC-20, AC-23, AC-26',
    tags: ['screen'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await waitFor(() => expect(canvasElement).toHaveTextContent('$231,400'), { timeout: 4000 });
        await expect(canvas.getByRole('link', { name: 'Apex Demand Buyer' })).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('You bought, Sep–Nov 2026');
        await expect(canvasElement).toHaveTextContent(/vs Jun–Aug 2026 \(\$218,100\)/);
        await expect(canvasElement).toHaveTextContent('Average CPM you paid');
        await expect(canvasElement).toHaveTextContent('December so far: $5,100. Not in the chart until the month is complete.');
        await expect(canvas.queryByRole('button', { name: /^Dec 2026/ })).toBeNull();
        const table = canvas.getByRole('table', { name: 'Your purchases by month' });
        await expect(within(table).getAllByRole('row')).toHaveLength(5);
    },
};

export const ShowAsTable = {
    name: 'Show as table and month readout · AC-24',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await waitFor(() => expect(canvasElement).toHaveTextContent('$231,400'), { timeout: 4000 });
        await expect(canvasElement.querySelector('[data-test="summary"]')).toHaveTextContent(/^Spend by month, Dec 2025 – Nov 2026, Dec 2025 to Nov 2026: highest/);
        const readout = canvasElement.querySelector('[data-test="readout"]');
        canvas.getByRole('button', { name: /^Oct 2026/ }).focus();
        await waitFor(() => expect(readout).toHaveTextContent(/^Oct 2026/));
        await userEvent.click(canvas.getByRole('link', { name: 'Show as table' }));
        await waitFor(() => expect(canvas.getByRole('table', { name: 'Your purchases by month' })).toHaveFocus());
    },
};
