// States of the exchange report (spec AC-14; redesign AC-3, AC-32), Totals and By period: loading, empty filters,
// no data for the period, error, and forbidden when a buyer or a seller opens the exchange URL. States come from
// `parameters.scenario`, the forbidden persona from `parameters.persona`; the screen has no persona props.
import ExchangeReport from './ExchangeReport.vue';
import { errorPlay, loadingPlay, messagePlay } from '../statePlays.js';

export default {
    title: 'Screens/Exchange report states',
    component: ExchangeReport,
    tags: ['screen'],
    parameters: { layout: 'fullscreen', persona: 'exchange' },
};

export const TotalsLoading = {
    name: 'Totals: loading skeleton · AC-3',
    parameters: { scenario: 'loading' },
    play: loadingPlay('Loading Sep–Nov 2026…'),
};

export const TotalsEmpty = {
    name: 'Totals: no companies match the filters · AC-3',
    parameters: { scenario: 'empty' },
    play: messagePlay('No companies match these filters.', { role: 'button', name: 'Clear filters' }),
};

export const TotalsNoData = {
    name: 'Totals: no statistics for the period · AC-3',
    parameters: { scenario: 'no-data' },
    play: messagePlay('No statistics for Sep–Nov 2026.', { role: 'button', name: 'Use the earliest available period' }),
};

export const TotalsError = {
    name: 'Totals: error, filters kept, Try again · AC-3',
    parameters: { scenario: 'error' },
    play: errorPlay,
};

export const ByPeriodLoading = {
    name: 'By period: loading skeleton · AC-3',
    args: { mode: 'by-period' },
    parameters: { scenario: 'loading' },
    play: loadingPlay('Loading Jun–Nov 2026…'),
};

export const ByPeriodEmpty = {
    name: 'By period: no companies match the filters · AC-3',
    args: { mode: 'by-period' },
    parameters: { scenario: 'empty' },
    play: messagePlay('No companies match these filters.', { role: 'button', name: 'Clear filters' }),
};

export const ByPeriodNoData = {
    name: 'By period: no statistics for the period · AC-3',
    args: { mode: 'by-period' },
    parameters: { scenario: 'no-data' },
    play: messagePlay('No statistics for Jun–Nov 2026.', { role: 'button', name: 'Use the earliest available period' }),
};

export const ByPeriodError = {
    name: 'By period: error, filters kept, Try again · AC-3',
    args: { mode: 'by-period' },
    parameters: { scenario: 'error' },
    play: errorPlay,
};

export const ForbiddenBuyer = {
    name: 'Totals: forbidden, opened as Buyer · Apex Demand · AC-32',
    parameters: { persona: 'buyer-apex' },
    play: messagePlay('This report is not available for Buyer · Apex Demand.', { role: 'link', name: 'Go to My purchases' }),
};

export const ForbiddenSeller = {
    name: 'Totals: forbidden, opened as Seller · StreamNest TV · AC-32',
    parameters: { persona: 'seller-streamnest' },
    play: messagePlay('This report is not available for Seller · StreamNest TV.', { role: 'link', name: 'Go to My sales' }),
};

export const ByPeriodForbiddenBuyer = {
    name: 'By period: forbidden, opened as Buyer · Apex Demand · AC-32',
    args: { mode: 'by-period' },
    parameters: { persona: 'buyer-apex' },
    play: messagePlay('This report is not available for Buyer · Apex Demand.', { role: 'link', name: 'Go to My purchases' }),
};

export const ByPeriodForbiddenSeller = {
    name: 'By period: forbidden, opened as Seller · StreamNest TV · AC-32',
    args: { mode: 'by-period' },
    parameters: { persona: 'seller-streamnest' },
    play: messagePlay('This report is not available for Seller · StreamNest TV.', { role: 'link', name: 'Go to My sales' }),
};
