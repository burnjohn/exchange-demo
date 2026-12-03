import { expect, within } from '@storybook/test';
import AppHeader from './AppHeader.vue';

export default {
    title: 'Kit/AppHeader',
    component: AppHeader,
    parameters: { layout: 'fullscreen' },
};

const VIEW_AS = (value) => ({
    value,
    options: [
        { value: 'exchange', label: 'Exchange', href: '#exchange' },
        { value: 'buyer', label: 'Buyer', href: '#buyer' },
        { value: 'seller', label: 'Seller', href: '#seller' },
        { value: 'both', label: 'Both sides', href: '#both' },
    ],
});

export const Exchange = {
    name: 'Exchange · AC-26',
    args: {
        persona: 'exchange',
        personaLabel: 'Exchange',
        company: null,
        nav: [
            { label: 'Financial report', to: '#financial-report', current: true },
            { label: 'Profit by', to: '#profit-by', current: false },
            { label: 'ARPC', to: '#arpc', current: false },
        ],
        viewAs: VIEW_AS('exchange'),
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvasElement.querySelector('.brand')).toHaveTextContent('Exchange');
        await expect(canvas.getByRole('navigation', { name: 'Reports' })).toBeInTheDocument();
        await expect(canvas.getByRole('link', { name: 'Financial report' })).toHaveAttribute('aria-current', 'page');
    },
};

export const Buyer = {
    name: 'Buyer · Apex Demand · AC-26',
    args: {
        persona: 'buyer',
        personaLabel: 'Buyer',
        company: 'Apex Demand',
        nav: [{ label: 'My purchases', to: '#purchases', current: true }],
        viewAs: VIEW_AS('buyer'),
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const brand = canvas.getByRole('link', { name: 'Apex Demand Buyer' });
        await expect(within(brand).getByText('Apex Demand')).toBeVisible();
        await expect(within(brand).getByText('Buyer')).toBeVisible();
    },
};

export const Seller = {
    name: 'Seller · StreamNest TV · AC-26',
    args: {
        persona: 'seller',
        personaLabel: 'Seller',
        company: 'StreamNest TV',
        nav: [{ label: 'My sales', to: '#sales', current: true }],
        viewAs: VIEW_AS('seller'),
    },
};

export const Both = {
    name: 'Both sides · BrightBid · AC-26',
    args: {
        persona: 'both',
        personaLabel: 'Both sides',
        company: 'BrightBid',
        nav: [
            { label: 'My numbers', to: '#numbers', current: true },
            { label: 'My sales', to: '#sales', current: false },
            { label: 'My purchases', to: '#purchases', current: false },
        ],
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Buyer')).toBeVisible();
        await expect(canvas.getByText('Seller')).toBeVisible();
        await expect(canvas.getByRole('navigation', { name: 'Cabinet' })).toBeInTheDocument();
    },
};
