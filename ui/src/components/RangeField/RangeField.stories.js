import RangeField from './RangeField.vue';

export default {
    title: 'Kit/Primitives/RangeField',
    component: RangeField,
};

export const Dates = {
    name: 'Date range · AC-40',
    render: () => ({
        components: { RangeField },
        data: () => ({ from: '2026-09-01', to: '2026-11-30' }),
        template: '<RangeField label="Date" :from="from" :to="to" @change="from = $event.from; to = $event.to" />',
    }),
};

export const Months = {
    name: 'Month range',
    render: () => ({
        components: { RangeField },
        data: () => ({ from: '2026-01', to: '2026-03' }),
        template: '<RangeField label="Integration Date" kind="month" :from="from" :to="to" @change="from = $event.from; to = $event.to" />',
    }),
};
