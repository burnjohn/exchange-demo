<template>
    <div class="form-group">
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}}
            <span class="link-wrapper" v-if="showButtonCopy">
                <a v-if="showButtonPaste" @click="paste()" href="javascript:void(0);" class="paste">
                    Paste
                </a>
                <a v-if="localValue && localValue.length > 0" @click="copy()" href="javascript:void(0);" class="copy">
                    Copy
                </a>
            </span>
        </div>
        <v-multiselect v-model="localValue"
                       :options="options"
                       :placeholder="placeholder"
                       :multiple="multiple"
                       :hide-selected="hideSelected"
                       :clear-on-select="clearOnSelect"
                       item-label="fullName"
                       item-value="code"
                       :group-label="showGroups ? 'title' : ''"
                       :group-values="showGroups ? 'options' : ''"
                       :disabled="disabled"
                       @close="$emit('close')"
        />
    </div>
</template>

<script>
import {useCountriesStore} from "@/js/store/countries";
import {useCountryGroupsStore} from "@/js/store/country-groups";
import notificationService from '@/js/services/notification-service';

export default {
    name: "SelectCountry",
    props: {
        value: {
            type: [String, Array, Object]
        },
        title:  {
            type: String
        },
        placeholder: {
            default: '(Country)',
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
        showGroups: {
            default: false,
            type: Boolean,
        },
        disabled: {
            default: false,
            type: Boolean,
        },
        showButtonCopy: {
            type: Boolean,
            default: false
        }
    },
    data() {
        return {
            countriesStore:  useCountriesStore(),
            countryGroupsStore:  useCountryGroupsStore(),
            showButtonPaste: false,
            keyStorage: 'storage-select-country',
        }
    },
    created() {
        this.countriesStore.fetchData();
        this.countryGroupsStore.fetchData();

        if (this.showButtonCopy) {
            this.showButtonPaste = !!localStorage.getItem(this.keyStorage)

            window.addEventListener('storage', () => {
                this.showButtonPaste = !!localStorage.getItem(this.keyStorage)
            })
        }
    },
    computed: {
        localValue: {
            get() {
                return this.getValue(this.value);
            },
            set(value) {
                this.$emit('input', this.getValue(value));
            }
        },
        countries() {
            return this.countriesStore.data;
        },
        countryGroups() {
            return this.countryGroupsStore.data;
        },
        options() {
            if(!this.showGroups) {
                return this.countries;
            }

            let options = [];

            if(this.showGroups) {
                options.push(
                    {
                        title: 'Country Groups',
                        options: this.countryGroups
                    }
                );
            }

            options.push(
                {
                    title: 'All Countries',
                    options: this.countries
                }
            );

            return options;
        },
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
                if (Array.isArray(item.code))
                    values = values.concat(item.code)
                else
                    values.push(item);
            });

            //Remove duplicates
            values = [
                ...new Map(
                    values
                        .filter(Boolean)
                        .map(item => [item.code, item])
                ).values()
            ];

            // найдем имена если они были пустые
            values
                .filter(value => !value.label)
                .forEach(value => {
                    value.label = this.countries.find(country => country.code===value.code)?.label;
                    value.fullName = value.label+' ('+value.code+')';
                });

            return values;
        },
        copy() {
            localStorage.setItem(this.keyStorage, JSON.stringify(this.localValue));
            this.showButtonPaste = true

            this.copyToClipboard(this.localValue.map((item) => item.fullName || item.label).join('\n'));
            notificationService.info('Copied to clipboard!');
        },
        paste() {
            let state = localStorage.getItem(this.keyStorage)

            if (state && state.length) {
                this.localValue = JSON.parse(state);
            }
        },
        copyToClipboard(text){
            let textArea = document.createElement("textarea");
            textArea.style.top = "0";
            textArea.style.left = "0";
            textArea.style.position = "fixed";
            textArea.value = text;
            document.body.appendChild(textArea);

            textArea.focus();
            textArea.select();

            document.execCommand('copy');
            document.body.removeChild(textArea);
        }
    }
}
</script>

<style lang="scss" scoped>
.copy {
    font-size: 12px;
    line-height: 16px;
    color: #0070D2;
    margin-left: auto;
}

.paste {
    font-size: 12px;
    line-height: 16px;
    color: #0070D2;
    margin-left: auto;
}
.group-title {
    .link-wrapper {
        display: flex;
        margin-left: auto;
        & > a {
            margin-left: 5px;
        }
    }
}
</style>
