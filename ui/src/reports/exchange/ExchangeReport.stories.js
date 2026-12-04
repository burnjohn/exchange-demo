// Exchange financial report by company: Totals (canvas Main) and By period (canvas Period). Data comes from the
// data layer the Storybook decorator provides (persona toolbar or `parameters.persona`, `parameters.scenario`);
// args are only the first UI state a URL will carry (mode, selected company, By period query). Stories tagged
// `screen` only assert (their screenshots must not depend on a play's clicks); interaction stories are tagged
// `layout`: no screenshot, but the page-scroll check runs at 3 widths once their play has finished (spec AC-5).
import { expect, userEvent, waitFor, within } from '@storybook/test';
import ExchangeReport from './ExchangeReport.vue';

export default {
    title: 'Screens/Exchange report',
    component: ExchangeReport,
    parameters: { layout: 'fullscreen', persona: 'exchange' },
};

/** Waits for the screen's data: the hero figure (Totals) or the grid (By period). */
const ready = (canvasElement, text) => waitFor(() => expect(canvasElement).toHaveTextContent(text), { timeout: 4000 });
const rowButton = (canvasElement, name) => within(canvasElement).getByRole('button', { name });
const panel = (canvasElement, name) => within(canvasElement).findByRole('complementary', { name: `${name} details` });

// ---------------------------------------------------------------------------------------------- Totals (T25)

export const Totals = {
    name: 'Totals, BrightBid selected · AC-2, AC-4, AC-5, AC-6, AC-8, AC-9, AC-11, AC-12, AC-14',
    tags: ['screen'],
    args: { selected: 2 },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement, '$268.4K');
        await expect(canvasElement).toHaveTextContent('Exchange net profit, Sep–Nov 2026');
        await expect(canvasElement).toHaveTextContent(/6\.8%\s*vs Jun–Aug 2026 \(\$251\.3K\)/);
        const calc = canvas.getByRole('table', { name: 'How net profit is calculated' });
        await expect(calc).toHaveTextContent('$1,312.9K');
        await expect(calc).toHaveTextContent('$938.7K');
        await expect(canvas.getByRole('heading', { name: 'Money in from buyers, out to sellers' })).toBeInTheDocument();
        const brightBid = rowButton(canvasElement, 'BrightBid');
        await waitFor(() => expect(brightBid).toHaveAttribute('aria-expanded', 'true'));
        await expect(brightBid).toHaveAttribute('aria-pressed', 'true');
        const details = await panel(canvasElement, 'BrightBid');
        await waitFor(() => expect(details).toHaveTextContent('Our net profit from it'));
        const apex = canvas.getAllByRole('row').find((r) => r.textContent.includes('Apex Demand'));
        await expect(apex).not.toHaveTextContent('$0');
        // Loss-making hidden by default (redesign *Numbers*): the request filters netProfit > 0, no Lumen Apps row.
        await expect(canvas.getByRole('checkbox', { name: 'Show loss-making' })).not.toBeChecked();
        await expect(canvas.queryByRole('button', { name: 'Lumen Apps' })).toBeNull();
        await expect(canvasElement.querySelector('[data-test="total"]')).toHaveTextContent('Total, 21 companies');
        await expect(canvas.getByRole('button', { name: 'Show all 21 companies' })).toBeInTheDocument();
    },
};

