import { test, expect } from '@playwright/test';

test('landing page loads and displays merged content', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', msg => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/');

    // Check Hero
    await expect(page.getByRole('heading', { name: 'One‑click access to crypto' })).toBeVisible();

    // Check Crypto Section
    await expect(page.getByText('Crypto Perpetuals')).toBeVisible();

    // Check Commodities
    await expect(page.getByText('Commodities & Macro')).toBeVisible();

    // Check Stocks
    await expect(page.getByText('Household‑name equities')).toBeVisible();

    // Check Real Estate
    await expect(page.getByTestId('real-estate-section')).toBeVisible();

    // Check 3D Canvas existence (it has class 'asset-core-layer')
    await expect(page.locator('.asset-core-layer')).toBeVisible();
    await expect(page.locator('canvas')).toBeVisible();

    // Take a screenshot for validaton
    await page.screenshot({ path: 'test-results/landing-page.png', fullPage: true });

    // Check console for errors
    expect(consoleErrors).toEqual([]);
});
