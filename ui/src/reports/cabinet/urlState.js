// Traffic parameters of the cabinets in the URL (traffic spec 2026-12-03-traffic-charts-v2 AC-23): the side a company on both
// sides reads ("As a seller" is the first and the default) and the measure ("Impressions"; the money is the default).
// A cabinet never carries a company, a manager or the other persona's parameters: the scope comes from the actor.
const one = (value) => (Array.isArray(value) ? value[0] : value);

/** @returns {{ side: 'seller' | 'buyer', measure: 'money' | 'impressions' }} the first state of "Your traffic" */
export function parseCabinetTrafficQuery(raw = {}) {
    return {
        side: one(raw.side) === 'buyer' ? 'buyer' : 'seller',
        measure: one(raw.measure) === 'impressions' ? 'impressions' : 'money',
    };
}

/** Query object of the state; defaults are left out. `side` only matters to a company on both sides. */
export function cabinetTrafficStateToQuery({ side = 'seller', measure = 'money' } = {}) {
    const out = {};
    if (side === 'buyer') out.side = 'buyer';
    if (measure === 'impressions') out.measure = 'impressions';
    return out;
}
