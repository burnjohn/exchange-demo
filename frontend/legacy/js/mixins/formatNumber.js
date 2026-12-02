export default {
    methods: {
        formatNumber(value) {
            const num = Number(value);

            if (isNaN(num)) {
                return value;
            }

            return new Intl.NumberFormat('en', {}).format(num);
        },
    },
};
