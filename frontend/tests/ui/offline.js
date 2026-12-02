// Spec AC-1: stories work with no backend and no network. Every request of the story iframe (scripts,
// styles, fonts, fetch/XHR) must go to the Storybook origin itself. Two sources: Resource Timing covers what
// loaded before the runner attached (the iframe boot, fonts), the request listener covers requests still in
// flight when the story finishes.
const pending = new WeakMap();

function isLocal(url, origin) {
    return url.startsWith(origin) || url.startsWith('data:') || url.startsWith('blob:');
}

export function watchRequests(page) {
    if (!pending.has(page)) {
        const seen = [];
        pending.set(page, seen);
        page.on('request', (request) => seen.push(request.url()));
    }
    pending.get(page).length = 0;
}

export async function assertNoExternalRequests(page, storyId) {
    const { origin, loaded } = await page.evaluate(() => ({
        origin: window.location.origin,
        loaded: performance.getEntriesByType('resource').map((entry) => entry.name),
    }));
    const requested = pending.get(page) ?? [];
    const external = [...new Set([...loaded, ...requested])].filter((url) => !isLocal(url, origin));
    if (external.length > 0) {
        throw new Error(`${storyId} requested resources outside Storybook:\n  ${external.join('\n  ')}`);
    }
}
