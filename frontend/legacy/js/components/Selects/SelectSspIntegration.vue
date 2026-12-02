<template>
    <div class="form-group">
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}}
        </div>
        <v-multiselect
            v-if="!useRadioButtonStyle"
            v-model="localValue"
            :options="integrationTypes"
            :placeholder="placeholder"
            :multiple="multiple"
            :hide-selected="hideSelected"
            :clear-on-select="clearOnSelect"
            item-label="name"
            item-value="code"
        />

        <b-form-group v-if="useRadioButtonStyle" label="">
            <b-form-radio-group
                v-model="localValue"
                :options="integrationTypes"
                buttons
                button-variant="outline-primary"
                value-field="code"
                text-field="name"
            />
        </b-form-group>
    </div>
</template>

<script>
import {useSspIntegrationTypesStore} from "@/js/store/ssp-integration-types";
import { hasPermission } from '@/js/services/auth-service';

export default {
    name: "SelectSspIntegration",
    props: {
        value: {
            type: [Object, Array, String]
        },
        title:  {
            type: String
        },
        placeholder: {
            default: '(Integration)',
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
        },
        useRadioButtonStyle: {
            default: false,
            type: Boolean,
        }
    },
    data() {
        return {

        }
    },
    created() {
        useSspIntegrationTypesStore().fetchData();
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
        integrationTypes() {
            return useSspIntegrationTypesStore().data
                .filter(i => !hasPermission('select.integration-ssp.rtb') ? i.code !== 'rtb' : true)
                .filter(i => !hasPermission('select.integration-ssp.prebid') ? i.code !== 'prebid' : true)
                .filter(i => !hasPermission('select.integration-ssp.prebid-server') ? i.code !== 'prebidServer' : true)
                .filter(i => !hasPermission('select.integration-ssp.prebid-js') ? i.code !== 'prebidJs' : true)
                .filter(i => !hasPermission('select.integration-ssp.prebid-mobile') ? i.code !== 'prebidMobile' : true)
                .filter(i => !hasPermission('select.integration-ssp.get-publica') ? i.code !== 'getPublica' : true)
                .filter(i => !hasPermission('select.integration-ssp.nimbus') ? i.code !== 'nimbus' : true)
                .filter(i => !hasPermission('select.integration-ssp.pow') ? i.code !== 'pow' : true)
            ;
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
    :deep(.btn) {
        font-size: 13px;
        line-height: 18px;
        border-radius: 0px;
        padding-top: 6px;
        padding-bottom: 6px;
        &.btn-outline-primary {
            color: #0070D2;
            border-color: #0070D2;
            background-color: #fff;
        }
        &.btn-primary {
            color: #fff;
            border-color: #0070D2;
            background-color: #0070D2;
        }
        &.btn-danger {
            color: #EB5757;
            border-color: #EB5757;
            background-color: #fff;
        }
    }
</style>
