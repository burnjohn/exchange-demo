/**
 * Shapes of `backend/api/openapi.yaml` that the frontend uses. The YAML wins when they disagree.
 *
 * @typedef {'=' | '!=' | '<' | '<=' | '>' | '>=' | 'LIKE' | 'IN' | 'NOT IN'} FilterOperator
 * @typedef {{name: string, operator: FilterOperator, value?: string|number|null|Array<string|number>}} ReportFilter
 *
 * @typedef {Object} ReportRequest
 * @property {string} dateFrom  YYYY-MM-DD
 * @property {string} dateTo    YYYY-MM-DD
 * @property {string[]} dimensions
 * @property {string[]} metrics
 * @property {ReportFilter[]} [filters]
 * @property {'day'|'month'|'year'|'history'|null} [dateGroup]
 * @property {string|null} [orderField]
 * @property {'asc'|'desc'|null} [orderDirection]
 * @property {number} [page]
 * @property {number} [perPage]
 * @property {number} [cacheMinutes]
 *
 * @typedef {Object} ReportPage  Laravel paginator envelope; `data` rows are keyed by dimension and metric names
 * @property {Array<Record<string, any>>} data
 * @property {number} total
 * @property {number} current_page
 * @property {number} per_page
 *
 * @typedef {Object} Me
 * @property {'exchange'|'buyer'|'seller'} persona
 * @property {{id: number, name: string}|null} company
 * @property {string[]} capabilities  report names plus `export`, `company-links`
 * @property {boolean} personaSwitcherEnabled
 *
 * @typedef {'csv'|'xlsx'} ExportFormat
 */
export {};
