import { defineStore } from 'pinia';
import { inject } from 'vue';
import { getReference } from '@/api';
import { useActor } from '../access/actor.js';
import { TRANSPORT_KEY } from '../api/reportClient.js';

const unwrap = (value) => (Array.isArray(value) ? value : (Array.isArray(value?.data) ? value.data : []));

/**
 * Where a screen reads reference lists from: `getReference` (`GET /reference/{name}`) in the app; a mock transport that
 * answers `reference(name)` (Storybook, tests) is asked instead, so a story shows names without a network.
 * Call inside `setup()`.
 */
export function useReferenceSource() {
    const transport = inject(TRANSPORT_KEY, null);
    if (!transport || typeof transport.reference !== 'function') return getReference;
    const actor = useActor();
    return (name) => transport.reference(name, actor);
}

/** Filter lists from `/api/v1/reference/*`, fetched once per persona. */
export const useReferenceStore = defineStore('reference', {
    state: () => ({ data: {}, pending: {} }),
    actions: {
        /** @param {string[]} names  @param {(name: string) => Promise<any>} [source]  reads one list; `getReference` by default */
        async load(names, source = getReference) {
            await Promise.all(names.filter((name) => this.data[name] === undefined && !this.pending[name]).map(async (name) => {
                this.pending = { ...this.pending, [name]: true };
                try {
                    // Await first: `{ ...this.data, … }` is read before the await ends, so lists loading at once would drop each other.
                    const list = unwrap(await source(name));
                    this.data = { ...this.data, [name]: list };
                } catch {
                    this.data = { ...this.data, [name]: [] };
                } finally {
                    this.pending = { ...this.pending, [name]: false };
                }
            }));
        },
        /** An empty list is a failed or missing one: do not remember it, so the next screen asks again. */
        forgetEmpty(names) {
            const kept = Object.fromEntries(Object.entries(this.data).filter(([name, list]) => !names.includes(name) || list.length > 0));
            this.data = kept;
        },
        /** Forget everything: the persona changed, so the lists a company or manager may see changed too. */
        reset() {
            this.data = {};
            this.pending = {};
        },
        list(name) {
            return this.data[name] ?? [];
        },
        /**
         * Managers for a manager filter. `side` narrows to managers that have companies on that side; `both` keeps
         * only those who have companies on both sides.
         */
        managers(kind, side) {
            const prefix = kind === 'sales' ? 'bizdev_list' : 'account_list';
            const has = (user, which) => (user[`${prefix}_${which}`] ?? []).length > 0;
            return this.list('managers').filter((user) => {
                if (side === 'both') return has(user, 'ssp') && has(user, 'dsp');
                if (side === 'ssp' || side === 'dsp') return has(user, side);
                return true;
            });
        },
    },
});
