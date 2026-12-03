// Shared state machine of a screen store: loading → ready | empty | no-data | error | forbidden.
// On an error after good data, the last good view model stays, marked stale ("Out of date").
import { ref } from 'vue';
import { useActor, useClock, todayOf } from '../access/actor.js';
import { useReportClient } from '../api/reportClient.js';
import { stateFromError } from './mapping.js';

/**
 * @param {(ctx: { client, actor, today: string }) => Promise<object>} load   builds the view model
 * @param {(ctx, status: object) => object} skeleton   view model without data for a non-ready state
 */
export function useScreen(load, skeleton) {
    const ctx = { client: useReportClient(), actor: useActor(), today: todayOf(useClock()) };
    // Filled synchronously by the first reload(), which the composable calls once its filters exist.
    const model = ref(null);
    let lastGood = null;
    let run = 0;

    async function reload() {
        const mine = ++run;
        model.value = skeleton(ctx, { state: 'loading' });
        try {
            const next = await load(ctx);
            if (mine !== run) return;
            model.value = next;
            if (next.status.state === 'ready') lastGood = next;
        } catch (error) {
            if (mine !== run) return;
            const status = stateFromError(error, ctx.actor);
            model.value = status.state === 'error' && lastGood
                ? { ...lastGood, status: { ...lastGood.status, state: 'error', stale: true } }
                : skeleton(ctx, status);
        }
    }

    return { model, reload, ...ctx };
}
