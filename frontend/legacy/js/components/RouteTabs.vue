<template>
    <ul class="nav nav-tabs">
        <li class="filter-tabs-li" v-for="tab in tabs" :key="tab.name" :class="{ active: currentRouteName === tab.name }">
            <router-link
                :to="{ name: tab.name }"
                exact
            >
                {{ tab.label }} <tooltip v-if="tab.tooltip" :content="tab.tooltip" />
            </router-link>
        </li>
    </ul>
</template>

<script>

import { TABS_MAP } from '@/js/route-tabs.config';
import { hasPermission } from '@/js/services/auth-service';
export default {
    name: 'RouteTabs',
    props: {
        page: {
            type: String,
            required: true,
        },
    },
    data() {
        return {
        };
    },

    computed: {
        currentRouteName() {
            return this.$route.name;
        },
        tabs() {
            return (TABS_MAP[this.page] || []).filter(this.isTabAllowed);
        },
    },
    methods: {
        isTabAllowed(tab) {
            return !tab.permission || hasPermission(tab.permission);
        },
    }
};
</script>

<style scoped>

</style>
