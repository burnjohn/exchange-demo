<script setup>
import { computed, getCurrentInstance } from 'vue';
import { useAccessStore } from './store';
import { getActor } from '@/api';
import { redirectFor } from '@/personaRoutes';

/** Demo persona switcher: shows who is acting and lets the demo audience change it. Only while the server allows it. */
const access = useAccessStore();

const label = computed(() => {
    const actor = access.actor;
    if (!actor || actor.persona === 'exchange') return 'Exchange';
    const side = { buyer: 'Buyer', seller: 'Seller', both: 'Buyer and seller' }[actor.persona];
    return `${side}: ${actor.company?.name ?? ''}`;
});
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
    <div v-if="access.switcherEnabled" class="demo">
        <div class="demo__inner">
            <span class="demo__tag">Demo</span>
            <label class="demo__field">
                <span>View as</span>
                <select :key="selectKey" class="demo__select" :value="value" @change="change">
                    <option value="exchange">Exchange</option>
                    <optgroup label="Buyer (DSP)">
                        <option v-for="company in access.choices.buyers" :key="`b${company.id}`" :value="`buyer:${company.id}`">{{ company.name }}</option>
                    </optgroup>
                    <optgroup label="Seller (SSP)">
                        <option v-for="company in access.choices.sellers" :key="`s${company.id}`" :value="`seller:${company.id}`">{{ company.name }}</option>
                    </optgroup>
                </select>
            </label>
            <span class="demo__current" :title="'Acting as ' + label">{{ label }}</span>
        </div>
    </div>
</template>

<style scoped>
.demo {
    border-bottom: 1px solid var(--color-line-header);
    background: var(--color-surface-muted);
}

.demo__inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-8);
    max-width: var(--layout-max-exchange);
    min-height: 44px;
    margin: 0 auto;
    padding: var(--space-2) var(--layout-gutter);
    font-size: var(--size-md);
    color: var(--color-secondary);
}

.demo__tag {
    padding: var(--space-1) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--color-ink);
    color: var(--color-surface);
    font-size: var(--size-sm);
    font-weight: var(--weight-semibold);
}

.demo__field {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin: 0;
    font-weight: var(--weight-regular);
}

.demo__select {
    max-width: 260px;
    min-height: 32px;
    padding: 0 var(--space-4);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    font-size: var(--size-base);
    color: var(--color-ink);
}

.demo__current {
    margin-left: auto;
    font-weight: var(--weight-semibold);
    color: var(--color-ink);
}
</style>
