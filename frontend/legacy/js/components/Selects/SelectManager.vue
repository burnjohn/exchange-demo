<template>
    <div class="form-group">
        <div v-if="title" class="group-title m-t-5px m-b-5px">
            {{title}}
        </div>
        <v-multiselect
            v-model="localValue"
            :options="filteredUsers"
            :placeholder="placeholder"
            :multiple="multiple"
            :hide-selected="hideSelected"
            :clear-on-select="clearOnSelect"
            :searchable="searchable"
            item-label="name"
            item-value="id"
            :open-direction="openDirection"
            class="inp-select-manager"
        />
    </div>
</template>

<script>
import {useUsersStore} from "@/js/store/users";

export default {
    name: "SelectManager",
    props: {
        value: {
            type: [Object, Array]
        },
        title:  {
            type: String,
        },
        placeholder: {
            default: '(Select Manager)',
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
        hasSsp: {
            default: false,
            type: Boolean,
        },
        hasDsp: {
            default: false,
            type: Boolean,
        },
        withNa: {
            type: Boolean,
            default: false,
        },
        searchable: {
            default: true,
            type: Boolean,
        },
        type: {
            type: String,
            default: 'account',
            validator: value => {
                return ['account', 'sales' ].includes(value);
            }
        },
        openDirection: {
            type: String,
        },

    },
    data() {
        return {
            store: useUsersStore()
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
        filteredUsers() {
            const users = this.store.data
                .filter(user => this.hasSsp && this.hasDsp && this.type === 'account' ? user.account_list_ssp.length && user.account_list_dsp.length : true)
                .filter(user => this.hasSsp && this.hasDsp && this.type === 'sales' ? user.bizdev_list_ssp.length && user.bizdev_list_dsp.length : true)
                .filter(user => this.hasSsp && this.type === 'account' ? user.account_list_ssp.length : true)
                .filter(user => this.hasSsp && this.type === 'sales' ? user.bizdev_list_ssp.length : true)
                .filter(user => this.hasDsp && this.type === 'account' ? user.account_list_dsp.length : true)
                .filter(user => this.hasDsp && this.type === 'sales' ? user.bizdev_list_dsp.length : true)
                .filter(user => !this.hasSsp && !this.hasDsp && this.type === 'account' ? user.roles.some(role => role.name === 'manager-account') : true)
                .filter(user => !this.hasSsp && !this.hasDsp && this.type === 'sales' ? user.roles.some(role => role.name === 'manager-bizdev') : true)
            ;


            if (this.withNa) {
                users.push({id: 0, name: 'n/a'});
            }

            return users;
        }
    },
    filters: {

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
    .inp-select-manager {
        width: 100%;
    }
</style>
