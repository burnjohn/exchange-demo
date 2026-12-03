// @vitest-environment jsdom
// Traffic spec AC-20, AC-22, AC-25: two charts over the 12 months with the selected ones shaded, the sentences, a table.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { concentrationView } from '../../reports/traffic.js';
import ConcentrationCard from './ConcentrationCard.vue';

const months = Array.from({ length: 12 }, (_, i) => ({
    month: `${i === 0 ? 2025 : 2026}-${String(i === 0 ? 12 : i).padStart(2, '0')}`, margin: 28 + (i % 3) * 0.4, top5BuyerShare: 68 + i * 0.5, top5SellerShare: 50 + i * 0.1,
}));

function card() {
    const view = concentrationView({ months, top5BuyersMonth: '2026-11', top5Buyers: [{ companyId: 1, name: 'Apex Demand' }] }, { from: '2026-09-01', to: '2026-11-30' });
    return mount(ConcentrationCard, {
        propsData: {
            title: view.title, marginRows: view.marginRows, shareRows: view.shareRows, shaded: view.shaded, marginAria: view.marginAria,
            shareAria: view.shareAria, marginSentence: view.marginSentence, shareSentence: view.shareSentence, table: view.table,
        },
    });
}

describe('ConcentrationCard', () => {
    it('draws margin and the shares as two named charts, each with the selected months shaded', () => {
        const w = card();
        const charts = w.findAll('svg[role="img"]');
        expect(charts).toHaveLength(2);
        expect(charts.at(0).attributes('aria-label')).toMatch(/^Margin by month, Dec 2025 – Nov 2026/);
        expect(w.findAll('.trend__band')).toHaveLength(2);
        expect(w.findAll('.trend__legend button').wrappers.map((b) => b.text())).toEqual(['Margin', 'Buyers, of bought from us', 'Sellers, of sold to us']);
    });

    it('the margin has an info tip in words and the top-5 sentence names the buyers', () => {
        const w = card();
        expect(w.find('[role="tooltip"]').text()).not.toContain('÷ bought');
        expect(w.find('[data-test="share-sentence"]').text()).toContain('(Apex Demand and 4 accounts without a company)');
        expect(w.find('[data-test="margin-sentence"]').text()).toContain('The shaded months are the selected period.');
    });

    it('Show as table: 12 rows', async () => {
        const w = card();
        await w.find('button.card__toggle').trigger('click');
        expect(w.findAll('tbody tr')).toHaveLength(12);
    });
});
