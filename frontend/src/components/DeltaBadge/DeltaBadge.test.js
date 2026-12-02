// @vitest-environment jsdom
// Redesign AC-10 (Loss, New, Lost) and AC-34 (direction by arrow and word, not colour alone).
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import DeltaBadge from './DeltaBadge.vue';

const text = (props) => mount(DeltaBadge, { propsData: props }).text().replace(/\s+/g, ' ').trim();

describe('DeltaBadge', () => {
    it('up and down carry an arrow and the word', () => {
        expect(text({ delta: { kind: 'up', percent: 6.8, previous: 1 } })).toBe('▲ up 6.8%');
        const down = mount(DeltaBadge, { propsData: { delta: { kind: 'down', percent: -1.2, previous: 1 } } });
        expect(down.text().replace(/\s+/g, ' ')).toBe('▼ down 1.2%');
        expect(down.find('[aria-hidden="true"]').text()).toBe('▼');
        expect(down.find('.sr-only').text()).toBe('down');
        expect(down.classes()).toContain('delta--down');
    });

    it('margin change in points', () => {
        expect(text({ delta: { kind: 'down', percent: null, points: -0.3, previous: 28.8 } })).toBe('▼ down 0.3 pp');
    });

    it('a loss-making row shows "▼ Loss" with screen-reader text instead of the change', () => {
        const w = mount(DeltaBadge, { propsData: { delta: { kind: 'up', percent: 3, previous: 1 }, loss: true } });
        expect(w.find('[aria-hidden="true"]').text()).toBe('▼ Loss');
        expect(w.find('.sr-only').text()).toBe('Loss-making in this period');
        expect(w.text()).not.toContain('3.0%');
    });

    it('New when the previous period was zero, Lost when the current one is', () => {
        expect(text({ delta: { kind: 'new', percent: null, previous: 0 } })).toBe('New');
        expect(text({ delta: { kind: 'lost', percent: null, previous: 5 } })).toBe('Lost');
    });

    it('no comparison is a dash', () => {
        expect(text({ delta: { kind: 'none', percent: null, previous: null } })).toBe('—');
        expect(text({ delta: null })).toBe('—');
    });
});
