<template>
    <custom-dropdown-menu @opened="opened"
                   @closed="closed"
                   ref="tableFieldsSettingsMenu"
                   :overlay="false"
                   direction="right"
                   class="btn-group table-fields-settings-panel"
    >
        <template #trigger>
            <a href="javascript:void(0)" class="dropdown-toggle" data-toggle="dropdown">
                <icon style="margin-top: 5px;" name="settings" size="24"></icon>
            </a>
        </template>
        <template #body>
            <div class="theme-panel pull-right">
                <div class="row">
                    <div class="col-md-12 col-sm-12 col-xs-12">
                        <div v-show="error" class="alert-danger" style="padding:4px; margin:4px 0;">{{ error }}</div>
                        <div class="row">
                            <div v-for="colN in Math.ceil(tableFields.length/countFieldsInColumn)" class="col-md-4 col-sm-4 col-xs-12" :key="'col' + colN">
                                <div class="form-group">
                                    <template v-for="rowN in countFieldsInColumn">
                                        <label v-if="tableFields[(colN - 1)*countFieldsInColumn + (rowN - 1)]" :key="'row'+rowN">
                                            <input v-model="tableFieldsChecked"
                                                :disabled="tableFields[(colN - 1)*countFieldsInColumn + (rowN - 1)]?.disabled"
                                                :value="tableFields[(colN - 1)*countFieldsInColumn + (rowN - 1)].key"
                                                type="checkbox"
                                                class="tblColumn"
                                                checked="checked"
                                                @change="handleCheckboxChange(tableFields[(colN - 1)*countFieldsInColumn + (rowN - 1)].key)"
                                            />
                                            {{ tableFields[(colN - 1)*countFieldsInColumn + (rowN - 1)].label }}
                                            <tooltip v-if='tableFields[(colN - 1)*countFieldsInColumn + (rowN - 1)].tooltip'
                                                     :content="tableFields[(colN - 1)*countFieldsInColumn + (rowN - 1)].tooltip"
                                            />
                                        </label>
                                    </template>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </template>
    </custom-dropdown-menu>
</template>

<script>
import CustomDropdownMenu from "@/js/components/CustomDropdownMenu.vue";
import { hasPermission } from '@/js/services/auth-service';

export default {
    name: "TableFieldsSettings",
    components: {
        CustomDropdownMenu
    },
    props: {
        countFieldsInColumn:  {
            type: Number,
            default: 2
        },
        tableFields: {
            type: Array,
            required: true
        },
        closeOnScroll: {
            type: Boolean,
            default: () => true
        }
    },
    data() {
        return {
            tableFieldsChecked: [],
            error: null
        }
    },
    mounted() {
        this.updateFields();
        this.tableFieldsChecked = this.tableFields.filter(i => i.visible).map(i => i.key);
        this.checkFieldPermissions();
    },
    watch: {
        tableFieldsChecked() {
            this.tableFields.forEach(field => {
                if (this.tableFieldsChecked.includes(field.key)) {
                    field.class = field.class.replaceAll(' d-none', '');
                    field.visible = true;
                } else {
                    field.class = (field.hasOwnProperty("class") ? field.class : '') + (field.class?.includes('d-none') ? '' : ' d-none');
                    field.visible = false;
                }
            });

            this.error = this.tableFieldsChecked.length === 0 ? 'At least 1 parameter must be selected' : null;
            this.$emit('changed');
        },
        tableFields: {
            handler() {
                this.tableFieldsChecked = this.tableFields.filter(i => i.visible).map(i => i.key);
            },
            deep: true
        },
    },
    computed: {
        fieldsToDelete() {
            let fieldsToDelete = [];
            this.tableFields.forEach(field => {
                if (field?.permission && !hasPermission(field?.permission)) {
                    fieldsToDelete.push(field.key);
                }
            });

            return fieldsToDelete;
        }
    },
    beforeDestroy() {
        window.removeEventListener('scroll', this.close);
    },
    methods: {
        opened() {
            if (this.closeOnScroll) {
                window.addEventListener('scroll',  this.close);
            }
        },
        close() {
            this.$refs.tableFieldsSettingsMenu?.hide();
        },
        closed() {
            window.removeEventListener('scroll', this.close);
            this.$emit('closed', true);
        },
        checkFieldPermissions() {
            this.$emit('update:table-fields', this.tableFields.filter(field => !this.fieldsToDelete.includes(field.key)));
        },
        updateFields() {
            this.tableFields.forEach(field => {
                field.visible = field.hasOwnProperty("visible") ? field.visible : true;
                field.class = (field.hasOwnProperty("class") ? field.class : '') + (!field?.visible ? ' d-none' : '');
            });

            this.$emit('update:table-fields', this.tableFields.filter(field => !this.fieldsToDelete.includes(field.key)));
        },
        handleCheckboxChange(key) {
            let checked = this.tableFieldsChecked.includes(key);
            this.$emit('fieldChecked', key, checked);
        }

    }
}
</script>

<style lang="scss" scoped>

:deep(.table-fields-settings-panel) {
    margin-top: 10px;
    .btn.dropdown-toggle {
        background: none;
    }
}

:deep(.dropdown-toggle) {
    margin: 0;
    display: inline-block;
    cursor: pointer;

    i {
        margin-top: 10px;
        color: #acbac6;
        font-size: 24px;
    }
}

:deep(.dropdown-menu) {
    z-index: 10;
    .form-group {
        margin: 0;
    }

    label {
        width: 100%;
        margin-bottom: 5px;
    }
}
:deep(.v-dropdown-menu__container) {
    min-width: 675px;
    @media screen and (max-width: 745px) {
        min-width: 285px;
    }
    .form-group {
        margin: 0;
    }

    label {
        width: 100%;
        margin-bottom: 5px;
    }
}
</style>
