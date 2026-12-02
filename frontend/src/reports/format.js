import moment from 'moment';

export function formatNumber(value) {
    const num = Number(value);
    return Number.isNaN(num) ? value : new Intl.NumberFormat('en', {}).format(num);
}

/** A number cell: two decimals, thousands separators; anything else is shown as it came. */
export function formatCell(value) {
    return Number.isFinite(value) ? formatNumber(Number(value.toFixed(2))) : value;
}

/**
 * Header text of one period column.
 * @param {string} period  `2026-11` (month), `2026-36` (week), or a day
 */
export function formatPeriod(period, groupBy, dateFrom, dateTo) {
    if (groupBy === 'month') {
        const [year, month] = period.split('-');
        return `${period} / ${new Date(Number(year), Number(month) - 1).toLocaleString('en-US', { month: 'long' })}`;
    }
    if (groupBy === 'week') {
        const [year, week] = period.split('-').map((part) => parseInt(part, 10));
        let start = moment().isoWeekYear(year).isoWeek(week).startOf('isoWeek');
        let end = moment(start).endOf('isoWeek');
        const from = moment(dateFrom, 'YYYY-MM-DD');
        const to = moment(dateTo, 'YYYY-MM-DD');
        start = start.isBefore(from) ? from : start;
        end = end.isAfter(to) ? to : end;
        return `${start.format('DD/MM/YYYY')} - ${end.format('DD/MM/YYYY')}`;
    }
    return period;
}
