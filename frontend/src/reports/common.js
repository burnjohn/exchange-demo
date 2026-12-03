import moment from 'moment';

export const DAY = 'YYYY-MM-DD';
export const today = () => moment().format(DAY);

export const groupByOptions = (withQuarter = false) => [
    { code: 'day', label: 'Day', column: 'date' },
    { code: 'week', label: 'Week', column: 'dateWeek' },
    { code: 'month', label: 'Month', column: 'dateMonth' },
    ...(withQuarter ? [{ code: 'quarter', label: 'Quarter', column: 'dateQuarter' }] : []),
];

/** `profit > 0` stays a filter that the report config adds (a known open product question), for the exchange only. */
export const profitFilter = (ctx) => (ctx.persona === 'exchange' ? [{ name: 'profit', operator: '>', value: 0 }] : []);

export const idFilter = (name, id) => (id === '' || id === null || id === undefined ? [] : [{ name, operator: '=', value: Number(id) }]);

export const inFilter = (name, values) => (values?.length ? [{ name, operator: 'IN', value: [...values] }] : []);

/** First day of the month of `from` to the last day of the month of `to`, for a `YYYY-MM` pair. */
export const monthSpan = (from, to) => ({
    dateFrom: moment(from, 'YYYY-MM').startOf('month').format(DAY),
    dateTo: moment(to, 'YYYY-MM').endOf('month').format(DAY),
});

export const monthRangeFilters = (name, from, to) => (from && to
    ? [
        { name, operator: '>=', value: moment(from, 'YYYY-MM').startOf('month').format(DAY) },
        { name, operator: '<=', value: moment(to, 'YYYY-MM').endOf('month').format(DAY) },
    ]
    : []);

export const capitalize = (text) => String(text).charAt(0).toUpperCase() + String(text).slice(1).replace(/_/g, ' ');
