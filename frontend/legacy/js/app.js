/**
 * Workshop entry point: a trimmed copy of the main application bootstrap.
 * No authentication, no websockets, only the Financial Report pages.
 */
import './ext';
import '@/sass/app.scss';
import '@/sass/custom.scss';

import Vue from "vue";
import "@/js/plugins/notifications";
import "@/js/plugins/constants";
import axiosPlugin from '@/js/plugins/axios';
import { BootstrapVue, IconsPlugin } from "bootstrap-vue";
import VueRouter from "vue-router";
import moment from "moment-timezone";
import VueGoogleCharts from "vue-google-charts";
import loader from "@/js/components/loader.vue";
import icon from "@/js/components/icon.vue";
import Tooltip from "@/js/components/Tooltip.vue";
import vMultiselect from "@/js/components/Multiselect.vue";
import routes from "@/js/router";
import App from "@/js/views/App.vue";
import pinia from '@/js/plugins/pinia';
import { useProgressBarStore } from '@/js/store/progress-bar';
import { initAuthService } from '@/js/services/auth-service';

moment.tz.setDefault("UTC");

Vue.use(axiosPlugin);
Vue.use(BootstrapVue);
Vue.use(IconsPlugin);
Vue.use(VueGoogleCharts);
Vue.use(VueRouter);
Vue.prototype.$eventBus = new Vue();

Vue.component("VMultiselect", vMultiselect);
Vue.component("Loader", loader);
Vue.component("Icon", icon);
Vue.component("Tooltip", Tooltip);

const router = new VueRouter({
    mode: "history",
    routes,
});

router.beforeEach((to, from, next) => {
    if (typeof to.matched[0]?.components.default === 'function') {
        useProgressBarStore(pinia).start();
    }
    next();
});

router.afterEach(() => {
    useProgressBarStore(pinia).stop();
});

new Vue({
    el: "#app",
    data: () => ({
        countRequests: 0,
        user: {
            id: 1,
            loaded: true,
            name: 'Workshop',
            roles: [],
            permissions: [],
            project_settings: [],
        },
    }),
    created() {
        initAuthService(this);
    },
    methods: {
        setTitle(title = '') {
            document.querySelector("title").innerText = `${title} | ${import.meta.env.VITE_APP_NAME}`;
        },
    },
    render: (h) => h(App),
    router,
    pinia,
});
