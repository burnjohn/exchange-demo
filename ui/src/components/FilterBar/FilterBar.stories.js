import { expect, userEvent, within } from '@storybook/test';
import FilterBar from './FilterBar.vue';

export default {
    title: 'Kit/FilterBar',
    component: FilterBar,
    parameters: { layout: 'fullscreen' },
};

const PERIODS = [
    { value: 'sep-nov-2026', label: 'Sep–Nov 2026' },
    { value: 'last-6-months', label: 'Last 6 months' },
    { value: 'year-to-date', label: 'Year to date' },
];

const controlled = (variant, initial) => ({
    components: { FilterBar },
    data: () => ({ filters: initial, events: [] }),
    methods: {
        onChange(patch) {
            this.filters = { ...this.filters, ...patch };
            this.events.push(JSON.stringify(patch));
        },
    },
    template: `<div><FilterBar variant="${variant}" :filters="filters" @change="onChange" @copy-link="events.push('copy-link')" @export="events.push('export')" />
        <p style="padding:0 24px;font-size:13px;color:var(--color-secondary)">Last event: <output>{{ events[events.length - 1] || 'none' }}</output></p></div>`,
});

export const Exchange = {
    name: 'Exchange filters, keyboard · AC-35',
    render: () =>
        controlled('exchange', {
            reportType: 'by-company',
            period: 'sep-nov-2026',
            groupBy: 'month',
            managerId: null,
            showLossMaking: true,
            options: { periods: PERIODS, managers: [{ id: 1, name: 'Olivia Carter' }, { id: 2, name: 'Liam Brooks' }] },
        }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'By seller' }));
        await expect(canvas.getByRole('button', { name: 'By seller' })).toHaveAttribute('aria-pressed', 'true');
        await userEvent.click(canvas.getByRole('combobox', { name: 'Period' }));
        await userEvent.click(canvas.getByRole('option', { name: 'Last 6 months' }));
        await expect(canvas.getByText('{"period":"last-6-months"}')).toBeInTheDocument();
        await userEvent.click(canvas.getByRole('combobox', { name: 'Account manager' }));
        await userEvent.click(canvas.getByRole('option', { name: 'Liam Brooks' }));
        await expect(canvas.getByText('{"managerId":2}')).toBeInTheDocument();
        await userEvent.click(canvas.getByRole('checkbox', { name: 'Show loss-making' }));
        await expect(canvas.getByText('{"showLossMaking":false}')).toBeInTheDocument();
        await userEvent.click(canvas.getByRole('button', { name: 'Copy link' }));
        await expect(canvas.getByText('copy-link')).toBeInTheDocument();
    },
};

export const Cabinet = {
    name: 'Cabinet filters',
    render: () => controlled('cabinet', { period: 'sep-nov-2026', groupBy: 'month', options: { periods: PERIODS } }),
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.queryByRole('group', { name: 'Report type' })).toBeNull();
        await expect(canvas.queryByRole('checkbox')).toBeNull();
        await expect(canvas.getByRole('button', { name: 'Export' })).toBeInTheDocument();
    },
};
