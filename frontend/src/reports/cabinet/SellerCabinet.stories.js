// Seller cabinet, My sales (canvas Seller), opened as Seller · StreamNest TV: a new seller (first month Oct 2026).
import { expect, waitFor, within } from '@storybook/test';
import SellerCabinet from './SellerCabinet.vue';

export default {
    title: 'Screens/Seller cabinet',
    component: SellerCabinet,
    parameters: { layout: 'fullscreen', persona: 'seller-streamnest' },
};

export const MySalesNewSeller = {
    name: 'My sales, new seller StreamNest TV · AC-21, AC-22, AC-26',
    tags: ['screen'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await waitFor(() => expect(canvasElement).toHaveTextContent('You sold, Sep–Nov 2026'), { timeout: 4000 });
        await expect(canvas.getByRole('link', { name: 'StreamNest TV Seller' })).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('You started selling in Oct 2026');
        await expect(canvasElement).toHaveTextContent('No sales before Oct 2026');
        await expect(canvasElement).toHaveTextContent('Impressions sold');
        await expect(canvasElement).toHaveTextContent('Average CPM you earned');
        // "New" once in the hero card: the tiles carry no pill of their own (canvas Seller).
        const hero = canvas.getByRole('region', { name: 'What you sold, Sep–Nov 2026' });
        await expect(within(hero).getAllByText('New')).toHaveLength(1);
        await expect(canvas.getByRole('table', { name: 'Your sales by month' })).toBeInTheDocument();
    },
};
