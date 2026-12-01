import { defineStore } from 'pinia';
import r from "@/js/route";

export const useCountriesStore = defineStore('countries', {
    state: () => ({
        rawData: [],
    }),
    hasInitialized: false,
    persist: import.meta.env.VITE_STORE_PERSIST === 'true',
    actions: {
        fetchData() {
            if (this.hasInitialized) return;
            this.hasInitialized = true;
            axios.get(r('countries'))
                .then(response => {
                    this.rawData = Object.entries(response.data)
                        .map(item => ({
                            code: item[0],
                            label: item[1],
                            fullName: item[1]+' ('+item[0]+')'
                        }));
                });
        },
    },
    getters: {
        data(state) {
            return state.rawData;
        },
    },
});
