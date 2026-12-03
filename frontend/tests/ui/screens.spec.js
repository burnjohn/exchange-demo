// Storybook spec AC-5: every screen story (tag `screen`) renders at 1440, 1280 and 390 px with no page-level
// horizontal scroll, and matches its approved baseline in tests/ui/__screenshots__/<story id>-<width>.png.
// Interaction screen stories (tag `layout`) get the same scroll check once their play function has finished
// (panel open, endpoints expanded…), with no screenshot: their pixels depend on the play's clicks.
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

const stories = Object.values(JSON.parse(readFileSync(INDEX, 'utf8')).entries).filter((entry) => entry.type === 'story');
const screens = stories.filter((entry) => entry.tags?.includes('screen'));
const layouts = stories.filter((entry) => entry.tags?.includes('layout') && !entry.tags.includes('screen'));

test('static Storybook has screen stories', () => {
    expect(screens.length, 'no story is tagged `screen` in storybook-static/index.json').toBeGreaterThan(0);
});

test('every story of a screen (src/reports) is tagged `screen` or `layout`', () => {
    const untagged = stories
        .filter((entry) => entry.importPath?.startsWith('./src/reports/'))
        .filter((entry) => !entry.tags?.includes('screen') && !entry.tags?.includes('layout'))
        .map((entry) => entry.id);
    expect(untagged, 'screen stories without the page-scroll check').toEqual([]);
});

/** Fails the test when the page scrolls horizontally. */
async function expectNoPageScroll(page, story, viewport) {
    const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
    }));
    expect(
        overflow.scrollWidth,
        `${story.id} scrolls horizontally at ${viewport.width}px (scrollWidth ${overflow.scrollWidth})`,
    ).toBeLessThanOrEqual(overflow.innerWidth);
}

/**
 * Records Storybook's end of render (after the play function) on window.__storyDone, and every render or play
 * failure on window.__storyErrors: Storybook still sends `storyRendered` after a play function threw.
 */
function watchStoryEnd() {
    window.__storyErrors = [];
    const hook = () => {
        const channel = window.__STORYBOOK_ADDONS_CHANNEL__;
        if (!channel) return setTimeout(hook, 10);
        channel.on('storyRendered', () => { window.__storyDone = true; });
        for (const event of ['storyErrored', 'storyThrewException', 'playFunctionThrewException']) {
            channel.on(event, (error) => {
                window.__storyErrors.push(`${event}: ${(error && (error.message || error.title || error.description)) || ''}`);
                window.__storyDone = true;
            });
        }
        return undefined;
    };
    hook();
}

for (const story of screens) {
    for (const viewport of VIEWPORTS) {
        test(`${story.title} / ${story.name} @ ${viewport.width}`, async ({ page }) => {
            await page.setViewportSize(viewport);
            await page.goto(`/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`);
            await page.locator('#storybook-root > *').first().waitFor();
            await page.evaluate(() => document.fonts.ready);
            await page.waitForLoadState('networkidle');

            await expectNoPageScroll(page, story, viewport);
            await expect(page).toHaveScreenshot(`${story.id}-${viewport.width}.png`, { fullPage: true });
        });
    }
}

for (const story of layouts) {
    for (const viewport of VIEWPORTS) {
        test(`layout: ${story.title} / ${story.name} @ ${viewport.width}`, async ({ page }) => {
            await page.setViewportSize(viewport);
            await page.addInitScript(watchStoryEnd);
            await page.goto(`/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`);
            await page.waitForFunction(() => window.__storyDone, null, { timeout: 15000 });
            expect(await page.evaluate(() => window.__storyErrors), `${story.id} at ${viewport.width}px`).toEqual([]);
            await page.evaluate(() => document.fonts.ready);
            await expectNoPageScroll(page, story, viewport);
        });
    }
}
