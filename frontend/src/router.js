import { reports } from '@/reports';
import ReportPage from '@/components/ReportPage.vue';

/** One route per report config; the page component is the same for all of them. */
export const routes = [
    { path: '/', redirect: { name: reports[0].routeName } },
    ...reports.map((config) => ({ path: config.path, name: config.routeName, component: ReportPage, props: { config } })),
    { path: '*', redirect: { name: reports[0].routeName } },
];
