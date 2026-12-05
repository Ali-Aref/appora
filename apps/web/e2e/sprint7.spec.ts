import { expect, test, type Page } from '@playwright/test';

async function signUp(page: Page, email: string, name: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

async function createApp(page: Page, name: string) {
  await page.getByRole('button', { name: 'New app' }).first().click();
  await page.getByLabel('App name').fill(name);
  await page.getByRole('button', { name: 'Create app' }).click();
  await expect(page).toHaveURL(/\/dashboard\/apps\/app_/, { timeout: 30_000 });
}

test.describe('sprint seven store validation and export', () => {
  test('validates, previews and downloads an exact-size ZIP with a manifest', async ({ page }) => {
    await signUp(page, `sprint7-${Date.now()}@example.com`, 'Export User');
    await createApp(page, 'Atlas Seven');

    await page.getByRole('button', { name: 'New project' }).first().click();
    const createProject = page.getByRole('dialog');
    await createProject.getByLabel('Project name').fill('Sprint Seven launch');
    await createProject.getByRole('button', { name: 'Create project' }).click();
    await expect(page).toHaveURL(/\/dashboard\/projects\/prj_/, { timeout: 60_000 });
    const projectId = page.url().split('/').pop();
    await page.goto(`/studio/${projectId}`);
    await expect(page).toHaveURL(/\/studio\/prj_/, { timeout: 60_000 });
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    await page.getByRole('button', { name: /Export/ }).click();
    await page.getByRole('menuitem', { name: /Validate, preview/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Export to store' })).toBeVisible();
    await expect(dialog.getByText('Storefront preview')).toBeVisible();
    await expect(dialog.getByText(/Store rules|Verified/).first()).toBeVisible();

    // A one-screen starter cannot satisfy Google Play's two-screenshot minimum.
    await expect(dialog.getByText(/at least 2 are required/).first()).toBeVisible();
    await dialog.getByRole('checkbox', { name: /Phone screenshots/ }).uncheck();
    await expect(dialog.getByText('0 blockers')).toBeVisible({ timeout: 15_000 });

    await dialog.getByRole('button', { name: /Export 1 files/ }).click();

    const downloadLink = dialog.getByRole('link', { name: /Download ZIP/ });
    await expect(downloadLink).toBeVisible({ timeout: 120_000 });

    const manifestText = await dialog.getByText(/Manifest: 1 files/).textContent();
    expect(manifestText).toContain('2026.12');

    const downloadPromise = page.waitForEvent('download');
    await downloadLink.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.zip$/);
  });
});
