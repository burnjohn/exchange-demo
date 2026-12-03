// The redesign's look for the whole app: bundled Archivo, the design tokens and the base styles (the same files
// Storybook loads). No Bootstrap, no global widgets: every screen is built from the kit.
import '@/design/fonts/archivo.css';
import '@/design/tokens.css';
import '@/design/base.css';

import Vue from 'vue';
import VueRouter from 'vue-router';
import moment from 'moment-timezone';
import pinia from '@/stores/pinia';
import { routes } from '@/router';
import App from '@/App.vue';
import { useAccessStore } from '@/access/store';
import { redirectFor } from '@/personaRoutes';

moment.tz.setDefault('UTC');

Vue.use(VueRouter);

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
