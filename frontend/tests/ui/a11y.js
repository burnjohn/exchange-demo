// Spec AC-4: every story passes axe with no serious or critical violations. Runs inside the story iframe
// after render and play; violations of lower impact are not failures (the report lists them).
import { checkA11y, injectAxe } from 'axe-playwright';

export const A11Y_IMPACTS = ['serious', 'critical'];

export async function prepareA11y(page) {
    await injectAxe(page);
}

export async function assertA11y(page) {
    await checkA11y(page, '#storybook-root', {
        includedImpacts: A11Y_IMPACTS,
        detailedReport: true,
        detailedReportOptions: { html: true },
    });
}
