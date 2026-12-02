// @vitest-environment jsdom
import Vue, { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';
import { fixedClock, makeActor, provideActor, todayOf, useActor, useClock } from './actor.js';

function mountWith(actor, clock, read) {
    const Child = defineComponent({ setup() { read(useActor(), useClock()); return () => h('i'); } });
    const Parent = defineComponent({ setup() { provideActor(actor, clock); return () => h(Child); } });
    const vm = new Vue({ render: () => h(Parent) }).$mount();
    vm.$destroy();
}

describe('actor and clock injection (spec AC-15)', () => {
    it('a descendant gets the provided actor and clock', () => {
        let seen;
        mountWith({ persona: 'buyer', company: { id: 1, name: 'Apex Demand' } }, fixedClock('2026-12-02'), (a, c) => { seen = { a, c }; });
        expect(seen.a).toEqual({ persona: 'buyer', company: { id: 1, name: 'Apex Demand' } });
        expect(Object.isFrozen(seen.a)).toBe(true);
        expect(todayOf(seen.c)).toBe('2026-12-02');
    });

    it('useActor without a provider throws instead of guessing a persona', () => {
        const Lonely = defineComponent({ setup() { useActor(); return () => h('i'); } });
        const errors = [];
        Vue.config.errorHandler = (e) => errors.push(e);
        Vue.config.warnHandler = () => {};
        new Vue({ render: () => h(Lonely) }).$mount();
        Vue.config.errorHandler = undefined;
        Vue.config.warnHandler = undefined;
        expect(errors[0].message).toMatch(/No actor provided/);
    });

    it('makeActor checks persona and company', () => {
        expect(makeActor({ persona: 'exchange', company: { id: 9, name: 'x' } })).toEqual({ persona: 'exchange', company: null });
        expect(() => makeActor({ persona: 'admin', company: null })).toThrow(/Unknown persona/);
        expect(() => makeActor({ persona: 'seller', company: null })).toThrow(/needs a company/);
        expect(() => makeActor({ persona: 'both', company: { id: 0, name: 'BrightBid' } })).toThrow(/needs a company/);
    });

    it('fixedClock rejects a malformed date', () => {
        expect(() => fixedClock('2 Dec 2026')).toThrow();
    });
});
