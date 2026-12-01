<template>
    <div v-click-outside="hide" class="month-picker-input-container">
        <input
            v-model="selectedDate"
            class="month-picker-input"
            type="text"
            :placeholder="placeholder"
            readonly
            @click="showMonthPicker()"
        />
        <month-picker
            ref="monthPicker"
            v-show="monthPickerVisible"
            :default-year="defaultYear"
            :default-month="defaultMonth"
            :lang="lang"
            :months="months"
            :no-default="noDefault"
            :show-year="showYear"
            :highlight-exact-date="highlightExactDate"
            :clearable="clearable"
            :variant="variant"
            :editable-year="editableYear"
            :max-date="maxDate"
            :min-date="minDate"
            :year-only="yearOnly"
            :range="range"
            @input="populateInput"
            @change="updateDate"
        />
        <div class="clear" v-if="selectedDate" @click="clear">
            <i class="single-deselect-icon"></i>
        </div>
    </div>
</template>

<script>
import MonthPicker from './MonthPicker.vue'
import monthPicker from './month-picker'

function mountedClickOutside(el, binding) {
    el.clickOutsideEvent = (event) => {
        if (!(el === event.target || el.contains(event.target))) {
            binding.value(event)
        }
    }
    document.addEventListener('click', el.clickOutsideEvent)
}

function unmountedClickOutside(el) {
    document.removeEventListener('click', el.clickOutsideEvent)
}

export default {
    name: 'MonthPickerInput',
    directives: {
        clickOutside: {
            bind: mountedClickOutside,
            beforeMount: mountedClickOutside,
            unbind: unmountedClickOutside,
            unmounted: unmountedClickOutside,
        },
    },
    components: {
        MonthPicker,
    },
    mixins: [monthPicker],
    props: {
        placeholder: {
            type: String,
            default: null,
        },
    },
    emits: ['change', 'input'],
    data() {
        return {
            monthPickerVisible: false,
            selectedDate: null,
        }
    },
    watch: {
        defaultYear: {
            immediate: true,
            handler(value) {
                if (!value || !this.inputPreFilled) return
                this.selectedDate = this.dateFormat
                    .replace('%n', this.monthsByLang[this.defaultMonth - 1])
                    .replace('%Y', value)
            },
        },
        defaultMonth: {
            immediate: true,
            handler(value) {
                if (!value || !this.inputPreFilled) return
                this.selectedDate = this.dateFormat
                    .replace('%n', this.monthsByLang[value - 1])
                    .replace('%Y', this.defaultYear)
            },
        },
    },
    methods: {
        populateInput(date) {
            if (this.range) {
                if (date.rangeFromYear === date.rangeToYear) {
                    this.selectedDate = `${date.rangeFromMonth} - ${date.rangeToMonth}, ${date.rangeToYear}`
                } else {
                    this.selectedDate = `${date.rangeFromMonth}, ${date.rangeFromYear} - ${date.rangeToMonth}, ${date.rangeToYear}`
                }
            } else {
                this.selectedDate = this.dateFormat
                    .replace('%n', date.month)
                    .replace('%Y', date.year)
            }

            this.monthPickerVisible = false
            this.$emit('input', date)
        },
        showMonthPicker() {
            this.monthPickerVisible = !this.monthPickerVisible
        },
        hide() {
            this.monthPickerVisible = false
        },
        updateDate(date) {
            if (this.range) {
                if (date.rangeFromYear === date.rangeToYear) {
                    this.selectedDate = `${date.rangeFromMonth} - ${date.rangeToMonth}, ${date.rangeToYear}`
                } else {
                    if(date.rangeToMonth || date.rangeToYear) {
                        this.selectedDate = `${date.rangeFromMonth}, ${date.rangeFromYear} - ${date.rangeToMonth}, ${date.rangeToYear}`
                    } else {
                        this.selectedDate = `${date.rangeFromMonth}, ${date.rangeFromYear}`
                    }

                }
            } else {
                this.selectedDate = this.dateFormat
                    .replace('%n', date.month)
                    .replace('%Y', date.year)
            }
            this.$emit('change', date)
        },
        clear() {
            this.selectedDate = null;
            this.$refs.monthPicker.clearData();
            this.$emit('input', null)
        },
    },
}
</script>
<style scoped>
.month-picker-input-container {
    position: relative;
    width: 180px;
    min-width: 140px;
}
.clear {
    position: absolute;
    height: 33px;
    top: 1px;
    right: 21px;
    background: #fff;
    width: 8px;
    text-align: center;
    line-height: 32px;
}
.clear .single-deselect-icon {
    position: static;
    margin: 0;
}
.month-picker-input {
    padding: 1em 1.5em;
    padding-left: 9px;
    font-size: 0.85em;
    border-radius: 5px;
    outline: none;
    border: 1px solid rgba(0, 0, 0, 0.15);
    transition: all 350ms cubic-bezier(0.165, 0.84, 0.44, 1);
}

.month-picker-input:focus {
    border-color: rgba(0, 0, 0, 0.25);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}

.month-picker__container {
    position: absolute;
    top: 3.5em;
}
</style>
