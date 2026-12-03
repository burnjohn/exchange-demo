<script setup>
import { computed, getCurrentInstance } from 'vue';
import { useAccessStore } from './store';
import { getActor } from '@/api';
import { redirectFor } from '@/personaRoutes';

/** Demo persona switcher: shows who is acting and lets the demo audience change it. Only while the server allows it. */
const access = useAccessStore();

const label = computed(() => (access.persona === 'exchange' ? 'Exchange' : `${access.persona === 'buyer' ? 'Buyer' : 'Seller'}: ${access.me?.company?.name ?? ''}`));
// The stored choice is what the requests send; `me` is read only so the value re-evaluates after a switch or reload.
const value = computed(() => {
    void access.me;
    const actor = getActor();
    return actor.persona === 'exchange' ? 'exchange' : `${actor.persona}:${actor.companyId}`;
});
// Re-render the select once the company lists arrive, so its value is applied to existing options.
const selectKey = computed(() => `${access.choices.buyers.length}:${access.choices.sellers.length}:${value.value}`);

const router = getCurrentInstance()?.proxy?.$router;

async function change(event) {
    const [persona, id] = event.target.value.split(':');
    await access.switchTo(persona, id ? Number(id) : null);
    // Leave a screen the new persona does not have (a cabinet of another persona, an old report a cabinet may not open).
    const target = router && redirectFor(router.currentRoute.path, access.actor);
    if (target) router.replace(target).catch(() => {});
}
</script>

<template>
    <div v-if="access.switcherEnabled" class="persona-switcher">
        <span class="persona-switcher__current" :title="'Acting as ' + label">{{ label }}</span>
        <select :key="selectKey" class="persona-switcher__select" aria-label="Persona" :value="value" @change="change">
            <option value="exchange">Exchange</option>
            <optgroup label="Buyer (DSP)">
                <option v-for="company in access.choices.buyers" :key="`b${company.id}`" :value="`buyer:${company.id}`">{{ company.name }}</option>
            </optgroup>
            <optgroup label="Seller (SSP)">
                <option v-for="company in access.choices.sellers" :key="`s${company.id}`" :value="`seller:${company.id}`">{{ company.name }}</option>
            </optgroup>
        </select>
    </div>
</template>

<style scoped>
.persona-switcher { margin-left: auto; display: flex; align-items: center; gap: 10px; color: #c2cad8; }
.persona-switcher__current { font-weight: 600; color: #fff; }
.persona-switcher__select { color: #1c2d3f; height: 28px; max-width: 220px; }
</style>
