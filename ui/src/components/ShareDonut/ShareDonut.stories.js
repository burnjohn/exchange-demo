import { expect, waitFor, within } from '@storybook/test';
import ShareDonut from './ShareDonut.vue';
import { boughtMeasure, boughtSlices, boughtTotal, fewSlices, soldMeasure } from './shareStory.js';

export default {
    title: 'Kit/Charts/ShareDonut',
    component: ShareDonut,
    parameters: { layout: 'padded' },
    render: (args) => ({
        components: { ShareDonut },
        data: () => ({ args }),
        template: '<div style="background:var(--color-surface);border-radius:var(--radius-card);padding:clamp(22px,3.4vw,40px);max-width:1100px"><ShareDonut v-bind="args" /></div>',
    }),
};

const base = { periodLabel: 'Sep–Nov 2026', emptyText: 'No purchases from buyers in Sep–Nov 2026. Try a longer period.' };

export const SixAndOther = {
    name: '6 named slices and Other · AC-1, AC-11',
    args: { ...base, slices: boughtSlices, total: boughtTotal, n: 14, measure: boughtMeasure },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByRole('img')).toHaveAttribute('aria-label', expect.stringContaining('Other (8 buyers) 18.4%'));
        await expect(within(canvasElement).getByRole('table', { name: 'Bought from us by buyer, Sep–Nov 2026' })).toBeInTheDocument();
    },
};

export const KeyboardFocus = {
    name: 'Focusing a legend row names it in the centre and the live region · AC-7',
    args: { ...SixAndOther.args },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        canvas.getByText('BrightBid').focus();
        await waitFor(() => expect(canvasElement.querySelector('[aria-live="polite"]')).toHaveTextContent('BrightBid: bought $228.4K, 17.4% of $1,312.9K'));
        await expect(canvasElement.querySelector('.share__centre')).toHaveTextContent('17.4%');
    },
};

export const FewSellers = {
    name: '2 sellers, one new this period, no Other · AC-3, AC-6',
    args: { ...base, slices: fewSlices, total: 288800, n: 2, measure: soldMeasure },
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent('New this period');
        await expect(canvasElement).not.toHaveTextContent('Other (');
    },
};

export const Empty = {
    name: 'Nothing in the period · AC-9',
    args: { ...base, slices: [], total: 0, n: 0, measure: boughtMeasure },
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent('No purchases from buyers in Sep–Nov 2026. Try a longer period.');
        await expect(within(canvasElement).queryByRole('img')).toBeNull();
    },
};
