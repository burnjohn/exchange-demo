<template>
    <div class="form-group">
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}} <b v-if="showRequired" class="text-danger">REQUIRED</b>
        </div>
        <v-multiselect
            v-model="localValue"
            :options="options"
            :placeholder="placeholder"
            :multiple="multiple"
            :hide-selected="hideSelected"
            :clear-on-select="clearOnSelect"
            :disabled="disabled"
            :class="{'error': errors?.length}"
        />

        <div v-for="error in errors" class="form-group error">
            <icon name="faExclamationCircle" size="14" color="inherit" />
            <span class="span-red"> {{ error }}</span>
        </div>
    </div>
</template>

<script>

export default {
    name: "SelectSide",
    props: {
        value: {
            type: String
        },
        title:  {
            type: String
        },
        placeholder: {
            default: 'All',
            type: String
        },
        multiple: {
            type: Boolean,
            default: false
        },
        hideSelected: {
            default: false,
            type: Boolean,
        },
        clearOnSelect: {
            default: false,
            type: Boolean,
        },
        errors: {
            type: Array,
            default: null
        },
        showRequired: {
            default: false,
            type: Boolean,
        },
        disabled: {
            type: Boolean,
            default: false
        },
    },
    data() {
        return {
            options : ['DSP', 'SSP']
        }
    },
    created() {

    },
    computed: {
        localValue: {
            get() {
                return this.value;
            },
            set(value) {
                this.$emit('input', this.getValue(value));
            }
        }
    },
    watch: {

    },
    methods: {
        getValue(val) {
            if(!Array.isArray(val)) {
                return val;
            }

            let values = [];
            val.forEach(item => {
                if (Array.isArray(item.id))
                    values = values.concat(item.id)
                else
                    values.push(item);
            });

            return values;
        }

    }
}
</script>

<style lang="scss" scoped>

</style>