export const ShareCard = {
    name: 'Totals · Share: who buys from us, then who sells to us · AC-1, AC-4, AC-11',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement, '$268.4K');
        const card = canvasElement.querySelector('[data-test="share-card"]');
        await expect(within(card).getByRole('heading', { name: 'Who buys from us: share of the period' })).toBeInTheDocument();
        await expect(within(card).getByRole('button', { name: 'Bought from us, by buyer' })).toHaveAttribute('aria-pressed', 'true');
        await expect(within(card).getByRole('img')).toHaveAttribute('aria-label', expect.stringMatching(/^Bought from us by buyer, Sep–Nov 2026: /));
        // Loss-making hidden: the donut sums the rows of the table and the legend says so.
        await expect(within(card).getByText(/Loss-making companies hidden by the filter are not in it/)).toBeInTheDocument();
        await userEvent.click(within(card).getByRole('button', { name: 'Sold to us, by seller' }));
        await expect(within(card).getByRole('heading', { name: 'Who sells to us: share of the period' })).toBeInTheDocument();
        await expect(within(card).getByRole('table', { name: 'Sold to us by seller, Sep–Nov 2026' })).toBeInTheDocument();
        // No new request: the card reads the rows of the table.
        await expect(canvas.getByRole('table', { name: 'Companies by net profit, Sep–Nov 2026' })).toBeInTheDocument();
    },
};

export const ShareCardAllCompanies = {
    name: 'Totals · Share with loss-making shown: the legend Total equals the table Total · AC-4, AC-11',
    tags: ['layout'],
    args: { query: { showLossMaking: true } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement, '$268.4K');
        const card = canvasElement.querySelector('[data-test="share-card"]');
        await waitFor(() => expect(card.querySelector('[data-test="total-note"]')).toBeNull());
        await expect(card).toHaveTextContent(/Total, 11 buyers\s*\$1,312\.9K/);
        await expect(canvasElement.querySelector('[data-test="total"]')).toHaveTextContent('$1,312.9K');
    },
};

export const ShareKeyboard = {
    name: 'Totals · Share: a focused legend row is read out · AC-7',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        await ready(canvasElement, '$268.4K');
        const card = canvasElement.querySelector('[data-test="share-card"]');
        within(card).getAllByText('Apex Demand')[0].focus();
        await waitFor(() => expect(card.querySelector('[aria-live="polite"]')).toHaveTextContent(/^Apex Demand: bought \$231\.4K, \d+\.\d% of /));
    },
};

export const MonthReadout = {
    name: 'Month readout on hover and focus · AC-7',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement, '$268.4K');
        const readout = canvasElement.querySelector('.hero [aria-live="polite"]');
        await expect(readout).toHaveTextContent('Nov 2026: bought $447.2K');
        canvas.getByRole('button', { name: /^Sep 2026/ }).focus();
        await waitFor(() => expect(readout).toHaveTextContent(/^Sep 2026: bought \$428\.6K, sold \$306\.9K/));
        await userEvent.hover(canvas.getByRole('button', { name: /^Mar 2026/ }));
        await waitFor(() => expect(readout).toHaveTextContent(/^Mar 2026: bought/));
    },
};

export const SelectRow = {
    name: 'Select a row: side panel with counterparts · AC-14, AC-30',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        await ready(canvasElement, '$268.4K');
        await expect(within(canvasElement).queryByRole('complementary')).toBeNull();
        await userEvent.click(within(canvasElement).getByRole('button', { name: 'Show all 21 companies' }));
        await userEvent.click(rowButton(canvasElement, 'StreamNest TV'));
        const details = await panel(canvasElement, 'StreamNest TV');
        await waitFor(() => expect(details).toHaveTextContent('Main counterparts'));
        await expect(rowButton(canvasElement, 'StreamNest TV')).toHaveAttribute('aria-pressed', 'true');
    },
};

export const PanelTrafficLink = {
    name: 'Panel of a company on both sides: Traffic links with its id, each side and the period (Traffic spec) · AC-5',
    tags: ['layout'],
    args: { selected: 2 },
    play: async ({ canvasElement }) => {
        const details = await panel(canvasElement, 'BrightBid');
        const buyer = await within(details).findByRole('link', { name: 'Traffic as a buyer' });
        await expect(buyer).toHaveAttribute('href', '/finance/financialreport/traffic?company=2&side=buyer');
        await expect(within(details).getByRole('link', { name: 'Traffic as a seller' })).toHaveAttribute('href', '/finance/financialreport/traffic?company=2&side=seller');
    },
};

