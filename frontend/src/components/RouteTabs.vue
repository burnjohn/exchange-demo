<script setup>
import { computed } from 'vue';
import { useAccessStore } from '@/access/store';
import { visibleReports } from '@/reports';

const access = useAccessStore();
const tabs = computed(() => visibleReports(access.capabilities));
</script>

<template>
    <ul class="nav nav-tabs">
        <li v-for="tab in tabs" :key="tab.routeName" class="filter-tabs-li" :class="{ active: $route.name === tab.routeName }">
            <router-link :to="{ name: tab.routeName }" exact>{{ tab.tab }}</router-link>
        </li>
    </ul>
</template>
