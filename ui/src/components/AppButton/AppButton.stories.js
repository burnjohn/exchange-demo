import { expect, userEvent, within } from '@storybook/test';
import AppButton from './AppButton.vue';

export default {
    title: 'Kit/Primitives/AppButton',
    component: AppButton,
};

export const WithIcons = {
    name: 'Copy link, Export, Try again · AC-35',
    render: () => ({
        components: { AppButton },
        data: () => ({ clicks: 0 }),
        template: `<div style="display:flex;gap:8px;align-items:center">
            <AppButton icon="link" @click="clicks++">Copy link</AppButton>
            <AppButton icon="download">Export</AppButton>
            <AppButton icon="retry">Try again</AppButton>
            <AppButton disabled>Disabled</AppButton>
            <span>Clicks: {{ clicks }}</span></div>`,
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.tab();
        await expect(canvas.getByRole('button', { name: 'Copy link' })).toHaveFocus();
        await userEvent.keyboard('{Enter}');
        await expect(canvas.getByText('Clicks: 1')).toBeInTheDocument();
    },
};
