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