export const ExpandRow = {
    name: 'Expand and collapse endpoint rows · AC-27, AC-29',
    tags: ['layout'],
    play: async ({ canvasElement }) => {
        await ready(canvasElement, '$268.4K');
        const bright = rowButton(canvasElement, 'BrightBid');
        await userEvent.click(bright);
        await waitFor(() => expect(canvasElement.querySelectorAll('[data-test="endpoint"]')).toHaveLength(3));
        await expect(bright).toHaveAttribute('aria-expanded', 'true');
        await userEvent.click(bright);
        await waitFor(() => expect(bright).toHaveAttribute('aria-expanded', 'false'));
        await expect(canvasElement.querySelectorAll('[data-test="endpoint"]')).toHaveLength(0);
        // The panel stays on the selected company when its rows collapse.
        await expect(await panel(canvasElement, 'BrightBid')).toBeInTheDocument();

        await userEvent.click(within(canvasElement).getByRole('button', { name: 'Show all 21 companies' }));
        const stream = rowButton(canvasElement, 'StreamNest TV');
        await userEvent.click(stream);
        await waitFor(() => expect(canvasElement.querySelector('[data-test="sub-note"]')).toHaveTextContent('One endpoint: same as the company row.'));
    },
};

// The canvas shows "Show loss-making" on only to demonstrate Loss: the story opens with that filter on (the
// first filter state a URL will carry), not with a data or persona prop.
export const LossMaking = {
    name: 'Loss-making company: Loss badge, panel says it in words · AC-10, AC-15',
    tags: ['screen'],
    args: { selected: 108, query: { showLossMaking: true } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement, '$268.4K');
        await expect(within(canvasElement).getByRole('checkbox', { name: 'Show loss-making' })).toBeChecked();
        const lumen = within(canvasElement).getAllByRole('row').find((r) => r.textContent.includes('Lumen Apps'));
        await expect(within(lumen).getByText('Loss-making in this period')).toBeInTheDocument();
        await expect(lumen.textContent).toMatch(/−\$/);
        const details = await panel(canvasElement, 'Lumen Apps');
        await waitFor(() => expect(details).toHaveTextContent('Loss-making in this period: what we pay it for traffic'));
        await expect(details.querySelector('[data-test="split-bar"]')).toBeNull();
    },
};

export const PersonaFromToolbar = {
    name: 'Persona from the toolbar (no persona props) · AC-32',
    tags: ['screen'],
    parameters: { persona: undefined },
    play: async ({ canvasElement, globals }) => {
        const persona = (globals && globals.persona) || 'exchange';
        if (persona === 'exchange') {
            await ready(canvasElement, '$268.4K');
            await expect(canvasElement.querySelector('.brand')).toHaveTextContent('Exchange');
        } else {
            await ready(canvasElement, 'This report is not available for');
        }
    },
};

// ------------------------------------------------------------------------------------------- By period (T26)

export const ByPeriod = {
    name: 'By period: net profit, months as columns · AC-16, AC-17',
    tags: ['screen'],
    args: { mode: 'by-period' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement, 'Net profit by company and month');
        const grid = await canvas.findByRole('table', { name: /^Net profit by company and month/ });
        await expect(within(grid).getAllByRole('columnheader').map((h) => h.textContent.trim())[1]).toBe('Jun 2026');
        await expect(canvasElement.querySelector('[data-test="legend"]')).toHaveTextContent(/Loss\s*Profit/);
        await expect(canvas.getByRole('button', { name: 'Net profit' })).toHaveAttribute('aria-pressed', 'true');
    },
};

export const ByPeriodBought = {
    name: 'By period: Bought from us, "—" without a buyer account · AC-17, AC-19',
    tags: ['screen'],
    args: { mode: 'by-period', query: { metric: 'dspSpend' } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement, 'Bought from us, by company and month');
        const row = within(canvasElement).getAllByRole('row').find((r) => r.textContent.includes('BlueOrbit'));
        await expect(within(row).getAllByText('—').length).toBeGreaterThanOrEqual(6);
        await expect(canvasElement.querySelector('[data-test="legend"]')).toHaveTextContent(/Less\s*More/);
    },
};

