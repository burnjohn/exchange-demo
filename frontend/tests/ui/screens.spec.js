// Storybook spec AC-5: every screen story (tag `screen`) renders at 1440, 1280 and 390 px with no page-level
// horizontal scroll, and matches its approved baseline in tests/ui/__screenshots__/<story id>-<width>.png.
// The story list comes from the static build's index.json, so a new screen story is picked up without editing
// this file; a story without a baseline fails until `ui-tests screens --update` writes one (review it in the PR).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

// Playwright runs from frontend/ (the config's directory); no import.meta: Playwright transpiles this file to CJS.
const INDEX = resolve(process.cwd(), 'storybook-static/index.json');
const VIEWPORTS = [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
];

const screens = Object.values(JSON.parse(readFileSync(INDEX, 'utf8')).entries).filter(
    (entry) => entry.type === 'story' && entry.tags?.includes('screen'),
);

test('static Storybook has screen stories', () => {
    expect(screens.length, 'no story is tagged `screen` in storybook-static/index.json').toBeGreaterThan(0);
});

for (const story of screens) {
    for (const viewport of VIEWPORTS) {
        test(`${story.title} / ${story.name} @ ${viewport.width}`, async ({ page }) => {
            await page.setViewportSize(viewport);
            await page.goto(`/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`);
            await page.locator('#storybook-root > *').first().waitFor();
            await page.evaluate(() => document.fonts.ready);
            await page.waitForLoadState('networkidle');

            const overflow = await page.evaluate(() => ({
                scrollWidth: document.documentElement.scrollWidth,
                innerWidth: window.innerWidth,
            }));
            expect(
                overflow.scrollWidth,
                `${story.id} scrolls horizontally at ${viewport.width}px (scrollWidth ${overflow.scrollWidth})`,
            ).toBeLessThanOrEqual(overflow.innerWidth);

            await expect(page).toHaveScreenshot(`${story.id}-${viewport.width}.png`, { fullPage: true });
        });
    }
}
