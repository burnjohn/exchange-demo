import { defineStore } from 'pinia';
import { getActor, getMe, getReference, loadActor, setActor } from '@/api';
import { useReferenceStore } from '@/stores/reference';

let firstLoad = null;

/**
 * Who is acting and what the UI may offer. Capabilities from `/api/v1/me` only hide UI; the server enforces access
 * on every request, so a hidden control that is somehow used still gets a 401, 403 or 422.
 */
export const useAccessStore = defineStore('access', {
    state: () => ({
        me: null,
        loaded: false,
        error: null,
        choices: { buyers: [], sellers: [] },
        /** True from a persona switch until the app has moved to the new persona's home screen. */
        switching: false,
    }),
    getters: {
        persona: (state) => state.me?.persona ?? 'exchange',
        capabilities: (state) => state.me?.capabilities ?? [],
        switcherEnabled: (state) => state.me?.personaSwitcherEnabled === true,
        /**
         * The actor the screens' data layer gets: persona + company from `/me`; a company with a buyer and a seller
         * side is the UI persona `both` (never derived from a URL). Null while nobody is signed in.
         */
        actor: (state) => {
            const me = state.me;
            if (!me) return null;
            if (me.persona === 'exchange' || !me.company) return { persona: 'exchange', company: null };
            const sides = me.company.sides ?? [];
            const persona = sides.includes('buyer') && sides.includes('seller') ? 'both' : me.persona;
            return { persona, company: { id: me.company.id, name: me.company.name } };
        },
        /** What config functions get: the persona and a capability check. */
        context() {
            return { persona: this.persona, capabilities: this.capabilities };
        },
    },
    actions: {
        can(capability) {
            return this.capabilities.includes(capability);
        },
        /** Resolves once the first `/me` answer (or error) is in: the router guard waits for it. */
        ensureLoaded() {
            if (this.loaded) return Promise.resolve();
            firstLoad = firstLoad || this.load();
            return firstLoad;
        },
        async load() {
            loadActor();
            try {
                this.me = await getMe();
                this.error = null;
            } catch (error) {
                this.me = null;
                this.error = error?.apiError ?? { status: null, message: 'Cannot reach the API' };
            }
            this.loaded = true;
            if (this.switcherEnabled && this.choices.buyers.length === 0) {
                await this.loadChoices();
            }
        },
        async loadChoices() {
            const names = async (list) => (Array.isArray(list?.data) ? list.data : []).map((company) => ({ id: company.id, name: company.name }));
            try {
                const [buyers, sellers] = await Promise.all([getReference('dsp-companies', true), getReference('ssp-companies', true)]);
                this.choices = { buyers: await names(buyers), sellers: await names(sellers) };
            } catch {
                this.choices = { buyers: [], sellers: [] };
            }
        },
        async switchTo(persona, companyId = null) {
            setActor({ persona, companyId });
            useReferenceStore().reset();
            await this.load();
        },
        currentChoice() {
            return getActor();
        },
    },
});
