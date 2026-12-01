import { defineStore } from 'pinia';
import r from "@/js/route";

export const useSspIntegrationTypesStore = defineStore('ssp-integration-types', {
    state: () => ({
        rawData: [],
    }),
    hasInitialized: false,
    persist: import.meta.env.VITE_STORE_PERSIST === 'true',
    actions: {
        fetchData() {
            if (this.hasInitialized) return;
            this.hasInitialized = true;
            axios.get(r('ssp.integrationTypes'))
                .then(response => {
                    this.rawData = response.data;

                });
        },
    },
    getters: {
        data(state) {
            return state.rawData;
        },
    },
});
