export const OTHER_LABEL = 'Other';
export const DEFAULT_LIMIT = 20;

/**
 * Rows for a share pie chart: header first, then the `limit` largest names by `measureKey`,
 * then one "Other" row with the sum of the rest (only when something is left over).
 * Rows with the same name are summed into one slice. The result does not depend on the input order.
 *
 * @param {Array<Object>} rows        table rows without the Total row
 * @param {string} nameColumn         key of the name in a row
 * @param {string} measureKey         key of the numeric measure in a row
 * @param {string} measureLabel       header label of the value column
 * @param {number} [limit=20]
 * @returns {Array<Array>} [[header...], [name, value]...]
 */
export function buildShareChartRows(rows, nameColumn, measureKey, measureLabel, limit = DEFAULT_LIMIT) {
    const sums = new Map();
    rows.forEach(row => {
        const name = row[nameColumn];
        sums.set(name, (sums.get(name) || 0) + (Number(row[measureKey]) || 0));
    });

    const slices = [...sums.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
    const top = slices.slice(0, limit);
    const rest = slices.slice(limit);

    const data = [['Name', measureLabel], ...top];
    if (rest.length > 0) {
        data.push([OTHER_LABEL, rest.reduce((sum, [, value]) => sum + value, 0)]);
    }
    return data;
}
