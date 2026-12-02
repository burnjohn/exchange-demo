import { defineStore } from 'pinia';
import {UserService} from "@/js/services/UserService";
const service = new UserService();

export const useUsersStore = defineStore('users', {
    state: () => ({
        rawData: [],
    }),
    hasInitialized: false,
    persist: import.meta.env.VITE_STORE_PERSIST === 'true',
    actions: {
        async fetchData() {
            if (this.hasInitialized) return;

            await service.getUsers({})
                .then( response => {
                    this.rawData = response.data;
                    this.hasInitialized = true;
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
        data: (state) => state.rawData,

        bizDevManagers: (state) => state.rawData.filter(user => user.roles.some(role => role.name === 'manager-bizdev')),
        bizDevManagersAssignedToCompany: (state) => state.rawData.filter(user => user.roles.some(role => role.name === 'manager-bizdev') && (user.bizdev_list_dsp.length > 0 || user.bizdev_list_ssp.length > 0)),
        bizDevManagersAssignedToDspCompany: (state) => state.rawData.filter(user => user.roles.some(role => role.name === 'manager-bizdev') && user.bizdev_list_dsp.length),
        bizDevManagersAssignedToSspCompany: (state) => state.rawData.filter(user => user.roles.some(role => role.name === 'manager-bizdev') && user.bizdev_list_ssp.length),

        accountManagers: (state) => state.rawData.filter(user => user.roles.some(role => role.name === 'manager-account')),
        accountManagersAssignedToCompany: (state) => state.rawData.filter(user => user.roles.some(role => role.name === 'manager-account') && (user.account_list_dsp.length > 0 || user.account_list_ssp.length > 0)),
        accountManagersAssignedToDspCompany: (state) => state.rawData.filter(user => user.roles.some(role => role.name === 'manager-account') && user.account_list_dsp.length),
        accountManagersAssignedToSspCompany: (state) => state.rawData.filter(user => user.roles.some(role => role.name === 'manager-account') && user.account_list_ssp.length),
        getMaxOrderByRoles: (state) => (roles) => state.rawData.filter(user => user.roles.some(role => roles.includes(role.name))).reduce((max, i) => i.order > max.order ? i : max, { order: 0 }).order
    },
});
