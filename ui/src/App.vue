<script setup>
// App shell: the demo strip (persona switcher), then the screen of the route inside the data layer (actor,
// clock, transport). Every screen draws its own header (AppHeader of the kit).
import { getCurrentInstance } from 'vue';
import { useAccessStore } from '@/access/store';
import PersonaSwitcher from '@/access/PersonaSwitcher.vue';
import DataLayer from '@/app/DataLayer.vue';
import { redirectFor } from '@/personaRoutes';

const access = useAccessStore();
const vm = getCurrentInstance().proxy;
/** A screen asked to go to a link of the app (header nav, "Open in the report"). */
const go = (to) => vm.$router.push(to).catch(() => {});
/** A screen keeps its parameters in the URL: the same page, a new query. */
const replaceQuery = (query) => vm.$router.replace({ query }).catch(() => {});
/** Right after a persona switch the route may still be the old persona's screen: render nothing until it moves. */
const routeFits = () => !redirectFor(vm.$route.path, access.actor);
</script>

<template>
    <div class="app">
        <PersonaSwitcher />
        <div v-if="access.loaded && access.error" class="app__error" role="alert">
            <template v-if="access.error.status === 401">No persona is active. The demo persona switcher is off on this server; sign-in is not available yet.</template>
            <template v-else>{{ access.error.message }}</template>
        </div>
        <DataLayer v-else-if="access.loaded && access.actor" :key="`${access.persona}:${access.me?.company?.id ?? ''}`" :actor="access.actor">
            <router-view v-if="!access.switching && routeFits()" :key="$route.path" @navigate="go" @sync-query="replaceQuery" />
        </DataLayer>
        <p v-else class="app__loading" role="status">Loading…</p>
    </div>
</template>

<style scoped>
.app {
    min-height: 100vh;
    /* Full-width backgrounds of sticky rows never add a horizontal scroll (clip keeps position: sticky working). */
    overflow-x: clip;
    background: var(--color-ground);
}

.app__error {
    max-width: var(--layout-max-exchange);
    margin: var(--space-10) auto;
    padding: var(--space-9);
    border-radius: var(--radius-card);
    box-shadow: inset 4px 0 0 var(--color-loss);
    background: var(--color-surface);
    color: var(--color-ink);
}

.app__loading {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: var(--space-10) var(--layout-gutter);
    color: var(--color-secondary);
}
</style>
