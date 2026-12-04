// Funnel of the traffic (spec 2026-12-03-traffic-charts-v2 AC-8 … AC-10, AC-25) on the numbers of the design.
import { expect, userEvent, within } from '@storybook/test';
import { funnelAria, funnelRows, funnelSentence, funnelTable, funnelVoice } from '../../reports/traffic.js';
import FunnelChart from './FunnelChart.vue';

export default {
    title: 'Kit/Traffic/FunnelChart',
    component: FunnelChart,
};

const funnel = (list) => list.map(([step, count, previous]) => ({ step, count, previous }));
const EXCHANGE = funnel([['requests', 7.12e9, 6.78e9], ['bids', 1.21e9, 1.126e9], ['wins', 582e6, 555e6], ['impressions', 547e6, 520e6], ['clicks', 1.37e6, 1.25e6]]);
const BUYER = funnel([['requests', 1.31e9, 1.25e9], ['bids', 221e6, 201e6], ['wins', 104.4e6, 99e6], ['impressions', 98.2e6, 92.9e6], ['clicks', 246e3, 232e3]]);
const SELLER = funnel([['requests', 388e6, 372e6], ['bids', 64.1e6, 62.9e6], ['impressions', 29.4e6, 28.1e6], ['clicks', 71e3, 67e3]]);
const NEW_SELLER = funnel([['requests', 308e6, 0], ['bids', 53.3e6, 0], ['impressions', 23.7e6, 0], ['clicks', 59e3, 0]]);
const ZERO = funnel([['requests', 120e6, 118e6], ['bids', 0, 20e6], ['wins', 0, 9e6], ['impressions', 0, 8e6], ['clicks', 0, 20e3]]);

/** What the screen's store passes in: rows, the sentence, the aria label and the table, from one response. */
function props({ data, side, viewer, hasPrevious = true, tone, subject, title = 'Where the traffic goes' }) {
    const voice = funnelVoice(side, viewer);
    const rows = funnelRows(data, { side, voice, hasPrevious });
    return {
        rows,
        tone,
        title,
        lead: hasPrevious ? 'Each step against the one before it. Change against Jun–Aug 2026.' : 'Each step against the one before it. Nothing to compare with in Jun–Aug 2026.',
        sentence: funnelSentence(rows, { side, voice, hasPrevious, previousLabel: 'Jun–Aug 2026', subject }),
        aria: funnelAria('Traffic funnel', rows),
        table: funnelTable(rows),
    };
}

const story = (args, extra = {}) => ({
    ...extra,
    render: () => ({ components: { FunnelChart }, data: () => ({ args }), template: '<div style="max-width: 1100px; padding: 20px"><FunnelChart v-bind="args" /></div>' }),
});

export const Exchange = story(props({ data: EXCHANGE, side: 'exchange', viewer: 'exchange', tone: 'ink' }), {
    name: 'Whole exchange: five steps, rates, of first step and change · AC-8',
    play: async ({ canvasElement }) => {
        const table = within(canvasElement).getByRole('table', { name: /^Traffic funnel/ });
        await expect(within(table).getAllByRole('row')).toHaveLength(6);
        await expect(table).toHaveTextContent('first step');
        await expect(canvasElement.querySelector('[data-step="clicks"]')).toHaveTextContent('0.25%');
        await expect(canvasElement.querySelector('[data-test="sentence"]')).toHaveTextContent('is the step that moved most against Jun–Aug 2026.');
    },
});

export const Buyer = story(props({ data: BUYER, side: 'buyer', viewer: 'buyer', tone: 'bought' }), {
    name: 'Buyer: bid requests sent to you, your bids, wins · AC-8',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Bid requests sent to you')).toBeInTheDocument();
        await expect(canvas.getByText('Your bids')).toBeInTheDocument();
        await expect(canvas.getByText('Wins')).toBeInTheDocument();
        await expect(canvasElement.querySelector('[data-test="sentence"]')).toHaveTextContent(/^You win 47\.2% of your bids/);
    },
});

export const SellerWithoutWins = story(props({ data: SELLER, side: 'seller', viewer: 'seller', tone: 'sold' }), {
    name: 'Seller: four steps, never a Wins step · AC-8',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(within(canvas.getByRole('table', { name: /^Traffic funnel/ })).getAllByRole('row')).toHaveLength(5);
        await expect(canvas.queryByText('Wins')).toBeNull();
        await expect(canvas.getByText('Requests you sent')).toBeInTheDocument();
        await expect(canvasElement.querySelector('[data-test="sentence"]')).toHaveTextContent('of every 100 requests you send');
    },
});

export const NewSeller = story(props({ data: NEW_SELLER, side: 'seller', viewer: 'exchange', hasPrevious: false, tone: 'sold', subject: 'StreamNest TV' }), {
    name: 'New seller: the change reads New · AC-10',
    play: async ({ canvasElement }) => {
        for (const step of ['requests', 'bids', 'impressions', 'clicks']) {
            await expect(canvasElement.querySelector(`[data-step="${step}"]`)).toHaveTextContent('New');
        }
    },
});

export const ZeroStep = story(props({ data: ZERO, side: 'exchange', viewer: 'exchange', tone: 'ink' }), {
    name: 'A step with nothing before it reads — not 0% · AC-9',
    play: async ({ canvasElement }) => {
        await expect(canvasElement.querySelector('[data-step="wins"]')).toHaveTextContent('—');
        await expect(canvasElement.querySelector('[data-step="impressions"]')).toHaveTextContent('—');
        await expect(canvasElement.querySelector('[data-step="bids"]')).toHaveTextContent('0.0%');
    },
});

export const LossColourWithArrow = story(props({ data: EXCHANGE, side: 'exchange', viewer: 'exchange', tone: 'ink' }), {
    name: 'A drop of more than 1 pp is red together with ▼ · AC-10',
    play: async ({ canvasElement }) => {
        const drops = canvasElement.querySelectorAll('.is-bad');
        await expect(drops.length).toBeGreaterThan(0);
        for (const drop of drops) await expect(drop).toHaveTextContent(/^▼ /);
    },
});

export const ShowAsTable = story(props({ data: BUYER, side: 'buyer', viewer: 'buyer', tone: 'bought' }), {
    name: 'Show as table: the same numbers as text · AC-25',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Show as table' }));
        const table = canvas.getByRole('table', { name: 'Where the traffic goes' });
        await expect(within(table).getAllByRole('row')).toHaveLength(6);
        await expect(within(table).getByRole('columnheader', { name: 'Of first step' })).toBeInTheDocument();
        await expect(within(table).getByRole('rowheader', { name: 'Your bids' })).toBeInTheDocument();
        await userEvent.click(canvas.getByRole('button', { name: 'Show as chart' }));
        await expect(canvas.getByRole('table', { name: /^Traffic funnel/ })).toBeInTheDocument();
    },
});
