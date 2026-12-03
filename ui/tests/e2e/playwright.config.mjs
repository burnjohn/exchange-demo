import { defineConfig, devices } from '@playwright/test';

// End-to-end suite on the seeded stack (redesign plan T19-T23, what-changed T23a). Runs only in the ui-tests
// container (`docker compose run --rm ui-tests e2e`): it reaches the app over the compose network (the nginx
// service `web`, never localhost) and needs the stack up with the demo seed. Output goes to /tmp: ui/ is mounted
// read-only. Playwright exits non-zero when no test matches, so an empty run cannot pass.
export default defineConfig({
    testDir: '.',
    testMatch: '*.spec.js',
    outputDir: '/tmp/e2e-output',
    fullyParallel: false,
    workers: 1,
    retries: 0,
    forbidOnly: true,
    reporter: [['list']],
    timeout: 60000,
    expect: { timeout: 15000 },
    use: {
        baseURL: process.env.E2E_BASE_URL ?? 'http://web',
        testIdAttribute: 'data-test',
        colorScheme: 'light',
        locale: 'en-US',
        timezoneId: 'UTC',
        viewport: { width: 1440, height: 900 },
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
});
