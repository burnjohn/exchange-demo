<script setup>
import { computed } from 'vue';
import VMultiselect from './Multiselect.vue';
import DateSelect from './DatePicker/DateSelect.vue';
import MonthRangeInput from './MonthRangeInput.vue';
import Tooltip from './Tooltip.vue';

const props = defineProps({
    config: { type: Object, required: true },
    params: { type: Object, required: true },
    ctx: { type: Object, required: true },
    reference: { type: Object, required: true },
    busy: { type: Boolean, default: false },
});
const emit = defineEmits(['set', 'generate']);

const controls = computed(() => props.config.controls.filter((control) => !control.show || control.show(props.params, props.ctx)));

const textOf = (value, state) => (typeof value === 'function' ? value(state) : value);

function optionsOf(control) {
    if (control.type === 'manager') {
        return props.reference.managers(textOf(control.kind, props.params), control.side(props.params)).map((user) => ({ code: String(user.id), label: user.name }));
    }
    return control.options(props.reference, props.ctx, props.params);
}

/** What the multiselect shows: the options whose code is in the parameters. */
function selected(control) {
    const options = optionsOf(control);
    let value = props.params[control.key];
    // A URL with one value for a multi-select arrives as a plain string (`?status=passive`).
    if (control.type === 'multi' && !Array.isArray(value)) value = value === undefined || value === null || value === '' ? [] : [value];
    if (Array.isArray(value)) return options.filter((option) => !option.codes && value.includes(option.code));
    return options.find((option) => String(option.code) === String(value)) ?? null;
}

function pick(control, value) {
    if (control.type === 'multi') {
        // Picking a group of countries adds its members and drops the group entry itself.
        const codes = (value ?? []).flatMap((option) => option.codes ?? [option.code]);
        emit('set', control.key, [...new Set(codes)]);
    } else {
        emit('set', control.key, value ? String(value.code) : '');
    }
}

const tooltipOf = (control) => (control.tooltip ? control.tooltip(props.params) : '');
</script>

<template>
    <div :class="config.filtersClass ?? 'top-filter'">
        <template v-for="control in controls">
            <DateSelect
                v-if="control.type === 'daterange'"
                :key="`${control.keyFrom}-range`"
                :date-start="params[control.keyFrom]"
                :date-end="params[control.keyTo]"
                :title="control.label"
                opens="left"
                @update:dateStart="emit('set', control.keyFrom, $event)"
                @update:dateEnd="emit('set', control.keyTo, $event)"
            />
            <div v-else-if="control.type === 'monthrange'" :key="`${control.keyFrom}-month`" class="form-group" :class="control.cls">
                <div class="group-title m-t-5px m-b-5px">{{ control.label }}</div>
                <MonthRangeInput
                    :from="params[control.keyFrom]"
                    :to="params[control.keyTo]"
                    @change="emit('set', control.keyFrom, $event.from); emit('set', control.keyTo, $event.to)"
                />
            </div>
            <div v-else :key="control.key" class="form-group" :class="control.cls">
                <div class="group-title m-t-5px m-b-5px">
                    {{ textOf(control.label, params) }}
                    <Tooltip v-if="tooltipOf(control)" color="#EB5757" mask-color="#EB5757" :content="tooltipOf(control)" />
                </div>
                <!-- Re-created when its options arrive, so a value restored from the URL is matched to them. -->
                <VMultiselect
                    :key="`${control.key}:${optionsOf(control).length}`"
                    :value="selected(control)"
                    :options="optionsOf(control)"
                    :multiple="control.type === 'multi'"
                    :allow-empty="control.type !== 'select' || control.allowEmpty === true"
                    :hide-selected="control.type !== 'select'"
                    :clear-on-select="false"
                    :placeholder="control.placeholder ?? 'All'"
                    item-label="label"
                    item-value="code"
                    class="w-100"
                    @input="pick(control, $event)"
                />
            </div>
        </template>
        <div class="form-group m-t-10px">
            <div class="group-title">&nbsp;</div>
            <button class="btn btn-primary btn-block" :disabled="busy" @click="emit('generate')">Generate</button>
        </div>
    </div>
</template>
