import MultiSelect from './MultiSelect.vue';

export default {
    title: 'Kit/Primitives/MultiSelect',
    component: MultiSelect,
};

export const Countries = {
    name: 'Countries with a group · AC-40',
    render: () => ({
        components: { MultiSelect },
        data: () => ({
            value: ['USA'],
            options: [
                { code: 'group:EU', label: 'EU', codes: ['DEU', 'FRA'] },
                { code: 'DEU', label: 'Germany (DEU)' },
                { code: 'FRA', label: 'France (FRA)' },
                { code: 'USA', label: 'United States (USA)' },
            ],
        }),
        template: '<div style="min-height: 280px"><MultiSelect label="Country" :options="options" :value="value" @change="value = $event" /><p>Selected: {{ value.join(", ") || "none" }}</p></div>',
    }),
};
