import { expect, userEvent, within } from '@storybook/test';
import SelectField from './SelectField.vue';

export default {
    title: 'Kit/Primitives/SelectField',
    component: SelectField,
};

export const Manager = {
    name: 'Labelled select keeps value types · AC-35',
    render: () => ({
        components: { SelectField },
        data: () => ({
            value: null,
            options: [
                { value: null, label: 'All managers' },
                { value: 3, label: 'Olivia Carter' },
                { value: 7, label: 'Liam Brooks' },
            ],
        }),
        template: '<div><SelectField label="Account manager" :options="options" :value="value" @change="value = $event" /><p>Manager id: {{ value === null ? "all" : value }}</p></div>',
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('combobox', { name: 'Account manager' }));
        await userEvent.click(canvas.getByRole('option', { name: 'Liam Brooks' }));
        await expect(canvas.getByText('Manager id: 7')).toBeInTheDocument();
    },
};
