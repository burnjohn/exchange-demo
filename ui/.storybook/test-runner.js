// @storybook/test-runner 0.16 (Storybook 7.6). Runs in the ui-tests container: `docker compose run --rm ui-tests stories`.
// For every story: it renders and its play function passes (spec AC-1, AC-2; a render or play error fails the
// story), axe finds no serious or critical violation (AC-4), and nothing was requested outside Storybook (AC-1),
// and a second render under prefers-reduced-motion: reduce runs no animation or transition (AC-6).
import { assertA11y, prepareA11y } from '../tests/ui/a11y.js';
import { assertNoExternalRequests, watchRequests } from '../tests/ui/offline.js';
import { assertReducedMotion } from '../tests/ui/reducedMotion.js';

/** @type { import('@storybook/test-runner').TestRunnerConfig } */
const config = {
    async preVisit(page) {
        watchRequests(page);
        await prepareA11y(page);
    },
    async postVisit(page, context) {
        await assertA11y(page);
        await assertNoExternalRequests(page, context.id);
        await assertReducedMotion(page, context.id);
    },
};

export default config;
