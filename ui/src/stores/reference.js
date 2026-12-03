import { defineStore } from 'pinia';
import { getReference } from '@/api';

const unwrap = (value) => (Array.isArray(value) ? value : (Array.isArray(value?.data) ? value.data : []));

/** Filter lists from `/api/v1/reference/*`, fetched once per persona. */
export const useReferenceStore = defineStore('reference', {
    state: () => ({ data: {}, pending: {} }),
    actions: {
        async load(names) {
            await Promise.all(names.filter((name) => this.data[name] === undefined && !this.pending[name]).map(async (name) => {
                this.pending = { ...this.pending, [name]: true };
                try {
                    this.data = { ...this.data, [name]: unwrap(await getReference(name)) };
                } catch {
                    this.data = { ...this.data, [name]: [] };
                } finally {
                    this.pending = { ...this.pending, [name]: false };
                }
            }));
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
