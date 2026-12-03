// CompanyPanel view models for kit stories and tests, copied from the Main canvas side panel
// (docs/design/canvas/Main.dc.html). Not API mocks.
import { monthPoints } from '../charts/storyMonths.js';

const cp = (id, name, amount, share) => ({ id, name, amount, share });
const ready = { state: 'ready' };

export const brightBidPanel = {
    status: ready,
    id: 1,
    name: 'BrightBid',
    sides: ['buyer', 'seller'],
    accounts: 'Buyer account “BrightBid” and seller account “Bright Bid Inc.”, linked by J. Park on 12 Nov 2026.',
    sold: 61200,
    bought: 228400,
    net: 167200,
    netProfit: 69800,
    split: { onPurchases: 50300, onSales: 19500 },
    lossMaking: false,
    months: monthPoints({
        bought: [55.2, 52.4, 54.0, 57.6, 60.9, 64.3, 68.4, 70.6, 72.7, 73.9, 76.0, 78.5],
        sold: [15.1, 14.6, 15.4, 16.3, 17.2, 18.1, 19.2, 19.6, 20.0, 19.9, 20.4, 20.9],
        netProfit: [16.2, 15.0, 15.7, 17.0, 17.9, 18.8, 19.9, 20.6, 21.3, 21.1, 22.7, 26.0],
    }),
    counterparts: [
        {
            title: 'Sellers it bought from, of $228.4K',
            side: 'buyer',
            items: [
                cp(4, 'BlueOrbit Media', 59400, 26),
                cp(5, 'Pixelwave Publishing', 41100, 18),
                cp(7, 'Vertex Sports', 36500, 16),
                cp(9, 'NorthPeak News', 22800, 10),
                cp(10, 'StreamNest TV', 11400, 5),
                cp(null, 'Other (9)', 57200, 25),
            ],
        },
        {
            title: 'Buyers of its traffic, of $61.2K',
            side: 'seller',
            items: [
                cp(2, 'Apex Demand', 15900, 26),
                cp(3, 'Falcon Programmatic', 11000, 18),
                cp(6, 'Kinetic Video Ads', 9800, 16),
                cp(8, 'Cobalt DSP', 6100, 10),
                cp(5, 'Pixelwave Publishing', 3100, 5),
                cp(null, 'Other (6)', 15300, 25),
            ],
        },
    ],
};

export const apexPanel = {
    status: ready,
    id: 2,
    name: 'Apex Demand',
    sides: ['buyer'],
    accounts: 'Buyer account “Apex Demand”. No seller account.',
    sold: null,
    bought: 231400,
    net: null,
    netProfit: 52900,
    split: { onPurchases: 52900, onSales: 0 },
    lossMaking: false,
    months: monthPoints({
        bought: [61.2, 58.9, 60.4, 63.1, 65.0, 67.2, 71.0, 72.9, 74.2, 74.3, 77.3, 79.8],
        netProfit: [13.9, 13.4, 13.8, 14.4, 14.8, 15.3, 16.2, 16.6, 16.9, 17.0, 17.6, 18.3],
    }),
    counterparts: [
        {
            title: 'Sellers it bought from, of $231.4K',
            side: 'buyer',
            items: [
                cp(4, 'BlueOrbit Media', 60200, 26),
                cp(5, 'Pixelwave Publishing', 41700, 18),
                cp(7, 'Vertex Sports', 37000, 16),
                cp(9, 'NorthPeak News', 23100, 10),
                cp(10, 'StreamNest TV', 11600, 5),
                cp(null, 'Other (9)', 57800, 25),
            ],
        },
    ],
};

export const lumenPanel = {
    status: ready,
    id: 11,
    name: 'Lumen Apps',
    sides: ['seller'],
    accounts: 'Seller account “Lumen Apps”. No buyer account.',
    sold: 14100,
    bought: null,
    net: null,
    netProfit: -600,
    split: null,
    lossMaking: true,
    months: monthPoints({
        sold: [6.0, 5.8, 5.6, 5.4, 5.3, 5.2, 5.0, 4.9, 4.8, 4.7, 4.7, 4.7],
        netProfit: [2.1, 1.9, 1.7, 1.5, 1.2, 1.0, 0.8, 0.6, 0.4, 0.2, -0.3, -0.5],
    }),
    counterparts: [
        {
            title: 'Buyers of its traffic, of $14.1K',
            side: 'seller',
            items: [
                cp(2, 'Apex Demand', 3700, 26),
                cp(3, 'Falcon Programmatic', 2500, 18),
                cp(6, 'Kinetic Video Ads', 2300, 16),
                cp(8, 'Cobalt DSP', 1400, 10),
                cp(1, 'BrightBid', 700, 5),
                cp(null, 'Other (6)', 3500, 25),
            ],
        },
    ],
};
