import { expect, within } from '@storybook/test';
import SidePill from './SidePill.vue';

export default {
    title: 'Kit/Primitives/SidePill',
    component: SidePill,
};

export const BothSides = {
    name: 'Buyer and Seller by label · AC-2, AC-34',
    render: () => ({
        components: { SidePill },
        template: '<span style="display:flex;gap:4px"><SidePill side="buyer" /><SidePill side="seller" /></span>',
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Buyer')).toBeInTheDocument();
        await expect(canvas.getByText('Seller')).toBeInTheDocument();
    },
};
