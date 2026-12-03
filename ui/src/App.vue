<script setup>
import { computed, getCurrentInstance } from 'vue';
import { useAccessStore } from '@/access/store';
import PersonaSwitcher from '@/access/PersonaSwitcher.vue';
import DataLayer from '@/app/DataLayer.vue';
import { homePath } from '@/personaRoutes';

const access = useAccessStore();
const home = computed(() => homePath(access.actor));
const vm = getCurrentInstance().proxy;
/** A screen asked to go to a link of the app (header nav, "Open in the report"). */
const go = (to) => vm.$router.push(to).catch(() => {});
/** A screen keeps its parameters in the URL: the same page, a new query. */
const replaceQuery = (query) => vm.$router.replace({ query }).catch(() => {});
</script>

<template>
    <div>
        <div class="workshop-header">
            <span class="workshop-header__title">AdExchange</span>
            <span class="workshop-header__badge">workshop</span>
            <router-link v-if="access.actor" :to="home" class="workshop-header__link">{{ access.actor.persona === 'exchange' ? 'Financial Report' : 'My numbers' }}</router-link>
            <PersonaSwitcher />
        </div>
        <div class="over-wrap">
            <div v-if="access.loaded && access.error" class="container-fluid m-t-20px" role="alert">
                <div class="alert alert-warning">
                    <template v-if="access.error.status === 401">No persona is active. The demo persona switcher is off on this server; sign-in is not available yet.</template>
                    <template v-else>{{ access.error.message }}</template>
                </div>
            </div>
            <DataLayer v-else-if="access.loaded && access.actor" :key="`${access.persona}:${access.me?.company?.id ?? ''}`" :actor="access.actor">
                <router-view :key="$route.path" @navigate="go" @sync-query="replaceQuery" />
            </DataLayer>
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
