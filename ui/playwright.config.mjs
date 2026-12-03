import { defineConfig, devices } from '@playwright/test';

// Screenshot test for screen stories (Storybook spec AC-5). Runs only in the ui-tests container
// (`docker compose run --rm ui-tests screens [--update]`) against the static Storybook it serves: baselines made
// on another OS or renderer never match.
export default defineConfig({
    testDir: 'tests/ui',
    testMatch: 'screens.spec.js',
    outputDir: 'tests/ui/.output',
    snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
    fullyParallel: true,
    workers: 2,
    retries: 0,
    forbidOnly: true,
    reporter: [['list']],
    timeout: 30000,
    expect: {
        toHaveScreenshot: {
            animations: 'disabled',
            caret: 'hide',
            scale: 'css',
            maxDiffPixels: 0,
        },
    },
    use: {
        baseURL: process.env.STORYBOOK_URL ?? 'http://127.0.0.1:6006',
        reducedMotion: 'reduce',
        colorScheme: 'light',
        locale: 'en-US',
        timezoneId: 'UTC',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], deviceScaleFactor: 1 } }],
});
