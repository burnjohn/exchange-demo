<script setup>
import { computed } from 'vue';
import { useAccessStore } from './store';

/** Demo persona switcher: shows who is acting and lets the demo audience change it. Only while the server allows it. */
const access = useAccessStore();

const label = computed(() => (access.persona === 'exchange' ? 'Exchange' : `${access.persona === 'buyer' ? 'Buyer' : 'Seller'}: ${access.me?.company?.name ?? ''}`));
const value = computed(() => (access.persona === 'exchange' ? 'exchange' : `${access.persona}:${access.me?.company?.id}`));

function change(event) {
    const [persona, id] = event.target.value.split(':');
    access.switchTo(persona, id ? Number(id) : null);
}
</script>

<template>
    <div v-if="access.switcherEnabled" class="persona-switcher">
        <span class="persona-switcher__current" :title="'Acting as ' + label">{{ label }}</span>
        <select class="persona-switcher__select" aria-label="Persona" :value="value" @change="change">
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
