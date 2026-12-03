// Keeps a heading at the same place on screen across a reload that changes the height of what is above or below
// it (a report type or metric switch): the reader stays at the table instead of jumping with the page.
import { nextTick, watch } from 'vue';

/**
 * @param {() => HTMLElement | null} getAnchor  the element to keep in place (the table heading)
 * @param {() => boolean} isRefreshing          true while the screen reloads
 * @returns {() => void} call right before the change that triggers the reload
 */
export function useKeepInView(getAnchor, isRefreshing) {
    let pending = null;
    watch(isRefreshing, (now, before) => {
        if (before && !now && pending !== null) {
            const top = pending;
            pending = null;
            nextTick(() => {
                const el = getAnchor();
                if (el && typeof window !== 'undefined') window.scrollBy(0, el.getBoundingClientRect().top - top);
            });
        }
    });
    return () => {
        const el = getAnchor();
        pending = el ? el.getBoundingClientRect().top : null;
    };
}
