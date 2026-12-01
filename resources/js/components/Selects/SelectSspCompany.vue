<template>
    <div class="form-group">
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}} <b v-if="showRequiredMark" class="text-danger">REQUIRED</b>
        </div>
        <v-multiselect
            v-model="localValue"
            :options="sspCompanies"
            :placeholder="placeholder"
            :multiple="multiple"
            :hide-selected="hideSelected"
            :clear-on-select="clearOnSelect"
            :allow-empty="allowEmpty"
            :disabled="disabled"
            item-label="fullName"
            item-value="id"
            :class="{'error': errors?.length}"
            :loading="sspCompaniesRaw?.length === 0"
            @open="isOpen = true"
            @close="isOpen = false"
        />

        <div v-for="error in errors" class="form-group error">
            <icon name="faExclamationCircle" size="14" color="inherit" />
            <span class="span-red"> {{ error }}</span>
        </div>
    </div>
</template>

<script>

import { useSspCompaniesStore} from "@/js/store/ssp-companies";

export default {
    name: "SelectSspCompany",
    props: {
        value: {
            type: [Object, Array]
        },
        allowEmpty: {
            default: true,
            type: Boolean,
        },
        title:  {
            type: String
        },
        placeholder: {
            default: '(Select SSP)',
            type: String
        },
        multiple: {
            type: Boolean,
            default: true
        },
        hideSelected: {
            default: true,
            type: Boolean,
        },
        clearOnSelect: {
            default: false,
            type: Boolean,
        },
        accountManagerId: {
            default: 0,
            type: Number,
        },
        status: {
            type: Number,
        },
        integrationType: {
            type: String,
            default: null
        },
        disabled: {
            type: Boolean,
            default: false
        },
        errors: {
            type: Array,
            default: null
        },
        showRequiredMark: {
            type: Boolean,
            default: false
        }
    },
    data() {
        return {
            store: useSspCompaniesStore(),
            isOpen: false,
        }
    },
    created() {
       this.store.fetchData();
       this.store.listenForUpdates();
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
        sspCompaniesRaw() {
            return this.store.data
                .map(item => ({
                    name: item.fullName,
                    ...item
                }));
        },
        sspCompanies() {
            if (!this.isOpen) {
                return  [];
            }
            return this.sspCompaniesRaw
                .filter(i => this.accountManagerId ? this.accountManagerId === i.account_manager_id : true)
            ;
        }
    },
    filters: {

    },
    watch: {
        value: {
            handler() {
                this.getValue(this.value);
            },
            deep: true,
        },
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

	        // find names if they were empty
	        values
		        .filter(value => !value.fullName)
		        .forEach(value => {
			        let dsp = this.sspCompanies.find(i => i.id===value.id);
			        value.fullName = dsp ? dsp.fullName : '';
		        });

            return values;
        },

    }
}
</script>

<style lang="scss" scoped>
:deep(.error) {
    &.form-group {
        padding-bottom: 0px;
    }
    i, .app-icon, input {
        color: red;
    }
    .span-red {
        color: red;
    }
    .multiselect__tags {
        border: 1px solid red !important;
    }
}
</style>
