<template>
    <div>
        <div class="row top-title" v-if="!!title || showDownloadButton">
            <div class="col-md-8 col-sm-12">{{ title ?? '' }}</div>
            <div v-if="!!showDownloadButton" class="col-md-4 col-sm-12 text-right">
                <svg width="27" height="24" viewBox="0 0 27 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="download" @click="downloadChart()">
                    <path fill-rule="evenodd" clip-rule="evenodd"
                          d="M16.6584 9.5H21.0998L13.3273 16.5L5.55469 9.5H9.99616V3.5H16.6584V9.5ZM5.55469 20.5V18.5H21.0998V20.5H5.55469Z"
                          fill="#C2CAD8"/>
                </svg>
            </div>
        </div>
        <GChart
            v-if="['LineChart', 'PieChart'].includes(typeChart)"
            :ref="refChart"
            :type="typeChart"
            :data="chartData"
            :options="finalOption"
            :events="chartEvents"
        />

        <GChart
            v-if="['ColumnChart', 'Line'].includes(typeChart)"
            :ref="refChart"
            :type="typeChart"
            :data="chartData"
            :options="finalOption"
            :settings="settingsChart"
            :createChart="createSettings"
        />
        <canvas id="canvas" style="display:none;"></canvas>
    </div>
</template>

<script>

export default {
    name: "ChartPanel",
    components: {

    },
    props: {
        title: {
            type: String,
            default: null
        },
        showDownloadButton: {
            type: Boolean,
            default: false
        },
        chartData: {
            type: Array
        },
        chartOption: {
            type: Object,
            default: () => ({})
        },
        chartEvents: {
            type: Object,
            default: () => ({})
        },
        refChart: {
            type: String,
            default: 'lineChart'
        },
        typeChart: {
            type: String,
            default: 'LineChart',
            validator: value => {
                return ['LineChart', 'PieChart', 'ColumnChart', 'Line'].includes(value);
            }
        },
        settingsChart: {
            type: Object,
            default: null
        },
        createSettings: {
            type: Function,
            default: () => ({})
        },

    },
    data() {
        return {
        }
    },
    computed: {
        finalOption() {
            const defaultOption = {
                height: 800,
                series: {
                    19: { color: 'silver' },
                },
                hAxis: {
                    slantedText: true,
                    slantedTextAngle: 45
                }
            };

            return {
                ...defaultOption,
                ...this.chartOption
            };
        },
    },
    watch: {

    },
    mounted() {

    },
    methods: {
        downloadChart() {
            if (!this.$refs[this.refChart]) {
                return;
            }

            const chartUri = this.$refs[this.refChart].chartObject.getImageURI();

            //convert png to jpg
            const img = new Image();
            img.onload = function() {
                const canvas = document.getElementById('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
                const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.92);
                const link = document.createElement('a');
                link.href = jpgDataUrl;
                link.download = 'chart.jpg';
                link.click();
            };
            img.src = chartUri;
        },

    }
}
</script>

<style lang="scss" scoped>
.top-title {
    font-size: 18px;
    line-height: 20px;
    color: #1C2D3F;
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    padding-bottom: 15px;
    .download {
        cursor: pointer;
    }
}
</style>