export const ByPeriodSold = {
    name: 'By period: Sold to us · AC-16, AC-17',
    tags: ['screen'],
    args: { mode: 'by-period', query: { metric: 'sspSpend' } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement, 'Sold to us, by company and month');
        const row = within(canvasElement).getAllByRole('row').find((r) => r.textContent.includes('Apex Demand'));
        await expect(within(row).getAllByText('—').length).toBeGreaterThanOrEqual(6);
    },
};

export const ByPeriodNet = {
    name: 'By period: Net (bought − sold), two hues around zero · AC-16, AC-17',
    tags: ['screen'],
    args: { mode: 'by-period', query: { metric: 'netBoughtSold' } },
    play: async ({ canvasElement }) => {
        await ready(canvasElement, 'Net (bought − sold), by company and month');
        await expect(canvasElement.querySelector('[data-test="legend"]')).toHaveTextContent(/Sold more\s*Bought more/);
    },
};

export const SwitchMetric = {
    name: 'Switch metric and layout: grid values change, Totals ↔ By period · AC-16',
    tags: ['layout'],
    args: { mode: 'by-period' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement, 'Net profit by company and month');
        const before = canvas.getByRole('table', { name: /by company and month/ }).textContent;
        await userEvent.click(canvas.getByRole('button', { name: 'Bought from us' }));
        await ready(canvasElement, 'Bought from us, by company and month');
        await waitFor(() => expect(canvas.getByRole('table', { name: /by company and month/ }).textContent).not.toBe(before));
        await expect(canvas.getByRole('button', { name: 'Bought from us' })).toHaveAttribute('aria-pressed', 'true');

        await userEvent.click(canvas.getByRole('link', { name: 'Totals' }));
        await ready(canvasElement, 'Companies by net profit');
        await expect(canvas.getByRole('link', { name: 'Totals' })).toHaveAttribute('aria-current', 'page');
        await ready(canvasElement, '$268.4K');
        await userEvent.click(canvas.getByRole('link', { name: 'By period' }));
        // The metric is part of the URL state: By period opens on the metric the person chose.
        await ready(canvasElement, 'Bought from us, by company and month');
    },
};

export const TooManyColumns = {
    name: 'By period: more than 13 columns, no grid · AC-18',
    tags: ['screen'],
    args: { mode: 'by-period', query: { period: 'sep-nov-2026', groupBy: 'day' } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement, "91 days don't fit. Switch to Month, or narrow the period.");
        await expect(canvas.queryByRole('table', { name: /by company and/ })).toBeNull();
        await expect(canvas.getByRole('button', { name: 'Narrow the period' })).toBeInTheDocument();
        await expect(canvas.getByRole('button', { name: 'Switch to Month' })).toBeInTheDocument();
    },
};

export const TooManySwitchToMonth = {
    name: 'By period: Switch to Month brings the grid back · AC-18',
    tags: ['layout'],
    args: { mode: 'by-period', query: { period: 'sep-nov-2026', groupBy: 'day' } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await ready(canvasElement, "91 days don't fit.");
        await userEvent.click(canvas.getByRole('button', { name: 'Switch to Month' }));
        await waitFor(() => expect(canvas.getByRole('combobox', { name: 'Group by' })).toHaveTextContent('Month'));
    },
};

export const WeekGuard = {
    name: 'By period: Week works; 14 weeks in Sep–Nov are too many, so the guard · AC-16, AC-18',
    tags: ['screen'],
    args: { mode: 'by-period', query: { groupBy: 'week' } },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await waitFor(() => expect(canvas.getByRole('button', { name: 'Narrow the period' })).toBeInTheDocument(), { timeout: 4000 });
        await expect(canvas.getByRole('combobox', { name: 'Group by' })).toHaveTextContent('Week');
        await expect(canvas.getByRole('button', { name: 'Switch to Month' })).toBeInTheDocument();
        await expect(canvas.queryByRole('alert')).toBeNull();
    },
};
