// @vitest-environment jsdom
// Kit SelectField: a styled listbox instead of the native select; keeps the option value types, groups, keyboard.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import SelectField from './SelectField.vue';

const options = [
    { value: null, label: 'All managers' },
    { value: 3, label: 'Olivia Carter' },
    { value: 7, label: 'Liam Brooks' },
];

const mountIt = (props = {}) => mount(SelectField, { propsData: { label: 'Account manager', options, value: null, ...props }, attachTo: document.body });

describe('SelectField', () => {
    it('is a labelled combobox showing the chosen option', () => {
        const w = mountIt({ value: 7 });
        const button = w.find('[role="combobox"]');
        expect(button.text()).toBe('Liam Brooks');
        expect(button.attributes('aria-expanded')).toBe('false');
        expect(w.find(`#${button.attributes('aria-labelledby')}`).text()).toBe('Account manager');
        w.destroy();
    });

    it('opens on click and emits the option value with its type', async () => {
        const w = mountIt();
        await w.find('[role="combobox"]').trigger('click');
        expect(w.find('[role="listbox"]').isVisible()).toBe(true);
        await w.findAll('[role="option"]').at(1).trigger('click');
        expect(w.emitted('change')[0]).toEqual([3]);
        expect(w.find('[role="combobox"]').attributes('aria-expanded')).toBe('false');
        w.destroy();
    });

    it('works from the keyboard: arrows move, Enter picks, Escape closes', async () => {
        const w = mountIt();
        const button = w.find('[role="combobox"]');
        await button.trigger('keydown', { key: 'ArrowDown' });
        expect(button.attributes('aria-expanded')).toBe('true');
        await button.trigger('keydown', { key: 'ArrowDown' });
        await button.trigger('keydown', { key: 'ArrowDown' });
        await button.trigger('keydown', { key: 'Enter' });
        expect(w.emitted('change')[0]).toEqual([7]);
        await button.trigger('keydown', { key: 'Enter' });
        await button.trigger('keydown', { key: 'Escape' });
        expect(button.attributes('aria-expanded')).toBe('false');
        w.destroy();
    });

    it('lists grouped options under their heading and shows a tip when given', async () => {
        const grouped = [{ value: 'exchange', label: 'Exchange' }, { value: 'buyer:1', label: 'Apex', group: 'Buyer (DSP)' }, { value: 'seller:4', label: 'StreamNest', group: 'Seller (SSP)' }];
        const w = mountIt({ label: 'View as', options: grouped, value: 'exchange', tip: 'Demo only.' });
        await w.find('[role="combobox"]').trigger('click');
        expect(w.findAll('.field__group').wrappers.map((g) => g.text())).toEqual(['Buyer (DSP)', 'Seller (SSP)']);
        expect(w.find('[role="tooltip"]').text()).toBe('Demo only.');
        w.destroy();
    });
});
