// What changed (canvas Changes; what-changed spec AC-8, AC-9, AC-11, AC-12): the exchange only. Data comes from the
// data layer of the Storybook decorator (the mock `company-changes` fixtures); a buyer opening it is refused.
// Screens tagged `screen` only assert; interaction stories are tagged `layout`.
import { expect, userEvent, waitFor, within } from '@storybook/test';
import WhatChanged from './WhatChanged.vue';
import { errorPlay, loadingPlay, messagePlay } from '../statePlays.js';

export default {
    title: 'Screens/Exchange what changed',
    component: WhatChanged,
    parameters: { layout: 'fullscreen', persona: 'exchange' },
};

const ready = (canvasElement) => waitFor(() => expect(canvasElement).toHaveTextContent('What changed vs Jun–Aug 2026'), { timeout: 4000 });
const cards = (canvasElement) => within(canvasElement).findAllByRole('article');

export const All = {
    name: 'All kinds, counts on the switch, one sentence per card · AC-8, AC-9',
    tags: ['screen'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement);
        const list = await cards(canvasElement);
        const group = canvas.getByRole('group', { name: 'Kind of change' });
        await expect(within(group).getByRole('button', { name: /^All\s*\d+$/ })).toHaveAttribute('aria-pressed', 'true');
        await expect(within(group).getByRole('button', { name: /^Dropped\s*\d+$/ })).toBeInTheDocument();
        await expect(list.length).toBeGreaterThan(4);
        // Most urgent first: a loss-making card comes before a stopped one, a stopped one before the rest.
        await expect(list[0]).toHaveTextContent('Turned loss-making');
        for (const card of list) await expect(within(card).getByRole('link', { name: /^Open in the report/ })).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('Exchange only: buyer and seller cabinets never show this list.');
    },
};

export const KindFilter = {
    name: 'The kind switch filters the list and keeps the counts · AC-9',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement);
        const before = (await cards(canvasElement)).length;
        const dropped = canvas.getByRole('button', { name: /^Dropped\s*\d+$/ });
        const count = Number(dropped.textContent.replace(/\D/g, ''));
        await userEvent.click(dropped);
        await waitFor(() => expect(canvas.getAllByRole('article')).toHaveLength(count));
        // The switch is rebuilt with the new list: look the button up again.
        await expect(canvas.getByRole('button', { name: /^Dropped\s*\d+$/ })).toHaveAttribute('aria-pressed', 'true');
        for (const card of canvas.getAllByRole('article')) await expect(card).toHaveTextContent('Net profit dropped');
        await expect(count).toBeLessThan(before);
        await userEvent.click(canvas.getByRole('button', { name: /^All\s*\d+$/ }));
        await waitFor(() => expect(canvas.getAllByRole('article')).toHaveLength(before));
    },
};

export const OpenInReport = {
    name: 'Open in the report: Totals with the company selected, same period · AC-8',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        await ready(canvasElement);
        const link = within((await cards(canvasElement))[0]).getByRole('link', { name: /^Open in the report/ });
        await expect(link.getAttribute('href')).toMatch(/^\/finance\/financialreport\/by-company\?company=\d+$/);
    },
};

export const NothingMoved = {
    name: 'Nothing moved: the sentence of the empty list · AC-12',
    tags: ['screen'],
    args: { query: { managerId: 4 } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement);
        await waitFor(() => expect(within(canvasElement).getByRole('status')).toHaveTextContent('No company moved by 3% and $1K or more vs Jun–Aug 2026. No new, stopped or loss-making companies.'));
        await expect(within(canvasElement).queryByRole('article')).toBeNull();
    },
};

export const NoPreviousPeriod = {
    name: 'No data for the previous period · AC-11',
    tags: ['screen'],
    parameters: { scenario: 'no-data' },
    play: async ({ canvasElement }) => {
        await waitFor(() => expect(canvasElement.querySelector('[data-test="no-previous"]')).toHaveTextContent('No data for Jun–Aug 2026 to compare with. Only new and loss-making companies are listed.'), { timeout: 4000 });
    },
};

export const Loading = {
    name: 'Loading skeleton · AC-3',
    tags: ['screen'],
    parameters: { scenario: 'loading' },
    play: loadingPlay('Loading Sep–Nov 2026…'),
};

export const ErrorState = {
    name: 'Error, filters kept, Try again · AC-3',
    tags: ['screen'],
    parameters: { scenario: 'error' },
    play: errorPlay,
};

export const ForbiddenForBuyer = {
    name: 'A buyer is refused: forbidden with a link to My purchases · AC-32',
    tags: ['screen'],
    parameters: { persona: 'buyer-apex' },
    play: messagePlay('This report is not available for Buyer · Apex Demand.', { role: 'link', name: 'Go to My purchases' }),
};
