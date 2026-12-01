import { defineStore } from 'pinia';
import r from "@/js/route";

export const useCompanyStatusesStore = defineStore('company-statuses', {
    state: () => ({
        rawData: [],
    }),
    hasInitialized: false,
    persist: import.meta.env.VITE_STORE_PERSIST === 'true',
    actions: {
        fetchData() {
            if (this.hasInitialized) return;

            axios.get(r('finance.allcompanies.listStatuses'))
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
