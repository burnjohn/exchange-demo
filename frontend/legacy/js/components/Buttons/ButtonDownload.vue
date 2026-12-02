<template>
    <div :class="{ 'btn-group': true, 'mobile-download': isMobile, 'desktop-download': !isMobile }"
         v-b-tooltip.hover="tooltipText"

    >
        <button @click="exportToFile(defaultFormat)" type="button" class="btn blue btn-outline btn-left">
            <icon v-if="!isLoading" name="faFileExcelO" size="14" color="inherit" aria-hidden="true" />
            <icon v-if="isLoading" name="faSpinner" size="14" color="currentColor" pulse />
            {{ showCancelButton && isLoading ? 'Cancel' : 'Export' }}
        </button>
        <button type="button" class="btn blue btn-outline btn-right dropdown-toggle" data-toggle="dropdown" data-hover="dropdown" data-delay="1000" data-close-others="true">
            <icon v-if="!isLoading && showFormats" name="faAngleDown" size="14" color="inherit" />
            <div v-if="isLoading && showFormats" class="empty-icon"></div>
        </button>
        <ul v-if="showFormats" :class="{ 'dropdown-menu': true, 'dropdown-menu-right': position==='right' }" role="menu">
            <li v-if="formats.includes('Xlsx')">
                <a href="javascript:void(0)" @click="exportToFile('Xlsx')"> Excel</a>
            </li>
            <li v-if="formats.includes('Google')">
                <a href="javascript:void(0)" @click="exportToFile('Google')"> Google Drive </a>
            </li>
            <li v-if="formats.includes('Csv')">
                <a href="javascript:void(0)" @click="exportToFile('Csv')"> CSV </a>
            </li>
            <li v-if="formats.includes('Txt')">
                <a href="javascript:void(0)" @click="exportToFile('Txt')"> Txt </a>
            </li>
        </ul>
    </div>
</template>

<script>
import r from '../../route';
import httpClient from '@/js/services/http-client';
import notificationService from '@/js/services/notification-service';

export default {
    name: "ButtonDownload",
    props: {
        fileName: {
            type: String,
            required: true
        },
        route: {
            type: String,
        },
        params: {
            type: Object,
        },
        formats: {
            type: Array,
            default: () => ['Xlsx', 'Csv', 'Google']
        },
        defaultFormat: {
            type: String,
            default: 'Xlsx'
        },
        showFormats: {
            type: Boolean,
            default: true,
        },
        showCancelButton: {
            type: Boolean,
            default: false,
        },
        dataCsv: {
            type: String,
            default: null
        },
        position: {
            type: String,
            default: 'left',
            validator: value => {
                return ['right', 'left'].includes(value);
            }
        },
        isMobile: {
            type: Boolean,
            default: false,
        },
        maxMinutesToWait: {
            type: Number,
        }
    },
    data() {
        return {
            isLoading: false,
            abortController: new AbortController()
        }
    },
    computed: {
        tooltipText() {
            return this.isLoading && this.maxMinutesToWait ? `Export in progress. This may take up to ${this.maxMinutesToWait} minutes.` : '';
        }
    },
    watch: {

    },
    methods: {
        exportToFile(ext) {
            if (this.dataCsv && !this.route) {
                this.frontExport();
            } else {
                this.backExport(ext);
            }
        },
        abortDownload() {
            this.abortController.abort();
            if (this.abortController.signal.aborted) {
                this.abortController = new AbortController();
            }
        },
        backExport(ext) {
            if (this.showCancelButton && this.isLoading) {
                this.abortDownload();
                return;
            }

            if (this.isLoading) {
                return;
            }
            let fparams = this.clearNullValues(this.params);
            fparams.downloadFileFormat = ext;

            if (this.maxMinutesToWait) {
                fparams.maxMinutesToWait = this.maxMinutesToWait;
            }

            this.isLoading = true;
            httpClient
                .post(r(this.route), fparams, {responseType: 'blob', signal: this.abortController.signal})
                .then(response => {

                    if (this.maxMinutesToWait) {
                        notificationService.info(`Export completed. The file includes data processed within the ${this.maxMinutesToWait}-minute limit.`);
                    }

                    if (ext.toLowerCase() === 'google') {
                        notificationService.info("The file was exported! If you weren't redirected, allow redirection in the browser settings.");
                        window.open(response.headers['google-url'], '_blank');
                    } else {
                        const url = window.URL.createObjectURL(new Blob([response.data]));
                        const link = document.createElement('a');
                        link.href = url;
                        link.setAttribute('download', this.fileName + '.' + ext.toLowerCase());
                        document.body.appendChild(link);
                        link.click();
                    }
                })
                .catch((error) => {
                    if (error.response && error.response.status === 500 && ext.toLowerCase() === 'xlsx') {
                        notificationService.info("The .xlsx export failed due to the data size. Please try .csv format instead.");
                    } else {
                        notificationService.info("An unexpected error occurred.");
                    }
                })
                .finally(() => {
                    this.isLoading = false;
                });
        },
        clearNullValues(obj) {
            return Object.fromEntries(
                Object.entries(obj).filter(([key, value]) => value !== null)
            );
        },
        frontExport() {
            if (!this.dataCsv) {
                return;
            }

            let downloadLink = document.createElement("a");
            let blob = new Blob(["\ufeff", this.dataCsv]);
            let url = URL.createObjectURL(blob);
            downloadLink.href = url;
            downloadLink.download = this.fileName + ".csv";
            downloadLink.click();
        }
    }
}
</script>

