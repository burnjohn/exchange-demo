import { expect, userEvent, within } from '@storybook/test';
import ToggleSwitch from './ToggleSwitch.vue';

export default {
    title: 'Kit/Primitives/ToggleSwitch',
    component: ToggleSwitch,
};

export const ShowLossMaking = {
    name: 'Show loss-making, keyboard · AC-35',
    render: () => ({
        components: { ToggleSwitch },
        data: () => ({ on: true }),
        template: '<div><ToggleSwitch label="Show loss-making" :checked="on" @change="on = $event" /><p>Loss-making rows: {{ on ? "shown" : "hidden" }}</p></div>',
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const box = canvas.getByRole('checkbox', { name: 'Show loss-making' });
        await userEvent.tab();
        await expect(box).toHaveFocus();
        await userEvent.keyboard(' ');
        await expect(box).not.toBeChecked();
        await expect(canvas.getByText('Loss-making rows: hidden')).toBeInTheDocument();
    },
};
