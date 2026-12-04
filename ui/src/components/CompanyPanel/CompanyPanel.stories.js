import { expect, within } from '@storybook/test';
import CompanyPanel from './CompanyPanel.vue';
import { apexPanel, brightBidPanel, lumenPanel } from './storyPanels.js';

export default {
    title: 'Kit/CompanyPanel',
    component: CompanyPanel,
    parameters: { layout: 'padded' },
    render: (args) => ({
        components: { CompanyPanel },
        data: () => ({ args }),
        template: '<div style="display:flex;max-width:390px"><CompanyPanel v-bind="args" /></div>',
    }),
};

export const BothSides = {
    name: 'Company with both accounts: split, chart, months · AC-14',
    args: { ...brightBidPanel, periodLabel: 'Sep – Nov 2026' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('complementary', { name: 'BrightBid details' })).toBeInTheDocument();
        await expect(canvasElement).toHaveTextContent('linked by J. Park on 12 Nov 2026');
        await expect(canvasElement).toHaveTextContent('$50.3K on its purchases + $19.5K on its sales.');
        await expect(canvas.getByRole('img', { name: /BrightBid, sold and bought by month/ })).toBeInTheDocument();
        await expect(within(canvas.getByRole('table', { name: 'BrightBid by month' })).getAllByRole('row')).toHaveLength(4);
    },
};

export const Counterparts = {
    name: 'Counterparts per side: top 5 and Other · AC-30',
    args: { ...brightBidPanel, periodLabel: 'Sep – Nov 2026' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const sellers = canvas.getByRole('table', { name: 'Sellers it bought from, of $228.4K' });
        await expect(within(sellers).getAllByRole('row')).toHaveLength(6);
        await expect(within(sellers).getByText('Other (9)')).toBeInTheDocument();
        await expect(within(sellers).queryByText('BrightBid')).toBeNull();
        await expect(canvas.getByRole('table', { name: 'Buyers of its traffic, of $61.2K' })).toBeInTheDocument();
    },
};

export const OneSide = {
    name: 'One side only: "—" and all profit on purchases · AC-9, AC-14',
    args: { ...apexPanel, periodLabel: 'Sep – Nov 2026' },
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent('All of it on its purchases: it has no seller account.');
        await expect(within(canvasElement).getAllByRole('table')).toHaveLength(2);
    },
};

export const LossMaking = {
    name: 'Loss-making: the sentence instead of the split bar · AC-15',
    args: { ...lumenPanel, periodLabel: 'Sep – Nov 2026' },
    play: async ({ canvasElement }) => {
        await expect(canvasElement.querySelector('[data-test="split-bar"]')).toBeNull();
        await expect(canvasElement).toHaveTextContent(
            'Loss-making in this period: what we pay it for traffic is more than buyers pay for that traffic after revenue share.',
        );
        await expect(canvasElement.querySelector('[data-test="profit"]')).toHaveTextContent('−$600');
    },
};

export const TrafficLinks = {
    name: 'Link to Traffic: one per side, with the same period · AC-5',
    args: {
        ...brightBidPanel,
        periodLabel: 'Sep – Nov 2026',
        trafficLinks: [
            { side: 'buyer', href: '/finance/financialreport/traffic?company=1&side=buyer' },
            { side: 'seller', href: '/finance/financialreport/traffic?company=1&side=seller' },
        ],
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('link', { name: 'Traffic as a buyer' })).toHaveAttribute('href', '/finance/financialreport/traffic?company=1&side=buyer');
        await expect(canvas.getByRole('link', { name: 'Traffic as a seller' })).toBeInTheDocument();
    },
};

export const Loading = {
    name: 'Loading the selected company',
    args: { ...brightBidPanel, status: { state: 'loading' } },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Loading BrightBid details…');
    },
};
