import { expect, within } from '@storybook/test';
import KpiTile from './KpiTile.vue';

export default {
    title: 'Kit/KpiTile',
    component: KpiTile,
    parameters: { layout: 'padded' },
};

const grid = (tiles) => ({
    components: { KpiTile },
    data: () => ({ tiles }),
    template: `<div style="background:var(--color-surface);border-radius:var(--radius-card);padding:32px;max-width:560px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px">
        <KpiTile v-for="t in tiles" :key="t.label" v-bind="t" /></div>`,
});

export const Buyer = {
    name: 'Impressions and CPM you paid · AC-20',
    render: () =>
        grid([
            { label: 'Impressions', value: 98200000, format: 'count', delta: { kind: 'up', percent: 4.0, previous: 94400000 } },
            {
                label: 'Average CPM you paid',
                value: 2.356,
                format: 'money-cents',
                delta: { kind: 'up', percent: 2.0, previous: 2.31 },
                tip: 'Spend ÷ impressions × 1,000',
            },
        ]),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('98.2M')).toBeInTheDocument();
        await expect(canvas.getByText('$2.36')).toBeInTheDocument();
        await expect(canvas.getByRole('button', { name: 'About Average CPM you paid' })).toBeInTheDocument();
    },
};

export const SellerNew = {
    name: 'Impressions sold and CPM earned, first period · AC-21, AC-22',
    render: () =>
        grid([
            { label: 'Impressions sold', value: 23700000, format: 'count', delta: { kind: 'none', percent: null, previous: null } },
            { label: 'Average CPM you earned', value: 2.03, format: 'money-cents', tip: 'Earnings ÷ impressions × 1,000' },
        ]),
    play: async ({ canvasElement }) => {
        await expect(canvasElement).not.toHaveTextContent('▲');
    },
};

export const BothSides = {
    name: 'You sold and You bought · AC-25',
    render: () =>
        grid([
            { label: 'You sold', value: 61200, format: 'money-full', swatch: 'sold', delta: { kind: 'up', percent: 4.1, previous: 58800 }, suffix: 'vs Jun–Aug' },
            { label: 'You bought', value: 228400, format: 'money-full', swatch: 'bought', delta: { kind: 'up', percent: 7.9, previous: 211700 }, suffix: 'vs Jun–Aug' },
        ]),
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent('$61,200');
        await expect(canvasElement).toHaveTextContent('▲ up 7.9% vs Jun–Aug');
    },
};
