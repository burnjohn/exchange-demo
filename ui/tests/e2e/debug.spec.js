import { test } from '@playwright/test';
import { openAs } from './helpers.js';
test('debug', async ({ page }) => {
    page.on('console', (m) => console.log('CONSOLE', m.type(), m.text().slice(0, 200)));
    page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    page.on('requestfailed', (r) => console.log('REQFAIL', r.url()));
    await openAs(page, { persona: 'exchange' }, '/');
    await page.waitForTimeout(8000);
    console.log(page.url());
    console.log((await page.locator('body').innerText()).slice(0, 800));
});
