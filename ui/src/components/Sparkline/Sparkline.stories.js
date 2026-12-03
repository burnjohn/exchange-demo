import { expect, within } from '@storybook/test';
import Sparkline from './Sparkline.vue';

export default {
    title: 'Kit/Charts/Sparkline',
    component: Sparkline,
    parameters: { layout: 'padded' },
};

const row = (items) => ({
    components: { Sparkline },
    data: () => ({ items }),
    template: `<dl style="display:grid;grid-template-columns:max-content max-content;gap:14px 24px;align-items:center;margin:0">
        <template v-for="it in items"><dt :key="it.label + '-t'" style="color:var(--color-secondary)">{{ it.name }}</dt>
        <dd :key="it.label + '-d'" style="margin:0"><Sparkline v-bind="it" /></dd></template></dl>`,
});

export const Rows = {
    name: 'Net profit, 12 months, loss below zero · AC-8, AC-10',
    render: () =>
        row([
            {
                name: 'Growing',
                values: [62.1, 60.0, 61.8, 64.0, 66.2, 67.9, 69.5, 70.8, 72.0, 70.5, 72.3, 74.1].map((v) => v * 1000),
                label: 'BrightBid net profit, Dec 2025 to Nov 2026, low $60.0K in Jan, high $74.1K in Nov',
            },
            {
                name: 'Goes below zero',
                values: [2.1, 1.9, 1.7, 1.5, 1.2, 1.0, 0.8, 0.6, 0.4, 0.2, -0.3, -0.5].map((v) => v * 1000),
                label: 'Lumen Apps net profit, Dec 2025 to Nov 2026, low −$500 in Nov, high $2.1K in Dec',
            },
            {
                name: 'New in October',
                values: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4.6, 7.3].map((v) => v * 1000),
                label: 'StreamNest TV net profit, Dec 2025 to Nov 2026, from Oct 2026',
            },
            {
                name: 'Endpoint row',
                variant: 'endpoint',
                values: [31, 29, 30, 32, 33, 34, 35, 36, 36.5, 35.8, 36.9, 38.2].map((v) => v * 1000),
                label: 'BrightBid, Europe endpoint net profit by month, Dec 2025 to Nov 2026',
            },
        ]),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getAllByRole('img')).toHaveLength(4);
        await expect(canvasElement.querySelectorAll('[data-test="zero"]')).toHaveLength(1);
    },
};
