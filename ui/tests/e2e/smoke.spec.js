// T19 (redesign AC-37; T-22 AC14): the stack is up, the app boots on the seed and sends the exchange to its report.
import { expect, test } from '@playwright/test';
import { openAs } from './helpers.js';

test('smoke: the exchange opens its report on the seed, with no console error', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openAs(page, { persona: 'exchange' }, '/');
    await expect(page).toHaveURL(/\/finance\/financialreport\/by-company/);
    await expect(page.getByRole('combobox', { name: 'View as' })).toBeVisible();
    await expect(page.getByTestId('row').first()).toBeVisible();
    expect(errors).toEqual([]);
});
