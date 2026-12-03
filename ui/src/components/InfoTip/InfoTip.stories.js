import { expect, userEvent, within } from '@storybook/test';
import InfoTip from './InfoTip.vue';

export default {
    title: 'Kit/Primitives/InfoTip',
    component: InfoTip,
    parameters: { layout: 'padded' },
};

export const NetColumn = {
    name: 'Explanation on focus · AC-35',
    render: () => ({
        components: { InfoTip },
        template: `<p style="padding:8px 0 120px">Net (bought − sold) <InfoTip label="Net (bought − sold)"
            text="Positive: the company paid us more than we paid it. Negative: we paid it more. This is not profit." /></p>`,
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.tab();
        const button = canvas.getByRole('button', { name: 'About Net (bought − sold)' });
        await expect(button).toHaveFocus();
        await expect(canvas.getByRole('tooltip')).toBeVisible();
        await expect(button).toHaveAccessibleDescription(/This is not profit/);
        await userEvent.keyboard('{Escape}');
        await expect(canvas.getByRole('tooltip', { hidden: true })).not.toBeVisible();
    },
};
