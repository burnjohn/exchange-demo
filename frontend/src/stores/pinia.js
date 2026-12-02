import Vue from 'vue';
import { createPinia, PiniaVuePlugin } from 'pinia';

Vue.use(PiniaVuePlugin); // Vue 2

// No persistence: reference lists depend on the persona, and a stale list must never outlive a persona switch.
export default createPinia();
