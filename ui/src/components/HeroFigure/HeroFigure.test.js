// @vitest-environment jsdom
// Redesign AC-4 (change in words with the previous value), AC-22 (New instead of a change), AC-25 (both sides).
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import HeroFigure from './HeroFigure.vue';

// Text of each paragraph, joined with a space (block elements carry no whitespace between them).
const text = (props) =>
    mount(HeroFigure, { propsData: props })
        .findAll('p')
        .wrappers.map((p) => p.text().replace(/\s+/g, ' ').trim())
        .join(' ');

describe('HeroFigure', () => {
    it('exchange: compact value, change with the previous period and value', () => {
        expect(
            text({
                label: 'Exchange net profit, Sep–Nov 2026',
                value: 268400,
                delta: { kind: 'up', percent: 6.8, previous: 251300, previousLabel: 'Jun–Aug 2026' },
            }),
        ).toBe('Exchange net profit, Sep–Nov 2026 $268.4K ▲ up 6.8% vs Jun–Aug 2026 ($251.3K)');
    });

    it('cabinet: full value and caption', () => {
        expect(
            text({
                label: 'You bought, Sep–Nov 2026',
                value: 231400,
                format: 'full',
                size: 'cabinet',
                delta: { kind: 'up', percent: 6.1, previous: 218100, previousLabel: 'Jun–Aug 2026' },
                caption: 'Traffic you bought through the exchange, Sep 1 – Nov 30, 2026.',
            }),
        ).toBe('You bought, Sep–Nov 2026 $231,400 ▲ up 6.1% vs Jun–Aug 2026 ($218,100) Traffic you bought through the exchange, Sep 1 – Nov 30, 2026.');
    });

    it('new seller: "New" and the first month instead of a change', () => {
        const t = text({
            label: 'You sold, Sep–Nov 2026',
            value: 48000,
            format: 'full',
            side: 'seller',
            delta: { kind: 'new', percent: null, previous: 0, firstMonthLabel: 'Oct 2026' },
        });
        expect(t).toBe('You sold, Sep–Nov 2026 $48,000 New You started selling in Oct 2026, so there is nothing to compare with yet.');
        expect(t).not.toContain('vs');
    });

    it('both sides: signed value, sentence and the previous value as a line', () => {
        expect(
            text({
                label: 'Sold − bought, Sep–Nov 2026',
                value: -167200,
                format: 'full',
                signed: true,
                size: 'both',
                sentence: 'You bought $167.2K more than you sold.',
                previous: -152900,
                previousLabel: 'Jun–Aug 2026',
            }),
        ).toBe('Sold − bought, Sep–Nov 2026 −$167,200 You bought $167.2K more than you sold. Jun–Aug 2026: −$152,900');
    });
});