<style lang="scss" scoped>

.desktop-download {
    min-width: 109px;
    max-height: 34px;
    display: flex;
}

.btn-left {
    border-right: none !important;
}
.btn-right {
    border-left: none !important;
}
.empty-icon {
    width: 3px;
    height: 20px;
}

.btn {
    &.blue {
        background-color: #457AB2;
        border-color: #457AB2;
        &:hover {
            background-color: #235F9F;
            border-color: #235F9F;
        }
        &.btn-outline {
            border-color: #457AB2;
            background-color: #fff;
            color: #457AB2;
            svg {
                vertical-align: middle;
            }
        }
    }
}

.open {
    .dropdown-menu-right {
        display: block;
        margin-left: auto;
    }
}

.dropdown-menu-right {
    right: 0;
    &:before {
        position: absolute;
        top: -8px;
        right: 9px;
        left: auto;
        display: inline-block !important;
        border-right: 8px solid transparent;
        border-bottom: 8px solid #e0e0e0;
        border-left: 8px solid transparent;
        content: "";
    }
    &:after {
        position: absolute;
        top: -7px;
        right: 10px;
        left: auto;
        display: inline-block !important;
        border-right: 7px solid transparent;
        border-bottom: 7px solid #fff;
        border-left: 7px solid transparent;
        content: "";
    }
}

.dropdown-menu-left {
    left: 0;
    &:before {
        position: absolute;
        top: -8px;
        left: 9px;
        right: auto;
        display: inline-block !important;
        border-right: 8px solid transparent;
        border-bottom: 8px solid #e0e0e0;
        border-left: 8px solid transparent;
        content: "";
    }
    &:after {
        position: absolute;
        top: -7px;
        right: 10px;
        left: auto;
        display: inline-block !important;
        border-right: 7px solid transparent;
        border-bottom: 7px solid #fff;
        border-left: 7px solid transparent;
        content: "";
    }
}
.mobile-download {
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    background: url("../../images/download_24px.svg") no-repeat;
    .btn {
        padding: 4px 0;

        &.blue {
            background-color: transparent;
            border-color: transparent;
            &:hover {
                background-color: transparent;
                border-color: transparent;
            }
            &.btn-outline {
                border-color: transparent;
                background-color: transparent;
                font-size: 0;
                .app-icon {
                    display: none;
                }
                svg {
                    vertical-align: middle;
                    width: 24px;
                    height: 24px;
                    path {
                        fill: #C2CAD8;
                    }
                }
            }
        }
    }
}
</style>
