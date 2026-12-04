// Buyer cabinet, My purchases (canvas Buyer), opened as Buyer · Apex Demand. The screen has no props: persona and
// company come from the actor of the data layer (`parameters.persona`), states from `parameters.scenario`.
import { expect, userEvent, waitFor, within } from '@storybook/test';
import BuyerCabinet from './BuyerCabinet.vue';
import { errorPlay, loadingPlay, messagePlay } from '../statePlays.js';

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
        await canvas.findByRole('heading', { name: 'Where the traffic goes' }, { timeout: 4000 }); // the screenshot is taken with the traffic in
    },
};

export const YourTraffic = {
    name: 'Your traffic: own spend, Wins, no margin and no concentration · AC-6',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const root = await canvas.findByRole('region', { name: 'Your traffic' }, { timeout: 4000 });
        const section = within(root);
        await section.findByRole('heading', { name: 'Where the traffic goes' }, { timeout: 4000 });
        await expect(section.getByRole('heading', { name: 'Your spend by hour and weekday' })).toBeInTheDocument();
        await expect(section.getByRole('heading', { name: 'Your spend by country' })).toBeInTheDocument();
        await expect(section.getByRole('heading', { name: 'Your spend by device' })).toBeInTheDocument();
        await expect(root).toHaveTextContent('Wins');
        await expect(root).toHaveTextContent('Only your own traffic. You never see what the other side paid, the exchange margin or other companies.');
        await expect(root).not.toHaveTextContent(/Top 5|Net profit|Concentration/);
        // Names, not codes (the reference lists), and the measure switch with its tip.
        await expect(root).toHaveTextContent('United States');
        await expect(root).not.toHaveTextContent('Other device');
        await expect(section.getByRole('button', { name: 'About Measure' })).toBeInTheDocument();
        await userEvent.click(section.getByRole('button', { name: 'Impressions' }));
        await waitFor(() => expect(section.getByRole('heading', { name: 'Impressions by hour and weekday' })).toBeInTheDocument(), { timeout: 4000 });
        await expect(section.getByRole('heading', { name: 'Impressions by country' })).toBeInTheDocument();
    },
};

export const ShowAsTable = {
    name: 'Show as table and month readout · AC-24',
    tags: ['layout'],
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

// A both-sided company opens its own purchases from My numbers: the store runs them as buyer (review R1 #1).
export const BothOpensMyPurchases = {
    name: 'Both opens My purchases, BrightBid',
    tags: ['layout'],
    parameters: { persona: 'both-brightbid' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await waitFor(() => expect(canvasElement).toHaveTextContent('$228,400'), { timeout: 4000 });
        await expect(canvasElement).not.toHaveTextContent('This report is not available');
        const nav = within(canvas.getByRole('navigation', { name: 'Cabinet' }));
        await expect(nav.getByRole('link', { name: 'My purchases' })).toHaveAttribute('aria-current', 'page');
        await expect(nav.getByRole('link', { name: 'My numbers' })).not.toHaveAttribute('aria-current');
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
    play: messagePlay('No purchases in Sep–Nov 2026. Try a longer period.'),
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
