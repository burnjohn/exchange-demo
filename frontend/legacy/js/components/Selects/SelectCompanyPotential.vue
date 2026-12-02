<template>
    <div>
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}}
            <tooltip v-if="tooltipContent" :content="tooltipContent" :position="tooltipPosition"/>
        </div>
        <v-multiselect
            v-model="localValue"
            :options="listOptions"
            :placeholder="placeholder"
            :multiple="multiple"
            :hide-selected="hideSelected"
            :clear-on-select="clearOnSelect"
            :searchable="searchable"
            :disabled="disabled"
            item-label="label"
            item-value="code"
        />
    </div>
</template>

<script>

import {useCompanyPotentialsStore} from "@/js/store/company-potentials";

export default {
    name: "SelectCompanyPotential",
    props: {
        value: {
            type: [Object, Array]
        },
        options: {
            type: Array
        },
        title:  {
            type: String,
        },
        placeholder: {
            default: '(Select)',
            type: String
        },
        multiple: {
            type: Boolean,
            default: true
        },
        disabled: {
            type: Boolean,
            default: false
        },
        hideSelected: {
            default: true,
            type: Boolean,
        },
        clearOnSelect: {
            default: false,
            type: Boolean,
        },
        searchable: {
            default: true,
            type: Boolean,
        },
        tooltipContent: {
            type: String,
        },
        tooltipPosition: {
            type: String,
            default: 'top',
            validator: value => {
                return ['top', 'topleft', 'topright', 'right', 'righttop', 'rightbottom', 'bottom', 'bottomleft', 'bottomright', 'left', 'lefttop', 'leftbottom' ].includes(value);
            }
        },

    },
    data() {
        return {

        }
    },
    created() {
        useCompanyPotentialsStore().fetchData();
    },
    computed: {
        localValue: {
            get() {
                return this.value;
            },
            set(value) {
                this.$emit('input', this.getValue(value));
            }
        },
        listOptions() {
            return useCompanyPotentialsStore().potentials;
        },
    },
    mounted() {

    },
    methods: {
        getValue(val) {
            if(!Array.isArray(val)) {
                return val;
            }

            let values = [];
            val.forEach(item => {
                if (Array.isArray(item.code))
                    values = values.concat(item.code)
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
