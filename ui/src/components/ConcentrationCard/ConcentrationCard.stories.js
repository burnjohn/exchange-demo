// Margin and concentration (exchange only; traffic spec 2026-12-03-traffic-charts-v2 AC-20, AC-22, AC-25) on the numbers of the
// design: 12 months ending Nov 2026, the selected Sep–Nov shaded, margin, the two top-5 shares and the top-5 sentence.
import { expect, userEvent, within } from '@storybook/test';
import { concentrationView } from '../../reports/traffic.js';
import ConcentrationCard from './ConcentrationCard.vue';

export default {
    title: 'Kit/Traffic/ConcentrationCard',
    component: ConcentrationCard,
};

const MONTHS = ['2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const MARGIN = [28.9, 29.1, 29.4, 29.0, 28.7, 28.8, 28.9, 28.6, 28.9, 28.4, 28.7, 28.3];
const BUY5 = [68.2, 68.9, 69.4, 70.1, 70.0, 70.8, 71.6, 72.0, 72.5, 73.1, 73.6, 74.0];
const SELL5 = [49.8, 50.3, 50.1, 50.6, 51.0, 50.7, 51.2, 51.4, 51.0, 51.3, 51.9, 51.6];

const concentration = (buyers) => ({
    months: MONTHS.map((month, i) => ({ month, margin: MARGIN[i], top5BuyerShare: BUY5[i], top5SellerShare: SELL5[i] })),
    top5BuyersMonth: '2026-11',
    top5Buyers: buyers.map((name, i) => ({ companyId: i + 1, name })),
});

function props(buyers = ['Apex Demand', 'BrightBid', 'Falcon Programmatic', 'Kinetic Video Ads', 'Orbit Media']) {
    const view = concentrationView(concentration(buyers), { from: '2026-09-01', to: '2026-11-30' });
    return {
        title: view.title,
        lead: 'Whole exchange, whatever company is picked above. Exchange only: never shown in a cabinet.',
        marginRows: view.marginRows,
        shareRows: view.shareRows,
        shaded: view.shaded,
        marginAria: view.marginAria,
        shareAria: view.shareAria,
        marginSentence: view.marginSentence,
        shareSentence: view.shareSentence,
        table: view.table,
    };
}

const story = (args, extra = {}) => ({
    ...extra,
    render: () => ({ components: { ConcentrationCard }, data: () => ({ args }), template: '<div style="max-width: 1300px; padding: 20px"><ConcentrationCard v-bind="args" /></div>' }),
});

export const Twelve = story(props(), {
    name: 'Margin and the share of the 5 largest, 12 months, selected months shaded · AC-20',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByRole('heading', { name: 'Margin and concentration, Dec 2025 – Nov 2026' })).toBeInTheDocument();
        await expect(canvasElement.querySelectorAll('.trend__band')).toHaveLength(2);
        await expect(canvas.getAllByRole('img').length).toBe(2);
        await expect(canvas.getByRole('img', { name: /^Margin by month, Dec 2025 – Nov 2026/ })).toBeInTheDocument();
        await expect(canvas.getByRole('button', { name: 'About Margin' })).toBeInTheDocument();
        await expect(canvasElement.querySelector('[role="tooltip"]')).toHaveTextContent('what buyers paid minus what the exchange paid sellers');
    },
});

export const TopFive = story(props(), {
    name: 'The sentence names the 5 largest buyers of the last full month · AC-22',
    play: async ({ canvasElement }) => {
        await expect(canvasElement.querySelector('[data-test="share-sentence"]')).toHaveTextContent(
            'In Nov 2026 the 5 largest buyers brought 74.0% of what buyers bought from us (Apex Demand, BrightBid, Falcon Programmatic, Kinetic Video Ads, Orbit Media), up from 68.2% in Dec 2025. The 5 largest sellers: 51.6%.',
        );
    },
});

export const FewBuyers = story(props(['Apex Demand', 'BrightBid']), {
    name: 'Fewer than 5 named: the rest are accounts without a company · AC-22',
    play: async ({ canvasElement }) => {
        await expect(canvasElement.querySelector('[data-test="share-sentence"]')).toHaveTextContent(
            'the 5 largest buyers brought 74.0% of what buyers bought from us (Apex Demand, BrightBid and 3 accounts without a company)',
        );
    },
});

export const ShowAsTable = story(props(), {
    name: 'Show as table: 12 months of margin and both shares · AC-25',
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await userEvent.click(canvas.getByRole('button', { name: 'Show as table' }));
        const table = canvas.getByRole('table', { name: 'Margin and concentration, Dec 2025 – Nov 2026' });
        await expect(within(table).getAllByRole('row')).toHaveLength(13);
    },
});
