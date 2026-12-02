import { expect, within } from '@storybook/test';
import DeltaBadge from './DeltaBadge.vue';

export default {
    title: 'Kit/Primitives/DeltaBadge',
    component: DeltaBadge,
};

const row = (cells) => ({
    components: { DeltaBadge },
    data: () => ({ cells }),
    template: `<dl style="display:grid;grid-template-columns:max-content max-content;gap:10px 24px;margin:0">
        <template v-for="c in cells"><dt :key="c.name + '-t'" style="color:var(--color-secondary)">{{ c.name }}</dt>
        <dd :key="c.name + '-d'" style="margin:0"><DeltaBadge v-bind="c.props" /></dd></template></dl>`,
});

export const Directions = {
    name: 'Up, down, flat, points · AC-34',
    render: () =>
        row([
            { name: 'Up', props: { delta: { kind: 'up', percent: 6.8, previous: 251300 } } },
            { name: 'Down', props: { delta: { kind: 'down', percent: -1.2, previous: 48200 } } },
            { name: 'Flat', props: { delta: { kind: 'flat', percent: 0, previous: 1000 } } },
            { name: 'Margin', props: { delta: { kind: 'down', percent: null, points: -0.3, previous: 28.8 }, toneDown: false } },
            { name: 'Hero', props: { delta: { kind: 'up', percent: 6.8, previous: 251300 }, strong: true } },
        ]),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getAllByText(/^up$/)).toHaveLength(2);
        await expect(canvas.getAllByText(/^down$/)).toHaveLength(2);
    },
};

export const NewLostLoss = {
    name: 'Loss row, New, Lost · AC-10',
    render: () =>
        row([
            { name: 'Loss-making', props: { delta: { kind: 'down', percent: -140, previous: 1500 }, loss: true } },
            { name: 'New (exchange)', props: { delta: { kind: 'new', percent: null, previous: 0 } } },
            { name: 'New (seller cabinet)', props: { delta: { kind: 'new', percent: null, previous: 0 }, side: 'seller' } },
            { name: 'Lost activity', props: { delta: { kind: 'lost', percent: null, previous: 5200 } } },
            { name: 'No comparison', props: { delta: { kind: 'none', percent: null, previous: null } } },
        ]),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Loss-making in this period')).toBeInTheDocument();
        await expect(canvas.getAllByText('New')).toHaveLength(2);
        await expect(canvas.getByText('Lost')).toBeInTheDocument();
    },
};
