import { expect, userEvent, within } from '@storybook/test';
import SegmentedControl from './SegmentedControl.vue';

export default {
    title: 'Kit/Primitives/SegmentedControl',
    component: SegmentedControl,
};

const REPORT_TYPES = [
    { value: 'by-company', label: 'By company' },
    { value: 'by-buyer', label: 'By buyer' },
    { value: 'by-seller', label: 'By seller' },
    { value: 'by-region', label: 'By region' },
];

export const Keyboard = {
    name: 'Buttons with aria-pressed, keyboard · AC-35',
    render: () => ({
        components: { SegmentedControl },
        data: () => ({ value: 'by-company', options: REPORT_TYPES }),
        template: '<SegmentedControl label="Report type" :options="options" :value="value" @change="value = $event" />',
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('button', { name: 'By company' })).toHaveAttribute('aria-pressed', 'true');
        await userEvent.tab();
        await userEvent.tab();
        await expect(canvas.getByRole('button', { name: 'By buyer' })).toHaveFocus();
        await userEvent.keyboard('{Enter}');
        await expect(canvas.getByRole('button', { name: 'By buyer' })).toHaveAttribute('aria-pressed', 'true');
        await expect(canvas.getByRole('button', { name: 'By company' })).toHaveAttribute('aria-pressed', 'false');
    },
};

export const Links = {
    name: 'Links with aria-current (Totals / By period)',
    render: () => ({
        components: { SegmentedControl },
        data: () => ({
            value: 'totals',
            options: [
                { value: 'totals', label: 'Totals', href: '#totals' },
                { value: 'by-period', label: 'By period', href: '#by-period' },
            ],
        }),
        template: '<SegmentedControl label="Table layout" routed :options="options" :value="value" @change="value = $event" />',
    }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('link', { name: 'By period' }));
        await expect(canvas.getByRole('link', { name: 'By period' })).toHaveAttribute('aria-current', 'page');
    },
};
