import MonthPicker from './MonthPicker.vue'
import MonthPickerInput from './MonthPickerInput.vue'

function plugin (app) {
  app.component('month-picker', MonthPicker)
  app.component('month-picker-input', MonthPickerInput)
}

export default plugin

export {
  MonthPicker,
  MonthPickerInput
}
