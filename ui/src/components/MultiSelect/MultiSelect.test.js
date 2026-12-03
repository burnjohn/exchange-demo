// @vitest-environment jsdom
// Kit MultiSelect (redesign S6): codes in, codes out; a group option adds its members, never itself.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MultiSelect from './MultiSelect.vue';

const options = [
    { code: 'group:EU', label: 'EU', codes: ['DEU', 'FRA'] },
    { code: 'DEU', label: 'Germany (DEU)' },
    { code: 'FRA', label: 'France (FRA)' },
    { code: 'USA', label: 'United States (USA)' },
];

describe('MultiSelect', () => {
    it('summarises the selection on its button', () => {
        expect(mount(MultiSelect, { propsData: { label: 'Country', options, value: [] } }).find('button').text()).toBe('All');
        expect(mount(MultiSelect, { propsData: { label: 'Country', options, value: ['USA'] } }).find('button').text()).toBe('United States (USA)');
        expect(mount(MultiSelect, { propsData: { label: 'Country', options, value: ['USA', 'DEU', 'FRA'] } }).find('button').text()).toBe('3 selected');
    });

    it('opens a checkbox list; ticking a group adds its members', async () => {
        const wrapper = mount(MultiSelect, { propsData: { label: 'Country', options, value: ['USA'] }, attachTo: document.body });
        await wrapper.find('button').trigger('click');
        expect(wrapper.find('button').attributes('aria-expanded')).toBe('true');
        const boxes = wrapper.findAll('input[type="checkbox"]');
        boxes.at(0).element.checked = true;
        await boxes.at(0).trigger('change');
        expect(wrapper.emitted('change')[0][0].sort()).toEqual(['DEU', 'FRA', 'USA']);
        wrapper.destroy();
    });

    it('unticking removes the code; Escape closes the list', async () => {
        const wrapper = mount(MultiSelect, { propsData: { label: 'Country', options, value: ['USA', 'DEU'] }, attachTo: document.body });
        await wrapper.find('button').trigger('click');
        const usa = wrapper.findAll('input[type="checkbox"]').at(3);
        usa.element.checked = false;
        await usa.trigger('change');
        expect(wrapper.emitted('change')[0][0]).toEqual(['DEU']);
        await wrapper.trigger('keydown.esc');
        expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
        wrapper.destroy();
    });
});
