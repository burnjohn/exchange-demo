// Seller cabinet, My sales (canvas Seller), opened as Seller · StreamNest TV: a new seller (first month Oct 2026).
import { expect, userEvent, waitFor, within } from '@storybook/test';
import SellerCabinet from './SellerCabinet.vue';
import { errorPlay, loadingPlay, messagePlay } from '../statePlays.js';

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
        await canvas.findByRole('heading', { name: 'Where the traffic goes' }, { timeout: 4000 }); // the screenshot is taken with the traffic in
    },
};

export const YourTraffic = {
    name: 'Your traffic, new seller: no Wins step, changes say New, own revenue · AC-6',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const root = await canvas.findByRole('region', { name: 'Your traffic' }, { timeout: 4000 });
        const section = within(root);
        await section.findByRole('heading', { name: 'Where the traffic goes' }, { timeout: 4000 });
        await expect(section.getByRole('heading', { name: 'Your revenue by hour and weekday' })).toBeInTheDocument();
        await expect(root).toHaveTextContent('Requests you sent');
        await expect(root).not.toHaveTextContent('Wins');
        await expect(section.getAllByText('New').length).toBeGreaterThan(0);
        await expect(root).not.toHaveTextContent(/Top 5|Net profit|Concentration/);
        await expect(root).toHaveTextContent('United Kingdom');
        await userEvent.click(section.getByRole('button', { name: 'Impressions' }));
        await waitFor(() => expect(section.getByRole('heading', { name: 'Impressions by country' })).toBeInTheDocument(), { timeout: 4000 });
    },
};

// States (spec AC-14, redesign AC-3): copy of financial-report-views.md §6, set through `parameters.scenario`.
export const Loading = {
    name: 'Loading skeleton · AC-3',
    tags: ['screen'],
    parameters: { scenario: 'loading' },
    play: loadingPlay('Loading Sep–Nov 2026…'),
};

export const Empty = {
    name: 'Nothing in the period · AC-3',
    tags: ['screen'],
    parameters: { scenario: 'empty' },
    play: messagePlay('No sales in Sep–Nov 2026. Try a longer period.'),
};

export const NoData = {
    name: 'No statistics for the period · AC-3',
    tags: ['screen'],
    parameters: { scenario: 'no-data' },
    play: messagePlay('No statistics for Sep–Nov 2026.', { role: 'button', name: 'Use the earliest available period' }),
};

export const LoadError = {
    name: 'Error, filters kept, Try again · AC-3',
    tags: ['screen'],
    parameters: { scenario: 'error' },
    play: errorPlay,
};

export const NoExchangeOnlyCards = {
    name: 'No share card and no link to What changed · AC-31',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        await waitFor(() => expect(canvasElement).toHaveTextContent('Sep–Nov 2026'), { timeout: 4000 });
        const canvas = within(canvasElement);
        await expect(canvasElement.querySelector('[data-test="share-card"]')).toBeNull();
        await expect(canvas.queryByText(/share of the period/)).toBeNull();
        await expect(canvas.queryByRole('link', { name: /What changed/ })).toBeNull();
    },
};
