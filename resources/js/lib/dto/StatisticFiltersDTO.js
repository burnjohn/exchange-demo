import StatisticFilterDTO from "@/js/lib/dto/StatisticFilterDTO";
import {value} from "lodash/seq";
import {filter} from "lodash/collection";

export default class StatisticFiltersDTO {

    /** @type {string[]} */
    _columns = null;

    /** @type {moment.Moment} */
    _dateFrom = null;

    /** @type {moment.Moment} */
    _dateTo = null;

    /** @type {moment.Moment|null} */
    _dateFromComparison = null;

    /** @type {moment.Moment|null} */
    _dateToComparison = null;

    /** @type {number|null} */
    _timezone = null;

    /** @type {number|null} */
    _addHour = null;

    /** @type {string|null} */
    _dateGroup = null;

    /** @type {boolean} */
    _comparison = false;

    /** @type {string|null} */
    _orderField = null;

    /** @type {string|null} */
    _orderDirection = 'desc';

    /** @type {number} */
    _page = 1;

    /** @type {number} */
    _perPage = 300000;

    /** @type {number} */
    _maxMinutesToWait = 2;

    /** @type {'Csv'|'Xlsx'} */
    _downloadFileFormat = 'Csv';

    /** @type {number|null} */
    _cacheMinutes = 5;

    /** @type {boolean|null} */
    _withoutGlobalFilters = false;

    /** @type {StatisticFilterDTO[]|null} */
    _filters = [];


    toArray() {
        return {
            columns: this._columns,
            dateFrom: this._dateFrom ? this._dateFrom : null,
            dateTo: this._dateTo ? this._dateTo : null,
            dateFromComparison: this._dateFromComparison ? this._dateFromComparison : null,
            dateToComparison: this._dateToComparison ? this._dateToComparison : null,
            timezone: this._timezone,
            addHour: this._addHour,
            dateGroup: this._dateGroup,
            comparison: this._comparison,
            orderField: this._orderField,
            orderDirection: this._orderDirection,
            page: this._page,
            perPage: this._perPage,
            maxMinutesToWait: this._maxMinutesToWait,
            downloadFileFormat: this._downloadFileFormat,
            cacheMinutes: this._cacheMinutes,
            withoutGlobalFilters: this._withoutGlobalFilters,
            filters: this._filters?.map(i => i.toArray()),
        }
    }

    get columns() {
        return this._columns;
    }

    set columns(value) {
        this._columns = value;
    }

    get dateFrom() {
        return this._dateFrom;
    }

    set dateFrom(value) {
        this._dateFrom = value;
    }

    get dateTo() {
        return this._dateTo;
    }

    set dateTo(value) {
        this._dateTo = value;
    }

    get dateFromComparison() {
        return this._dateFromComparison;
    }

    set dateFromComparison(value) {
        this._dateFromComparison = value;
    }

    get dateToComparison() {
        return this._dateToComparison;
    }

    set dateToComparison(value) {
        this._dateToComparison = value;
    }

    get timezone() {
        return this._timezone;
    }

    set timezone(value) {
        this._timezone = value;
    }

    get addHour() {
        return this._addHour;
    }

    set addHour(value) {
        this._addHour = value;
    }

    get dateGroup() {
        return this._dateGroup;
    }

    set dateGroup(value) {
        this._dateGroup = value;
    }

    get comparison() {
        return this._comparison;
    }

    set comparison(value) {
        this._comparison = value;
    }

    get orderField() {
        return this._orderField;
    }

    set orderField(value) {
        this._orderField = value;
    }

    get orderDirection() {
        return this._orderDirection;
    }

    set orderDirection(value) {
        this._orderDirection = value;
    }

    get page() {
        return this._page;
    }

    set page(value) {
        this._page = value;
    }

    get perPage() {
        return this._perPage;
    }

    set perPage(value) {
        this._perPage = value;
    }

    get maxMinutesToWait() {
        return this._maxMinutesToWait;
    }

    set maxMinutesToWait(value) {
        this._maxMinutesToWait = value;
    }

    get downloadFileFormat() {
        return this._downloadFileFormat;
    }

    set downloadFileFormat(value) {
        this._downloadFileFormat = value;
    }

    get cacheMinutes() {
        return this._cacheMinutes;
    }

    set cacheMinutes(value) {
        this._cacheMinutes = value;
    }

    get withoutGlobalFilters() {
        return this._withoutGlobalFilters;
    }

    set withoutGlobalFilters(value) {
        this._withoutGlobalFilters = value;
    }

    get filters() {
        return this._filters;
    }

    set filters(value) {
        this._filters = value;
    }

    addFilter(field, operator, value) {
        const filter = new StatisticFilterDTO();
        filter.field = field;
        filter.operator = operator;
        filter.value = value;
        this._filters.push(filter);
    }
}
