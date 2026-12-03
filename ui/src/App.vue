<script setup>
import { computed } from 'vue';
import { useAccessStore } from '@/access/store';
import PersonaSwitcher from '@/access/PersonaSwitcher.vue';
import { visibleReports } from '@/reports';

const access = useAccessStore();
const first = computed(() => visibleReports(access.capabilities)[0]);
</script>

<template>
    <div>
        <div class="workshop-header">
            <span class="workshop-header__title">AdExchange</span>
            <span class="workshop-header__badge">workshop</span>
            <router-link v-if="first" :to="{ name: first.routeName }" class="workshop-header__link">Financial Report</router-link>
            <PersonaSwitcher />
        </div>
        <div class="over-wrap">
            <div v-if="access.loaded && access.error" class="container-fluid m-t-20px" role="alert">
                <div class="alert alert-warning">
                    <template v-if="access.error.status === 401">No persona is active. The demo persona switcher is off on this server; sign-in is not available yet.</template>
                    <template v-else>{{ access.error.message }}</template>
                </div>
            </div>
            <router-view v-else-if="access.loaded" :key="`${$route.path}:${access.persona}:${access.me?.company?.id ?? ''}`" />
        </div>
    </div>
</template>

<style scoped>
.workshop-header { display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 20px; background: #2b3643; color: #fff; }
.workshop-header__title { font-size: 18px; font-weight: 600; }
.workshop-header__badge { padding: 2px 8px; border-radius: 10px !important; background: #e7505a; font-size: 11px; text-transform: uppercase; }
.workshop-header__link { margin-left: 24px; color: #c2cad8; }
.workshop-header__link.router-link-active, .workshop-header__link:hover { color: #fff; text-decoration: none; }
</style>
