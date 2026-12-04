// Fixed copy of the exchange screens (financial-report-views.md §6 tooltips, canvas Main and Period).

export const HERO_TIP =
    'What the exchange earned after buyer revenue share and SWYM deals. Net profit = buyer spend × (1 − revenue share) − seller payout − SWYM deduction.';

/** Totals / By period toggle: links, so the URL can carry the layout later (redesign AC-13). */
export const MODES = Object.freeze([
    { value: 'totals', label: 'Totals', href: '#totals' },
    { value: 'by-period', label: 'By period', href: '#by-period' },
]);

/** Rows before "Show all {n} companies" (canvas Main shows 11 of 24). */
export const ROWS_SHOWN = 11;

/** By period: the metric switch (redesign AC-16), in the canvas order. */
export const METRIC_OPTIONS = Object.freeze([
    { value: 'netProfit', label: 'Net profit' },
    { value: 'dspSpend', label: 'Bought from us' },
    { value: 'sspSpend', label: 'Sold to us' },
    { value: 'netBoughtSold', label: 'Net (bought − sold)' },
]);

/** By period: grid title per metric, followed by ", {period}". */
export const METRIC_TITLES = Object.freeze({
    netProfit: 'Net profit by company and month',
    dspSpend: 'Bought from us, by company and month',
    sspSpend: 'Sold to us, by company and month',
    netBoughtSold: 'Net (bought − sold), by company and month',
});

/** By period: the KPI of the chosen metric (§6 labels and tooltips). */
export const METRIC_KPI = Object.freeze({
    netProfit: { label: 'Net profit', tip: HERO_TIP },
    dspSpend: { label: 'Bought from us', swatch: 'bought', tip: 'What buyers owe the exchange for the traffic they bought. Equals total buyer spend.' },
    sspSpend: { label: 'Sold to us', swatch: 'sold', tip: "What the exchange owes sellers for their traffic. Equals total seller payout. 'No-pay' inventory counts as $0." },
});

/** Share card (share-chart spec AC-1, AC-9): the switch and the copy of each side. */
export const SHARE_SIDES = Object.freeze([
    { value: 'bought', label: 'Bought from us, by buyer' },
    { value: 'sold', label: 'Sold to us, by seller' },
]);

export const SHARE_COPY = Object.freeze({
    bought: {
        title: 'Who buys from us: share of the period',
        lead: (period) => `What each buyer paid the exchange in ${period}, as a share of everything bought. Hover a row or a slice to see its numbers.`,
        empty: (period) => `No purchases from buyers in ${period}. Try a longer period.`,
    },
    sold: {
        title: 'Who sells to us: share of the period',
        lead: (period) => `What the exchange paid each seller in ${period}, as a share of everything sold to us. Hover a row or a slice to see its numbers.`,
        empty: (period) => `No sales to us in ${period}. Try a longer period.`,
    },
});

/** The legend Total of the card while loss-making companies are hidden (share-chart spec, open questions). */
export const SHARE_HIDDEN_NOTE = 'The total counts the companies in the table. Loss-making companies hidden by the filter are not in it.';

/** What changed (what-changed spec; canvas Changes): fixed copy and the empty messages. */
export const CHANGES_COPY = Object.freeze({
    LEAD: 'Companies whose net profit moved by 3% and $1K or more against their own previous period, plus new, stopped and loss-making companies. Most urgent first.',
    FOOT: 'Each company is compared with itself, never with the average. Bars in a card share one scale. A partial month is compared with the same days of the previous period. Exchange only: buyer and seller cabinets never show this list.',
    /** The message of an empty list (AC-12 for All, a kind-specific one when only that kind is empty). */
    nothing: (model, kind) => {
        if (!model.hasPrevious && kind === 'all') return `No data for ${model.previousLabel} to compare with. No new or loss-making companies either.`;
        if (kind === 'all') return `No company moved by 3% and $1K or more vs ${model.previousLabel}. No new, stopped or loss-making companies.`;
        return `No company in this kind vs ${model.previousLabel}.`;
    },
});

/** Traffic: what each filter changes (traffic spec 2026-12-03-traffic-charts-v2 AC-3). */
export const TRAFFIC_TIPS = Object.freeze({
    period: 'The days the charts cover. Every change compares with the period of the same length just before.',
    company: "One company as a buyer or as a seller: the funnel, the hours, the countries and the devices count only that side. A company on both sides is listed twice. Margin and concentration stay exchange-wide.",
    manager: "Only the accounts of this account manager count in the funnel, the hours, the countries and the devices. Margin and concentration stay exchange-wide.",
    measure: 'What the hour grid and the country and device bars add up: the net profit the exchange made, or the number of impressions.',
});
