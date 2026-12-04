// Routes per persona (redesign AC-26, AC-32; what-changed AC-8). The exchange has the report by company (Totals and
// By period in one route, the layout in the URL) and What changed beside the old report pages (kept until the
// other reports move onto the kit); a buyer, seller or both-sided company has its cabinet. Whoever opens a
// route of another persona is sent home (cabinets) or sees the forbidden state with a link to the cabinet
// (exchange screens, which the API refuses).
import { reports } from '@/reports';
import { PATHS } from '@/personaRoutes';
import ReportScreen from '@/reports/ReportScreen.vue';
import ExchangeReport from '@/reports/exchange/ExchangeReport.vue';
import Traffic from '@/reports/exchange/Traffic.vue';
import WhatChanged from '@/reports/exchange/WhatChanged.vue';
import BothCabinet from '@/reports/cabinet/BothCabinet.vue';
import BuyerCabinet from '@/reports/cabinet/BuyerCabinet.vue';
import SellerCabinet from '@/reports/cabinet/SellerCabinet.vue';
import { parseCabinetTrafficQuery } from '@/reports/cabinet/urlState.js';
import { parseChangesQuery, parseExchangeQuery, parseTrafficQuery } from '@/reports/exchange/urlState.js';

/** The first state of "Your traffic" (side and measure) from the URL; the company is the actor's, never the URL's. */
const cabinetProps = (route) => ({ trafficQuery: parseCabinetTrafficQuery(route.query) });

const Blank = { render: (h) => h('div') };

/** One route per report config (the same kit screen for all), the redesigned screens, and a catch-all the guard redirects. */
export const routes = [
    { path: '/', name: 'home', component: Blank },
    ...reports.map((config) => ({ path: config.path, name: config.routeName, component: ReportScreen, props: (route) => ({ config, query: route.query }) })),
    {
        path: PATHS.EXCHANGE,
        name: 'exchange-report',
        component: ExchangeReport,
        props: (route) => parseExchangeQuery(route.query),
    },
    { path: PATHS.CHANGES, name: 'what-changed', component: WhatChanged, props: (route) => parseChangesQuery(route.query) },
    { path: PATHS.TRAFFIC, name: 'traffic', component: Traffic, props: (route) => parseTrafficQuery(route.query) },
    { path: PATHS.BOTH, name: 'cabinet-both', component: BothCabinet, props: cabinetProps },
    { path: PATHS.BUYER, name: 'cabinet-buyer', component: BuyerCabinet, props: cabinetProps },
    { path: PATHS.SELLER, name: 'cabinet-seller', component: SellerCabinet, props: cabinetProps },
    { path: '*', name: 'not-found', component: Blank },
];
