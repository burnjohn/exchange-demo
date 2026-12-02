<template>
    <div class="form-group">
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}} <b v-if="showRequiredMark" class="text-danger">REQUIRED</b>
        </div>
        <v-multiselect
            v-model="localValue"
            :options="filterByAccountManager(dspCompanies, accountManagerId)"
            :placeholder="placeholder"
            :multiple="multiple"
            :allow-empty="allowEmpty"
            :hide-selected="hideSelected"
            :clear-on-select="clearOnSelect"
            item-label="fullName"
            item-value="id"
            :class="{'error': errors?.length}"
            :loading="dspCompaniesRaw?.length === 0"
            :disabled="disabled"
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

import { useDspCompaniesStore } from "@/js/store/dsp-companies";

export default {
    name: "SelectDspCompany",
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
            default: '(Select DSP)',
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
        showGroupEndpointCompanies: {
            default: true,
            type: Boolean,
        },
        accountManagerId: {
            default: 0,
            type: Number,
        },
        errors: {
            type: Array,
            default: null
        },
        disabled: {
            type: Boolean,
            default: false
        },
        showRequiredMark: {
            type: Boolean,
            default: false
        }
    },
    data() {
        return {
            store: useDspCompaniesStore(),
            isOpen: false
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
        dspCompaniesRaw() {
            return this.store.data
                .map(item => ({
                    name: item.fullName,
                    ...item
                }));
        },
        dspCompanies() {
            if (!this.isOpen) {
                return [];
            }
            return this.dspCompaniesRaw
                //.filter(i => this.active !== null ? this.active === i.active : true)
            ;
        }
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
        filterByAccountManager(value, accountManagerId) {
            if (!accountManagerId) {
                return value;
            }

            return value.filter(dsp => dsp.account_manager_id === accountManagerId);
        },
        getValue(val) {
            if(!Array.isArray(val)) {
                return val;
            }

            let values = [];
            val.forEach(item => {
                if (Array.isArray(item.id))
                    values = values.concat(item.id);
                else
                    values.push(item);
            });

	        // find names if they were empty
	        values
		        .filter(value => !value.fullName)
		        .forEach(value => {
			        let dsp = this.dspCompanies.find(i => i.id===value.id);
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
