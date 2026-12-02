import { defineStore } from "pinia";
import r from "@/js/route";

export const useCountryGroupsStore = defineStore("country-groups", {
    state: () => ({
        rawData: []
    }),
    hasInitialized: false,
    persist: import.meta.env.VITE_STORE_PERSIST === "true",
    actions: {
        fetchData() {
            if (this.hasInitialized) return;
            this.hasInitialized = true;
            axios.get(r("countries.groups"))
                .then(response => {
                    this.rawData = response.data
                        .map(item => ({
                            label: item.name,
                            fullName: item.name,
                            code: item.countries.map(c => ({ code: c, label: "" }))
                        }));


                });
        }
    },
    getters: {
        data(state) {
            return state.rawData;
        }
    }
});
