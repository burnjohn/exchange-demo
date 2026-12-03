import TrendChart from './TrendChart.vue';

export default {
    title: 'Kit/Charts/TrendChart',
    component: TrendChart,
};

const names = ['Apex Demand', 'BrightBid', 'Lumen Apps', 'Northwind Ads', 'StreamNest TV', 'Orbit Media'];
const periods = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const rows = [['date', ...names], ...periods.map((p, i) => [p, ...names.map((_, n) => 9000 - n * 1300 + Math.round(Math.sin(i + n) * 1500))])];

export const NetProfit = {
    name: 'Net profit of the top names · AC-40',
    render: () => ({ components: { TrendChart }, data: () => ({ rows }), template: '<TrendChart title="Net Profit for by DSP" :rows="rows" />' }),
};
