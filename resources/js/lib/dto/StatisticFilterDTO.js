export default class StatisticFilterDTO {
    /** @type { string } */
    _field;
    /** @type { string } */
    _operator;
    /** @type { number|string|null } */
    _value = null;


    toArray() {
        return {
            field: this._field,
            operator: this._operator,
            value: this._value,
        }
    }

    get field() {
        return this._field;
    }

    set field(value) {
        this._field = value;
    }

    get operator() {
        return this._operator;
    }

    set operator(value) {
        this._operator = value;
    }

    get value() {
        return this._value;
    }

    set value(value) {
        this._value = value;
    }
}
