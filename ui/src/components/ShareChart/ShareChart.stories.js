import ShareChart from './ShareChart.vue';

export default {
    title: 'Kit/Charts/ShareChart',
    component: ShareChart,
};

const rows = [['Name', 'Net Profit'], ['Apex Demand', 42000], ['BrightBid', 31000], ['Lumen Apps', 18500], ['Northwind Ads', 9000], ['StreamNest TV', 4100], ['Other', 6200]];

export const WithOther = {
    name: 'Top names and the Other slice · AC-40, AC-41',
    render: () => ({ components: { ShareChart }, data: () => ({ rows }), template: '<ShareChart title="Net Profit for by DSP" :rows="rows" />' }),
};
