import { defineStore } from 'pinia';
import r from "@/js/route";

export const useDspIntegrationTypesStore = defineStore('dsp-integration-types', {
    state: () => ({
        rawData: [],
    }),
    hasInitialized: false,
    persist: import.meta.env.VITE_STORE_PERSIST === 'true',
    actions: {
        fetchData() {
            if (this.hasInitialized) return;

            axios.get(r('dsp.integrationTypes'))
                .then( response => {
                    this.rawData = response.data;
                    this.hasInitialized = true;
                });
        },
    },
    getters: {
        data(state) {
            return state.rawData;
        },
    },
});
