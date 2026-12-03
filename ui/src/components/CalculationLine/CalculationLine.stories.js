import { expect, within } from '@storybook/test';
import CalculationLine from './CalculationLine.vue';

export default {
    title: 'Kit/CalculationLine',
    component: CalculationLine,
    parameters: { layout: 'padded' },
    render: (args) => ({
        components: { CalculationLine },
        data: () => ({ args }),
        template: '<div style="background:var(--color-surface);border-radius:var(--radius-card);padding:32px;max-width:560px"><CalculationLine v-bind="args" /></div>',
    }),
};

export const Canvas = {
    name: 'Bought − sold = gross − deduction = net · AC-5',
    args: {
        calculation: {
            bought: 1312900,
            boughtDelta: { kind: 'up', percent: 5.2, previous: 1248000 },
            sold: 938700,
            soldDelta: { kind: 'up', percent: 4.9, previous: 894800 },
            gross: 374200,
            margin: 28.5,
            marginDelta: { kind: 'down', percent: null, points: -0.3, previous: 28.8 },
            deduction: 105800,
            netProfit: 268400,
        },
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const table = canvas.getByRole('table', { name: 'How net profit is calculated' });
        const rows = within(table).getAllByRole('row');
        await expect(rows).toHaveLength(5);
        await expect(rows[4]).toHaveTextContent(/Net profit\s*\$268\.4K/);
    },
};

export const Loss = {
    name: 'Net loss with a true minus · AC-5',
    args: {
        calculation: {
            bought: 14100,
            boughtDelta: { kind: 'down', percent: -12.4, previous: 16100 },
            sold: 12300,
            soldDelta: { kind: 'up', percent: 3.1, previous: 11930 },
            gross: 1800,
            margin: 12.8,
            marginDelta: { kind: 'down', percent: null, points: -2.1, previous: 14.9 },
            deduction: 2400,
            netProfit: -600,
        },
    },
    play: async ({ canvasElement }) => {
        await expect(canvasElement).toHaveTextContent('−$600');
    },
};
