<template>
    <div class="form-group">
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}}
        </div>
        <v-multiselect
            v-if="!useRadioButtonStyle"
            v-model="localValue"
            :options="dspIntegrationTypes"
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
                :options="dspIntegrationTypes"
                buttons
                button-variant="outline-primary"
                value-field="code"
                text-field="name"
            />
        </b-form-group>
    </div>
</template>

<script>
import {useDspIntegrationTypesStore} from "@/js/store/dsp-integration-types";
import { hasPermission } from '@/js/services/auth-service';

export default {
    name: "SelectDspIntegrations",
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
        useDspIntegrationTypesStore().fetchData();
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
        dspIntegrationTypes() {
            return useDspIntegrationTypesStore().data
                .filter(i => !hasPermission('select.integration-dsp.rtb') ? i.code !== 'rtb' : true)
                .filter(i => !hasPermission('select.integration-dsp.prebid') ? i.code !== 'prebid' : true)
                .filter(i => !hasPermission('select.integration-dsp.vast') ? i.code !== 'vast' : true)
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

</style>
