const FinancialReport = () => import("@/js/views/finance/financialReport/FinancialReportAll.vue");
const FinancialReportProfitBy = () => import("@/js/views/finance/financialReport/FinancialReportAllProfitBy.vue");
const FinancialReportArpc = () => import("@/js/views/finance/financialReport/FinancialReportAllArpc.vue");

export default [
    { path: '/', redirect: { name: 'finance-financialreport' } },
    { path: '/finance/financialreport', name: 'finance-financialreport', component: FinancialReport, meta: { group: 'finance' }},
    { path: '/finance/financialreport/profit-by', name: 'finance-financialreport-profit-by', component: FinancialReportProfitBy, meta: { group: 'finance' }},
    { path: '/finance/financialreport/arpc', name: 'finance-financialreport-arpc', component: FinancialReportArpc, meta: { group: 'finance' }},
    { path: '*', redirect: { name: 'finance-financialreport' } },
];
