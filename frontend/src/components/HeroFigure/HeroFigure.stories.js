import { expect, within } from '@storybook/test';
import HeroFigure from './HeroFigure.vue';

export default {
    title: 'Kit/HeroFigure',
    component: HeroFigure,
    parameters: { layout: 'padded' },
    render: (args) => ({
        components: { HeroFigure },
        data: () => ({ args }),
        template: '<div style="background:var(--color-surface);border-radius:var(--radius-card);padding:clamp(22px,3.4vw,44px);max-width:640px"><HeroFigure v-bind="args" /></div>',
    }),
};

export const Exchange = {
    name: 'Exchange net profit vs previous period · AC-4',
    args: {
        label: 'Exchange net profit, Sep–Nov 2026',
        value: 268400,
        delta: { kind: 'up', percent: 6.8, previous: 251300, previousLabel: 'Jun–Aug 2026' },
        tip: 'What the exchange earned after buyer revenue share and SWYM deals. Net profit = buyer spend × (1 − revenue share) − seller payout − SWYM deduction.',
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('$268.4K')).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('vs Jun–Aug 2026 ($251.3K)');
    },
};

export const Buyer = {
    name: 'You bought · AC-20',
    args: {
        label: 'You bought, Sep–Nov 2026',
        value: 231400,
        format: 'full',
        size: 'cabinet',
        delta: { kind: 'up', percent: 6.1, previous: 218100, previousLabel: 'Jun–Aug 2026' },
        caption: 'Traffic you bought through the exchange, Sep 1 – Nov 30, 2026.',
    },
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent('$231,400');
        await expect(canvasElement).toHaveTextContent('vs Jun–Aug 2026 ($218,100)');
    },
};

export const SellerNew = {
    name: 'New seller, no change · AC-21, AC-22',
    args: {
        label: 'You sold, Sep–Nov 2026',
        value: 48000,
        format: 'full',
        size: 'cabinet',
        side: 'seller',
        delta: { kind: 'new', percent: null, previous: 0, firstMonthLabel: 'Oct 2026' },
        caption: 'Traffic you sold to the exchange, Sep 1 – Nov 30, 2026. Impressions marked no-pay are not included.',
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('New')).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('You started selling in Oct 2026, so there is nothing to compare with yet.');
    },
};

export const BothSides = {
    name: 'Sold − bought in words · AC-25',
    args: {
        label: 'Sold − bought, Sep–Nov 2026',
        value: -167200,
        format: 'full',
        signed: true,
        size: 'both',
        sentence: 'You bought $167.2K more than you sold.',
        previous: -152900,
        previousLabel: 'Jun–Aug 2026',
        tip: 'You sold minus you bought, for Sep–Nov 2026.',
    },
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent('−$167,200');
        await expect(canvasElement).toHaveTextContent('Jun–Aug 2026: −$152,900');
    },
};
