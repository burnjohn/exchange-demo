// Traffic (exchange; traffic spec 2026-12-03-traffic-charts-v2 AC-1 … AC-4, AC-24). Data comes from the data layer of the Storybook
// decorator (the mock `traffic` fixtures); the filters of a story are the URL's (`args.query`). Screens tagged `screen` only
// assert; interaction stories are tagged `layout`.
import { expect, userEvent, waitFor, within } from '@storybook/test';
import Traffic from './Traffic.vue';
import { errorPlay, loadingPlay, messagePlay } from '../statePlays.js';

export default {
    title: 'Screens/Exchange/Traffic',
    component: Traffic,
    parameters: { layout: 'fullscreen', persona: 'exchange' },
};

const TIMEOUT = { timeout: 4000 };
const ready = (canvasElement, title = 'Traffic of the whole exchange') => waitFor(() => expect(within(canvasElement).getByRole('heading', { level: 1 })).toHaveTextContent(title), TIMEOUT);

export const All = {
    name: 'The whole exchange: funnel, hours, countries and devices, margin and concentration · AC-1',
    tags: ['screen'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement);
        await expect(canvas.getByRole('heading', { name: 'Where the traffic goes' })).toBeInTheDocument();
        await expect(canvas.getByRole('heading', { name: 'Net profit by hour and weekday' })).toBeInTheDocument();
        await expect(canvas.getByRole('heading', { name: 'Net profit by country' })).toBeInTheDocument();
        await expect(canvas.getByRole('heading', { name: 'Net profit by device' })).toBeInTheDocument();
        await expect(canvas.getByRole('heading', { name: 'Margin and concentration, Dec 2025 – Nov 2026' })).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('Bars add up to $268.4K');
        await expect(canvasElement).toHaveTextContent('Change against Jun–Aug 2026.');
        await expect(canvas.getByRole('grid', { name: /^Net profit by hour and weekday\. Peak/ })).toBeInTheDocument();
    },
};

export const Impressions = {
    name: 'Measure Impressions: the heatmap and the bars add up impressions · AC-1',
    tags: ['screen'],
    args: { query: { measure: 'impressions' } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement);
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('heading', { name: 'Impressions by hour and weekday' })).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('Bars add up to 547M impressions');
        await expect(within(canvas.getByRole('group', { name: 'Measure for the heatmap and the bars' })).getByRole('button', { name: 'Impressions' })).toHaveAttribute('aria-pressed', 'true');
    },
};

export const NavAndFilters = {
    name: 'Traffic is current in the nav after ARPC; every filter has an info tooltip · AC-2, AC-3',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement);
        const nav = within(canvas.getByRole('navigation', { name: 'Reports' }));
        const links = nav.getAllByRole('link').map((a) => a.textContent.trim());
        await expect(links.slice(-2)).toEqual(['ARPC', 'Traffic']);
        await expect(nav.getByRole('link', { name: 'Traffic' })).toHaveAttribute('aria-current', 'page');
        const filters = within(canvas.getByRole('region', { name: 'Filters' }));
        for (const name of ['Period', 'Company and side', 'Account manager']) {
            await expect(filters.getByRole('combobox', { name })).toBeInTheDocument();
            await expect(filters.getByRole('button', { name: `About ${name}` })).toBeInTheDocument();
        }
        await expect(filters.getByRole('group', { name: 'Measure for the heatmap and the bars' })).toBeInTheDocument();
        await expect(filters.getByRole('button', { name: 'About Measure' })).toBeInTheDocument();
        await expect(filters.getByRole('button', { name: 'About Company and side' })).toHaveAccessibleDescription(/listed twice/);
    },
};

