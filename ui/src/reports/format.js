import moment from 'moment';

export function formatNumber(value) {
    const num = Number(value);
    return Number.isNaN(num) ? value : new Intl.NumberFormat('en', {}).format(num);
}

const TWO_DECIMALS = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** A number cell: always two decimals (columns line up), thousands separators; 0 stays "0"; anything else as it came. */
export function formatCell(value) {
    if (!Number.isFinite(value)) return value;
    return value === 0 ? '0' : TWO_DECIMALS.format(value);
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
