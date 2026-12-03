// Cabinet copy (financial-report-views.md §6 "Cabinets"; canvas Buyer, Seller, Both). `{period}` is the
// period label of the view model.

export const SIDE_COPY = Object.freeze({
    buyer: {
        valueKey: 'bought',
        hero: 'You bought',
        section: 'What you bought',
        caption: (period) => `Traffic you bought through the exchange, ${period}.`,
        tip: (period) => `Total spend on impressions you bought, ${period}.`,
        impressions: 'Impressions',
        cpm: 'Average CPM you paid',
        cpmTip: 'Spend ÷ impressions × 1,000',
        chart: 'Spend by month',
        table: 'Your purchases by month',
        column: 'You bought',
    },
    seller: {
        valueKey: 'sold',
        hero: 'You sold',
        section: 'What you sold',
        caption: (period) => `Traffic you sold to the exchange, ${period}.`,
        tip: (period) => `Total earnings for impressions you sold, ${period}. Impressions marked no-pay are not included.`,
        impressions: 'Impressions sold',
        cpm: 'Average CPM you earned',
        cpmTip: 'Earnings ÷ impressions × 1,000',
        chart: 'Earnings by month',
        table: 'Your sales by month',
        column: 'You sold',
    },
});

export const BOTH_NOTE =
    'Figures update every few minutes. The current month is incomplete. Sales and purchases are shown separately: this page never pairs what you bought with what you sold.';

/** "Dec 2025 – Nov 2026" from the 12 chart months. */
export const yearLabel = (months) => (months.length ? `${months[0].label} – ${months[months.length - 1].label}` : '');
