// Design tokens of the report UI: palette (redesign AC-1), text contrast (AC-34), type and spacing.
import { expect, userEvent, within } from '@storybook/test';
import TokenSheet from './TokenSheet.vue';

export default {
    title: 'Design/Tokens',
    component: TokenSheet,
    parameters: { layout: 'fullscreen' },
};

export const Palette = {
    name: 'Palette · AC-1',
    args: { show: 'color' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        // Two tokens may share a value (the share ramp reuses the bought and sold blues): at least one swatch shows it.
        await expect(canvas.getAllByText('#3B2FE3').length).toBeGreaterThan(0);
        await expect(canvas.getAllByText('#E8970C').length).toBeGreaterThan(0);
    },
};

export const Contrast = {
    name: 'Text contrast · AC-34',
    args: { show: 'contrast' },
};

export const Type = {
    name: 'Type · AC-1',
    args: { show: 'type' },
};

export const SpacingAndFocus = {
    name: 'Spacing, radius, focus ring',
    args: { show: 'space' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.tab();
        await expect(canvas.getByRole('button', { name: 'Focus me' })).toHaveFocus();
    },
};
