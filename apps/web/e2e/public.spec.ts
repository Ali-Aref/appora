import { expect, test } from '@playwright/test';

test.describe('public shell and design system', () => {
  test('landing page presents the product and the current sprint honestly', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Store screenshots that look as good as your app.',
    );
    await expect(page.getByText('Sprint 07 · store validation and reliable exports')).toBeVisible();
    await expect(
      page.getByText(
        'Versioned store rules, blocking validation, storefront previews and deterministic batch ZIP exports are live.',
        { exact: false },
      ),
    ).toBeVisible();
    await expect(page.locator('canvas[data-fixture="phone"][data-rendered="true"]')).toBeVisible({
      timeout: 60_000,
    });
  });

  test('theme switch applies the dark class and persists', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Change color theme' }).click();
    await page.getByRole('menuitem', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('design system dialog manages focus and escape', async ({ page }) => {
    await page.goto('/design-system');
    await page.getByRole('button', { name: 'Open dialog' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('App name')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open dialog' })).toBeFocused();
  });

  test('toast announces an action result', async ({ page }) => {
    await page.goto('/design-system');
    await page.getByRole('button', { name: 'Show toast' }).click();
    await expect(page.getByText('Render completed')).toBeVisible();
  });

  test('primary navigation reaches the fixture studio and protected sign-in', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Studio demo' }).first().click();
    await expect(page).toHaveURL(/\/studio/);
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toBeVisible();
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByRole('heading', { name: 'Sign in to Appora' })).toBeVisible();
  });
});
