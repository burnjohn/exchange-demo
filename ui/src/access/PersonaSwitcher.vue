<script setup>
import { computed, getCurrentInstance } from 'vue';
import { useAccessStore } from './store';
import { getActor } from '@/api';
import { homePath } from '@/personaRoutes';
import SelectField from '@/components/SelectField/SelectField.vue';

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
const options = computed(() => [
    { value: 'exchange', label: 'Exchange' },
    ...access.choices.buyers.map((c) => ({ value: `buyer:${c.id}`, label: c.name, group: 'Buyer (DSP)' })),
    ...access.choices.sellers.map((c) => ({ value: `seller:${c.id}`, label: c.name, group: 'Seller (SSP)' })),
]);

const router = getCurrentInstance()?.proxy?.$router;

async function change(picked) {
    const [persona, id] = String(picked).split(':');
    // No screen runs requests for the new persona until it is on its own home screen.
    access.switching = true;
    try {
        await access.switchTo(persona, id ? Number(id) : null);
        // A new persona starts on its own home screen (the exchange report or its cabinet), like after a sign-in.
        const target = router && homePath(access.actor);
        if (target && router.currentRoute.path !== target) await router.replace(target).catch(() => {});
    } finally {
        access.switching = false;
    }
}
</script>

<template>
    <div v-if="access.switcherEnabled" class="demo">
        <div class="demo__inner">
            <span class="demo__tag">Demo</span>
            <SelectField
                class="demo__field"
                label="View as"
                inline
                compact
                tip="Demo only: see the app as the exchange, or as one company's cabinet (what a buyer or seller would see)."
                :options="options"
                :value="value"
                @change="change"
            />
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



.demo__current {
    margin-left: auto;
    font-weight: var(--weight-semibold);
    color: var(--color-ink);
}
</style>
