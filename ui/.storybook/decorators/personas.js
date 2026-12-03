// Personas of the Storybook toolbar (spec AC-15): the actor a screen gets from the data layer. Company ids are
// the seed's ids the X-Company-Id header takes (src/mocks/README.md).
export const PERSONAS = Object.freeze({
    exchange: { title: 'Exchange', actor: { persona: 'exchange', company: null } },
    'buyer-apex': { title: 'Buyer · Apex Demand', actor: { persona: 'buyer', company: { id: 1, name: 'Apex Demand' } } },
    'seller-streamnest': { title: 'Seller · StreamNest TV', actor: { persona: 'seller', company: { id: 4, name: 'StreamNest TV' } } },
    'both-brightbid': { title: 'Both · BrightBid', actor: { persona: 'both', company: { id: 2, name: 'BrightBid' } } },
});

export const DEFAULT_PERSONA = 'exchange';

/** "Today" of every story: the clock is fixed so "December so far" stays stable (redesign AC-23). */
export const STORY_TODAY = '2026-12-02';
