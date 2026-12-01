import { defineStore } from 'pinia';
import r from "@/js/route";

export const useSspCompaniesStore = defineStore('ssp-companies', {
    state: () => ({
        rawData: [],
    }),
    hasInitialized: false,
    persist: import.meta.env.VITE_STORE_PERSIST === 'true',
    actions: {
        fetchData() {
            if (this.hasInitialized) return;

            let param = {
                columns: 'id,name,account_manager_id',
                with: ['sspSeller:company_name,seller_id']
            }

            axios.get(r('ssp.companies'), {params: param})
                .then(response => {
                    this.rawData = response.data.data;
                    this.hasInitialized = true;
                });

        },
        listenForUpdates() {
            if (this.hasInitialized) return;

            if (!window.Echo) {
                return;
            }

            window.Echo.private("events")
                .listen("SspCompanySaved", (event) => {
                    this.updateItem(event.model);
                });
        },
        updateItem(item) {
            let index = this.rawData.findIndex(i => i.id === item.id);
            if (index !== -1) {
                this.rawData[index] = item;
            } else {
                this.rawData.push(item);
            }
        }
    },
    getters: {
        data(state) {
            return state.rawData;
        },
    },
});
