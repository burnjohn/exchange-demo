// Both-sided cabinet, My numbers (canvas Both), opened as Both · BrightBid.
import { expect, userEvent, waitFor, within } from '@storybook/test';
import BothCabinet from './BothCabinet.vue';
import { errorPlay, loadingPlay, messagePlay } from '../statePlays.js';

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
        await canvas.findByRole('heading', { name: 'Where the traffic goes' }, { timeout: 4000 }); // the screenshot is taken with the traffic in
    },
};

export const YourTrafficSides = {
    name: 'Your traffic: As a seller first, a switch to As a buyer changes side and colour · AC-7, AC-23',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const root = await canvas.findByRole('region', { name: 'Your traffic' }, { timeout: 4000 });
        const section = within(root);
        await section.findByRole('heading', { name: 'Where the traffic goes' }, { timeout: 4000 });
        const seller = section.getByRole('button', { name: 'As a seller' });
        await expect(seller).toHaveAttribute('aria-pressed', 'true');
        await expect(section.getByRole('heading', { name: 'Your revenue by hour and weekday' })).toBeInTheDocument();
        await expect(root).toHaveTextContent('Requests you sent');
        await expect(root).not.toHaveTextContent('Wins');
        await userEvent.click(section.getByRole('button', { name: 'As a buyer' }));
        await waitFor(() => expect(section.getByRole('heading', { name: 'Your spend by hour and weekday' })).toBeInTheDocument(), { timeout: 4000 });
        await expect(section.getByRole('button', { name: 'As a buyer' })).toHaveAttribute('aria-pressed', 'true');
        await expect(root).toHaveTextContent('Wins');
        await expect(root).not.toHaveTextContent(/Top 5|Net profit|Concentration/);
        await userEvent.click(section.getByRole('button', { name: 'Impressions' }));
        await waitFor(() => expect(section.getByRole('heading', { name: 'Impressions by hour and weekday' })).toBeInTheDocument(), { timeout: 4000 });
        await expect(section.getByRole('button', { name: 'As a buyer' })).toHaveAttribute('aria-pressed', 'true');
    },
};

export const MonthReadout = {
    name: 'Month readout on focus · AC-25',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await waitFor(() => expect(canvasElement).toHaveTextContent('−$167,200'), { timeout: 4000 });
        const readout = canvasElement.querySelector('.hero [aria-live="polite"]');
        await expect(readout).toHaveTextContent('Nov 2026: sold $20,900, bought $78,500');
        canvas.getByRole('button', { name: /^Sep 2026/ }).focus();
        await waitFor(() => expect(readout).toHaveTextContent(/^Sep 2026: sold \$19,900/));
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
    play: messagePlay('No activity in Sep–Nov 2026.'),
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
