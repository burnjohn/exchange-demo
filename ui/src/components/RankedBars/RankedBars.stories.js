// Ranked bars of the traffic (spec 2026-12-03-traffic-charts-v2 AC-16 … AC-19, AC-25) on the numbers of the design.
import { expect, userEvent, within } from '@storybook/test';
import { countriesView, devicesView, labelMap } from '../../reports/traffic.js';
import RankedBars from './RankedBars.vue';

export default {
    title: 'Kit/Traffic/RankedBars',
    component: RankedBars,
};

const COUNTRIES = labelMap([
    { code: 'USA', name: 'United States' }, { code: 'GBR', name: 'United Kingdom' }, { code: 'DEU', name: 'Germany' }, { code: 'FRA', name: 'France' },
    { code: 'UKR', name: 'Ukraine' }, { code: 'SGP', name: 'Singapore' }, { code: 'CAN', name: 'Canada' }, { code: 'NLD', name: 'Netherlands' }, { code: 'IRL', name: 'Ireland' },
]);
const DEVICES = labelMap([{ code: 1, name: 'Mobile / tablet' }, { code: 2, name: 'Desktop' }, { code: 3, name: 'Connected TV' }, { code: 4, name: 'Phone' }]);

const TOTAL = 268400;
const PREVIOUS_TOTAL = 251000;
/** Values that add up to `total` from shares in percent. */
const split = (total, shares) => shares.map((s) => Math.round((total * s) / 100));
const bars = (codes, shares, previousShares, total = TOTAL, previousTotal = PREVIOUS_TOTAL) => {
    const values = split(total, shares);
    const previous = previousShares.map((s) => (s === null ? 0 : Math.round((previousTotal * s) / 100)));
    return codes.map((code, i) => ({ code, value: values[i], previous: previous[i] }));
};

const EXCHANGE = {
    countries: bars(['USA', 'GBR', 'DEU', 'FRA', 'UKR', 'SGP', 'CAN', 'NLD'], [41.2, 14.8, 11.3, 8.1, 6.4, 5.9, 4.2, 3.1], [40.6, 15.2, 11.1, 8.4, 5.3, 6.4, 4.1, 3.3]),
    other: { count: 6, value: Math.round(TOTAL * 0.05), previous: Math.round(PREVIOUS_TOTAL * 0.056) },
    devices: bars([3, 4, 2, 1], [38.4, 27.9, 21.6, 12.1], [36.1, 28.7, 22.7, 12.5]),
    total: TOTAL,
    previousTotal: PREVIOUS_TOTAL,
};
const NEW_SELLER = {
    countries: bars(['GBR', 'USA', 'DEU', 'IRL', 'NLD'], [58.4, 21.7, 9.8, 6.2, 3.9], [null, null, null, null, null], 9600, 0),
    other: null,
    devices: bars([3, 2, 4, 1], [71.5, 16.2, 8.9, 3.4], [null, null, null, null], 9600, 0),
    total: 9600,
    previousTotal: 0,
};

const story = (args, extra = {}) => ({
    ...extra,
    render: () => ({ components: { RankedBars }, data: () => ({ args }), template: '<div style="max-width: 720px; padding: 20px"><RankedBars v-bind="args" /></div>' }),
});

const exchange = { measure: 'money', side: 'exchange', viewer: 'exchange', countries: COUNTRIES, devices: DEVICES };

export const Countries = story({ ...countriesView(EXCHANGE, exchange), tone: 'ink' }, {
    name: 'Countries: 8 largest, then Other (6 countries), share and change in pp · AC-16',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        const table = canvas.getByRole('table', { name: /^Net profit by country/ });
        await expect(within(table).getAllByRole('row')).toHaveLength(9);
        await expect(canvas.getByText('Other (6 countries)')).toBeInTheDocument();
        await expect(canvasElement.querySelector('[data-row="USA"]')).toHaveTextContent(/United States\s*\$110\.6K\s*41\.2%\s*▲ 0\.6 pp/);
    },
});

export const BarsAddUp = story({ ...countriesView(EXCHANGE, exchange), tone: 'ink' }, {
    name: 'The lead states the total the bars add up to · AC-17',
    play: async ({ canvasElement }) => {
        await expect(canvasElement.querySelector('[data-test="lead"]')).toHaveTextContent('8 largest, the rest in Other. Bars add up to $268.4K.');
    },
});

export const Devices = story({ ...devicesView(EXCHANGE, exchange), tone: 'ink' }, {
    name: 'Devices from the OpenRTB list, every type with traffic · AC-16, AC-18',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByText('Connected TV')).toBeInTheDocument();
        await expect(canvasElement.querySelector('[data-test="lead"]')).toHaveTextContent('Every device type with traffic.');
        await expect(canvasElement.querySelector('[data-test="sentence"]')).toHaveTextContent('Connected TV carries 38.4% of net profit (▲ 2.3 pp).');
    },
});

export const UnknownCodes = story({ ...devicesView({ ...EXCHANGE, devices: bars([9, 3], [30, 70], [30, 70]) }, { ...exchange, devices: DEVICES }), tone: 'ink' }, {
    name: 'A code without a name reads Other device (9) · AC-18',
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText('Other device (9)')).toBeInTheDocument();
    },
});

export const CountryCodeFallback = story({ ...countriesView(EXCHANGE, { ...exchange, countries: labelMap([]) }), tone: 'ink' }, {
    name: 'Without a country list the code is the label · AC-19',
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByText('USA')).toBeInTheDocument();
    },
});

export const NewSeller = story({ ...countriesView(NEW_SELLER, { measure: 'money', side: 'seller', viewer: 'seller', countries: COUNTRIES, devices: DEVICES }), tone: 'sold' }, {
    name: 'A new seller: no previous period, every change reads New · AC-16',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.queryByText(/^Other \(/)).toBeNull();
        for (const row of canvasElement.querySelectorAll('[data-row]')) await expect(row).toHaveTextContent('New');
        await expect(canvasElement.querySelector('[data-test="lead"]')).toHaveTextContent('Every country with traffic. Bars add up to $9.6K.');
        await expect(canvas.getByRole('heading', { name: 'Your revenue by country' })).toBeInTheDocument();
    },
});

export const ShowAsTable = story({ ...devicesView(EXCHANGE, exchange), tone: 'ink' }, {
    name: 'Show as table: amount, share and change as text · AC-25',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Show as table' }));
        const table = canvas.getByRole('table', { name: 'Net profit by device' });
        await expect(within(table).getAllByRole('row')).toHaveLength(5);
        await expect(within(table).getByRole('rowheader', { name: 'Connected TV' })).toBeInTheDocument();
    },
});
