import { defineStore } from 'pinia';
import r from "@/js/route";

export const useCompanyPotentialsStore = defineStore('company-potentials', {
    state: () => ({
        rawData: [],
    }),
    hasInitialized: false,
    persist: true,
    actions: {
        fetchData() {
            if (this.hasInitialized) return;

            axios.get(r('finance.allcompanies.listPotential'))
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
        potentials(state) {
            return Object.values(state.rawData).reverse().map(item => ({
                code: item,
                label: item.charAt(0).toUpperCase() + item.slice(1),
            }));
        }
    },
});
