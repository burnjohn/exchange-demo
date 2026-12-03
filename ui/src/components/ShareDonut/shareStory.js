// Story data of the donut: the canvas numbers (Share.dc.html, "Bought from us", Sep–Nov 2026).
const slice = (id, name, value, share, sharePrev, extra = {}) => ({
    id, name, value, share, sharePrev, points: sharePrev === null ? null : Math.round((share - sharePrev) * 10) / 10, isNew: false, isOther: false, ...extra,
});

export const boughtMeasure = { key: 'bought', who: 'buyers', whoOne: 'buyer', column: 'Buyer', amount: 'Bought from us' };
export const soldMeasure = { key: 'sold', who: 'sellers', whoOne: 'seller', column: 'Seller', amount: 'Sold to us' };

export const boughtSlices = [
    slice(1, 'Apex Demand', 231400, 17.6, 17.1),
    slice(2, 'BrightBid', 228400, 17.4, 16.5),
    slice(3, 'Falcon Programmatic', 219000, 16.7, 16.9),
    slice(4, 'Kinetic Video Ads', 172500, 13.1, 12.8),
    slice(5, 'Cobalt DSP', 156100, 11.9, 12.2),
    slice(6, 'Orbitra DSP', 64200, 4.9, 5.2),
    slice('other', 'Other (8 buyers)', 241300, 18.4, 19.3, { isOther: true }),
];
export const boughtTotal = 1312900;

export const fewSlices = [slice(1, 'BlueOrbit Media', 190600, 66, 58), slice(2, 'StreamNest TV', 98200, 34, 0, { isNew: true, sharePrev: 0, points: 34 })];
