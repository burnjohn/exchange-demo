// Tooling smoke story (L1): proves that Storybook builds and renders a Vue 2.7 SFC with the bundled font.
// It carries no AC id on purpose: it is not a demonstration of a redesign criterion. Not a screen: the real
// screens under Screens/ carry the screenshot baselines.
import { expect, within } from '@storybook/test';
import Smoke from './Smoke.vue';

export default {
    title: 'Tooling/Smoke',
    component: Smoke,
    parameters: { layout: 'fullscreen' },
};

export const Renders = {
    args: { label: 'Storybook is running' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('heading', { name: 'Storybook is running' })).toBeInTheDocument();
    },
};
