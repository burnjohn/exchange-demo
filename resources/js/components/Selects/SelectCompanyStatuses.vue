<template>
    <div class="form-group">
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}}
        </div>
        <v-multiselect
            v-model="localValue"
            :options="statuses"
            :placeholder="placeholder"
            :multiple="multiple"
            :hide-selected="hideSelected"
            :clear-on-select="clearOnSelect"
            item-label="name"
            item-value="code"
        />
    </div>
</template>

<script>
import {useCompanyStatusesStore} from "@/js/store/company-statuses";

export default {
    name: "SelectSspFormats",
    props: {
        value: {
            type: [Object, Array]
        },
        title:  {
            type: String
        },
        placeholder: {
            default: '(Status)',
            type: String
        },
        multiple: {
            type: Boolean,
            default: true
        },
        hideSelected: {
            default: false,
            type: Boolean,
        },
        clearOnSelect: {
            default: false,
            type: Boolean,
        }
    },
    data() {
        return {
           store: useCompanyStatusesStore()
        }
    },
    created() {
        this.store.fetchData();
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
        statuses() {
            return Object.values(this.getRawStatuses).map(item => ({
                code: item,
                name: item,
            }));
        },
        getRawStatuses() {
            return  this.store.data;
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
