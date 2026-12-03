import { expect, userEvent, waitFor, within } from '@storybook/test';
import CompanyTable from './CompanyTable.vue';
import { SPARK_MONTHS, companyRows, companyTotal, lostRow } from './storyRows.js';

// The screen owns selection: one click selects the company and opens its endpoints, a second click closes them.
const interactive = (width) => (args) => ({
    components: { CompanyTable },
    data: () => ({ args, selectedId: args.selectedId ?? null, expandedId: args.expandedId ?? null }),
    methods: {
        pick(id) {
            this.selectedId = id;
            this.expandedId = this.expandedId === id ? null : id;
        },
    },
    template: `<div style="max-width:${width}">
        <CompanyTable v-bind="args" :selected-id="selectedId" :expanded-id="expandedId" @select="pick">
            <template #action><a href="#all" style="font-weight:600">Show all 24 companies</a></template>
        </CompanyTable></div>`,
});

export default {
    title: 'Kit/CompanyTable',
    component: CompanyTable,
    parameters: { layout: 'padded' },
    args: {
        rows: companyRows,
        total: companyTotal,
        previousLabel: 'Jun – Aug',
        sparkMonths: SPARK_MONTHS,
        ariaLabel: 'Companies by net profit, Sep to Nov 2026',
    },
    render: interactive('980px'),
};

export const Totals = {
    name: 'One row per company, both sides on one scale · AC-8, AC-9, AC-11',
    args: { selectedId: 1, expandedId: 1 },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const bright = canvas.getAllByRole('row').find((r) => r.textContent.includes('BrightBid'));
        await expect(within(bright).getByText('Buyer')).toBeInTheDocument();
        await expect(within(bright).getByText('Seller')).toBeInTheDocument();
        const apex = canvas.getAllByRole('row').find((r) => r.textContent.includes('Apex Demand'));
        await expect(within(apex).getAllByText('—').length).toBeGreaterThan(0);
        await expect(apex).not.toHaveTextContent('$0');
        const total = canvasElement.querySelector('[data-test="total"]');
        await expect(total).toHaveTextContent('Total, 24 companies');
        await expect(total).toHaveTextContent('$938.7K');
        await expect(total).toHaveTextContent('—');
        await expect(canvasElement).toHaveTextContent('Rows overlap: a deal between two listed companies counts in both rows');
    },
};

export const SelectExpand = {
    name: 'Click a row: select and open endpoints · AC-27, AC-35',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const btn = canvas.getByRole('button', { name: 'BrightBid' });
        await expect(btn).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(btn);
        await waitFor(() => expect(btn).toHaveAttribute('aria-expanded', 'true'));
        await expect(btn).toHaveAttribute('aria-pressed', 'true');
        await expect(canvasElement.querySelectorAll('[data-test="endpoint"]')).toHaveLength(3);
        await userEvent.click(btn);
        await waitFor(() => expect(btn).toHaveAttribute('aria-expanded', 'false'));
        await expect(canvasElement.querySelectorAll('[data-test="endpoint"]')).toHaveLength(0);
    },
};

export const LossNewLost = {
    name: 'Loss, New and Lost rows · AC-10',
    args: { rows: [companyRows[9], companyRows[10], lostRow], total: null },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('−$600')).toBeInTheDocument();
        await expect(canvas.getByText('Loss-making in this period')).toBeInTheDocument();
        await expect(canvas.getByText('New')).toBeInTheDocument();
        await expect(canvas.getByText('Lost')).toBeInTheDocument();
    },
};

export const OneEndpoint = {
    name: 'One endpoint note · AC-29',
    args: { rows: [companyRows[9], companyRows[10]], total: null, selectedId: 10, expandedId: 10 },
    play: async ({ canvasElement }) => {
        await expect(canvasElement.querySelector('[data-test="sub-note"]')).toHaveTextContent(
            'One endpoint: same as the company row.',
        );
    },
};

export const Fits1280 = {
    name: 'Fits beside the panel at 1280 px · AC-12',
    render: interactive('822px'),
    play: async ({ canvasElement }) => {
        const box = canvasElement.querySelector('.ctable__box');
        await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
    },
};

export const Phone = {
    name: 'Phone: the table scrolls in its own box · AC-12',
    render: interactive('358px'),
    play: async ({ canvasElement }) => {
        const box = canvasElement.querySelector('.ctable__box');
        await expect(box.scrollWidth).toBeGreaterThan(box.clientWidth);
        await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    },
};

export const ReducedMotion = {
    name: 'Reduced motion: the chevron turns without animation · AC-36',
    args: { rows: companyRows.slice(0, 2), total: null },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'BrightBid' }));
        const chev = canvasElement.querySelector('.chev--open');
        await waitFor(() => expect(chev).not.toBeNull());
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            await expect(getComputedStyle(chev).transitionDuration).toBe('0s');
        }
    },
};
