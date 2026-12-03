// Shared helpers of the e2e suite. The suite runs on the frozen demo seed (database/seed), against the real API.
import { expect } from '@playwright/test';

/** "Today" of every test: the seed's statistics end before it and the partial-month rules (A8) stay stable. */
export const TODAY = '2026-12-02T12:00:00Z';

/** Account ids of the actor that the demo switcher stores in localStorage (same key as src/api/actor.js). */
const ACTOR_KEY = 'exchange.actor';

/** A response of the API for an exchange or a cabinet actor. */
export function apiHeaders(actor) {
    const headers = { 'X-Persona': actor.persona, 'Content-Type': 'application/json' };
    if (actor.companyId) headers['X-Company-Id'] = String(actor.companyId);
    return headers;
}

/** Asks the API for the reference list of the accounts and returns `{ name -> id }` per side. */
export async function accountIds(request) {
    const read = async (name) => {
        const res = await request.get(`/api/v1/reference/${name}?all=1`, { headers: apiHeaders({ persona: 'exchange' }) });
        expect(res.ok(), `reference ${name}`).toBeTruthy();
        const body = await res.json();
        const rows = Array.isArray(body) ? body : body.data;
        return Object.fromEntries(rows.map((row) => [row.name, row.id]));
    };
    return { buyers: await read('dsp-companies'), sellers: await read('ssp-companies') };
}

/** Runs a report through the API as an actor (used to pick the seed company that has a property). */
export async function runReport(request, actor, name, body) {
    const res = await request.post(`/api/v1/reports/${name}`, { headers: apiHeaders(actor), data: body });
    return { status: res.status(), body: await res.json().catch(() => null) };
}

/**
 * Opens the app as an actor with the clock frozen at TODAY. The actor is stored before the first script of the
 * page runs, as the persona switcher would store it; the app reads it on load.
 */
export async function openAs(page, actor, path = '/') {
    await page.clock.setFixedTime(new Date(TODAY));
    await page.addInitScript(
        ([key, value]) => {
            if (!window.sessionStorage.getItem('e2e.actor.set')) {
                window.localStorage.setItem(key, value);
                window.sessionStorage.setItem('e2e.actor.set', '1');
            }
        },
        [ACTOR_KEY, JSON.stringify({ persona: actor.persona, companyId: actor.persona === 'exchange' ? null : actor.companyId })],
    );
    await page.goto(path);
}

/** Collects every API response of the page (url, status, text) so a test can scan the bodies. */
export function recordApi(page) {
    const seen = [];
    page.on('response', async (response) => {
        if (!response.url().includes('/api/v1/')) return;
        seen.push({ url: response.url(), method: response.request().method(), status: response.status(), text: await response.text().catch(() => '') });
    });
    return seen;
}