export const PickCompany = {
    name: 'Company and side: a company on both sides is listed twice · AC-3',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement);
        await userEvent.click(canvas.getByRole('combobox', { name: 'Company and side' }));
        const list = within(await canvas.findByRole('listbox', { name: 'Company and side' }));
        await expect(list.getByRole('option', { name: 'All companies' })).toBeInTheDocument();
        await expect(list.getByRole('option', { name: 'BrightBid · as a buyer' })).toBeInTheDocument();
        await expect(list.getByRole('option', { name: 'BrightBid · as a seller' })).toBeInTheDocument();
        await userEvent.click(list.getByRole('option', { name: 'Apex Demand · as a buyer' }));
        await ready(canvasElement, 'Apex Demand as a buyer');
        await waitFor(() => expect(canvasElement).toHaveTextContent('Bid requests sent to it'), TIMEOUT);
    },
};

export const CompanySide = {
    name: 'One company\'s side: its funnel and bars, margin and concentration stay exchange-wide · AC-4',
    tags: ['screen'],
    args: { query: { company: '1:buyer' } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement, 'Apex Demand as a buyer');
        await expect(canvasElement).toHaveTextContent('Bid requests sent to it');
        await expect(canvasElement).toHaveTextContent('Its bids');
        await expect(canvasElement).toHaveTextContent('Apex Demand wins 47.2% of its bids');
        await expect(canvas.getByRole('heading', { name: 'Margin and concentration, Dec 2025 – Nov 2026' })).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('Whole exchange, whatever company or account manager is picked above.');
    },
};

export const Manager = {
    name: 'An account manager: only the accounts of that manager · AC-4',
    tags: ['screen'],
    args: { query: { managerId: 1 } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement, 'Traffic of the accounts of Olivia Carter');
        await expect(canvasElement).toHaveTextContent('Whole exchange, whatever company or account manager is picked above.');
    },
};

export const LossHour = {
    name: 'A loss-making hour is red and says Loss · AC-1',
    tags: ['screen'],
    args: { query: { company: '106:seller' } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement, 'NorthPeak News as a seller');
        const cell = await within(canvasElement).findByRole('button', { name: /^Sunday, 05:00–06:00: Loss: −\$120 net profit per day$/ });
        await expect(cell).toHaveClass('heat__cell--loss');
    },
};

export const ManyCountries = {
    name: 'More than 8 countries: the rest in Other (23 countries) · AC-1',
    tags: ['screen'],
    args: { query: { period: 'last-6-months' } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement);
        await expect(within(canvasElement).getByText('Other (23 countries)')).toBeInTheDocument();
    },
};

export const Partial = {
    name: 'December so far names its days and compares the same days · AC-24',
    tags: ['screen'],
    args: { query: { period: 'this-month' } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement);
        await expect(canvasElement.querySelector('[data-test="partial"]')).toHaveTextContent('Dec so far: Dec 1–2. Changes compare the same 2 days of the previous period (Nov 1–2).');
    },
};

export const Empty = {
    name: 'No traffic for the company and side: the sentence, the 12 months stay · AC-24',
    tags: ['screen'],
    args: { query: { company: '114:seller' } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement, 'Company 114 as a seller');
        await expect(canvasElement.querySelector('[data-test="empty"]')).toHaveTextContent('No traffic in Sep–Nov 2026 for Company 114 as a seller.');
        await expect(within(canvasElement).queryByRole('heading', { name: 'Where the traffic goes' })).toBeNull();
    },
};

export const Loading = {
    name: 'Loading skeleton · AC-24',
    tags: ['screen'],
    parameters: { scenario: 'loading' },
    play: loadingPlay('Loading Sep–Nov 2026…'),
};

export const ErrorState = {
    name: 'Error, filters kept, Try again · AC-24',
    tags: ['screen'],
    parameters: { scenario: 'error' },
    play: async (context) => {
        await errorPlay(context);
        await expect(within(context.canvasElement).getByRole('combobox', { name: 'Company and side' })).toBeInTheDocument();
    },
};

export const ForbiddenForBuyer = {
    name: 'A buyer is refused: forbidden with a link to My purchases · AC-1',
    tags: ['screen'],
    parameters: { persona: 'buyer-apex' },
    play: messagePlay('This report is not available for Buyer · Apex Demand.', { role: 'link', name: 'Go to My purchases' }),
};
