/**
 * Shapes the pivoted report body (`<period>__<metric>` keys plus Total/Average columns) into what ReportTable shows
 * and what the charts need. Pure: no Vue, no requests. The numbers come from the API; this only arranges them.
 */
import { formatPeriod } from './format';

const SEPARATOR = '__';

export const periodsOf = (rows) => {
    if (!rows.length) {
        return [];
    }
    return [...new Set(Object.keys(rows[0]).filter((key) => key.includes(SEPARATOR)).map((key) => key.split(SEPARATOR)[0]))].sort();
};

/** Rows without the weighted Total row, and the Total row itself. */
export function splitTotal(rows, nameColumn) {
    return {
        items: rows.filter((row) => row[nameColumn] !== 'Total'),
        totals: rows.find((row) => row[nameColumn] === 'Total') ?? {},
    };
}

/**
 * @param {Object} options
 * @param {Array<Record<string, any>>} options.rows
 * @param {string} options.nameColumn      the first dimension, the one that has a Total row
 * @param {string[]} options.dimensions    dimension columns in display order (starts with nameColumn)
 * @param {string[]} options.metrics       visible per-period columns (`sspSpend`, `profit_percent`, ...)
 * @param {Array<{group: 'total'|'average', key: string}>} [options.summary]  columns after the periods
 * @param {Record<string, any>} options.fields  column definitions by key
 * @param {string} options.groupBy
 * @param {string} options.dateFrom
 * @param {string} options.dateTo
 */
export function presentPivot({ rows, nameColumn, dimensions, metrics, summary = [], fields, groupBy, dateFrom, dateTo }) {
    const { items, totals } = splitTotal(rows, nameColumn);
    const periods = periodsOf(items);
    const present = items.length ? new Set(Object.keys(items[0])) : new Set();
    const columns = dimensions.filter((key) => fields[key]).map((key) => ({ ...fields[key], key }));

    periods.forEach((period, index) => {
        metrics.forEach((metric) => {
            // The first period has no previous one to compare with, so it has no percent-change columns.
            if (index === 0 && metric.endsWith('_percent')) {
                return;
            }
            columns.push({ ...fields[metric], key: `${period}${SEPARATOR}${metric}` });
        });
    });

    const summaryColumns = summary.filter((column) => fields[column.key] && present.has(column.key)).map((column) => ({ ...column, group: fields[column.key].group }));
    summaryColumns.forEach((column) => columns.push({ ...fields[column.key], key: column.key }));

    const topHeaders = [{ label: '', colspan: columns.filter((c) => dimensions.includes(c.key)).length, cls: 'empty-top' }];
    periods.forEach((period, index) => {
        const percentColumns = index === 0 ? metrics.filter((metric) => metric.endsWith('_percent')).length : 0;
        topHeaders.push({ label: formatPeriod(period, groupBy, dateFrom, dateTo), colspan: metrics.length - percentColumns, cls: 'date' });
    });
    ['total', 'average'].forEach((group) => {
        const colspan = summaryColumns.filter((column) => column.group === group).length;
        if (colspan > 0) {
            topHeaders.push({ label: group === 'total' ? 'Total' : 'Average', colspan, cls: '' });
        }
    });

    return { fields: columns, topHeaders, items, totals, periods };
}

/** Line chart rows: the 20 biggest names by `orderBy`, one series each, one row per period. */
export function trendRows({ items, periods, nameColumn, metric, orderBy, limit = 20 }) {
    // Copy before sorting: the table shows `items` in its own order.
    const names = [...items]
        .sort((a, b) => b[orderBy] - a[orderBy])
        .map((row) => row[nameColumn])
        .filter((value, index, all) => all.indexOf(value) === index)
        .slice(0, limit);

    const rows = [['date', ...names]];
    periods.forEach((period) => {
        rows.push([period, ...names.map((name) => items
            .filter((row) => row[nameColumn] === name)
            .reduce((sum, row) => sum + (row[`${period}${SEPARATOR}${metric}`] ?? 0), 0))]);
    });
    return rows;
}
