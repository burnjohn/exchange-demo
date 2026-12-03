import './ext';
import '@/design/app.scss';
import '@/design/custom.scss';
import '@/design/reports.scss';

import Vue from 'vue';
import VueRouter from 'vue-router';
import { BootstrapVue, IconsPlugin } from 'bootstrap-vue';
import VueGoogleCharts from 'vue-google-charts';
import moment from 'moment-timezone';
import pinia from '@/stores/pinia';
import Tooltip from '@/components/Tooltip.vue';
import Icon from '@/components/icon.vue';
import Loader from '@/components/loader.vue';
import VMultiselect from '@/components/Multiselect.vue';
import { routes } from '@/router';
import App from '@/App.vue';
import { useAccessStore } from '@/access/store';
import { redirectFor } from '@/personaRoutes';

moment.tz.setDefault('UTC');

Vue.use(BootstrapVue);
Vue.use(IconsPlugin);
Vue.use(VueGoogleCharts);
Vue.use(VueRouter);
Vue.component('VMultiselect', VMultiselect);
Vue.component('Loader', Loader);
Vue.component('Icon', Icon);
Vue.component('Tooltip', Tooltip);

const router = new VueRouter({ mode: 'history', routes });
const access = useAccessStore(pinia);

// Wait for /me, then send the persona off a route it does not have ('/', another persona's cabinet).
router.beforeEach(async (to, from, next) => {
    await access.ensureLoaded();
    const target = redirectFor(to.path, access.actor);
    if (target) next({ path: target, replace: true });
    else next();
});

new Vue({
    el: '#app',
    router,
    pinia,
    created() {
        access.ensureLoaded();
    },
    render: (h) => h(App),
});
