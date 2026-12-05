import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

const capturePath = path.resolve(
  process.cwd(),
  '../../packages/test-fixtures/assets/capture-phone-activity.png',
);

async function signUp(page: Page, email: string, name = 'Sprint Six') {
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

test.describe('sprint six template, brand and asset workflow', () => {
  test('instantiates a template, applies a brand kit and saves a private template', async ({
    page,
  }) => {
    await signUp(page, `sprint6-${Date.now()}@example.com`, 'Template User');
    await createApp(page, 'Atlas Six');

    await page.goto('/dashboard/templates');
    await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible();
    await expect(page.locator('article').first()).toBeVisible();

    // Search and filter the gallery.
    await page.getByLabel('Search templates').fill('ledger');
    await expect(page.getByRole('heading', { name: 'Ledger Finance' })).toBeVisible();
    await page.getByRole('button', { name: 'Preview set' }).first().click();
    const preview = page.getByRole('dialog');
    await expect(preview.getByText('Full-set preview')).toBeVisible();
    await expect
      .poll(async () => preview.locator('canvas[data-artboard-thumbnail="true"]').count(), {
        timeout: 20_000,
      })
      .toBe(6);
    await expect
      .poll(
        async () =>
          await preview
            .locator('canvas[data-artboard-thumbnail="true"][data-rendered="true"]')
            .count(),
        { timeout: 30_000 },
      )
      .toBe(6);

    await preview.getByRole('button', { name: /Use this set/ }).click();
    const instantiate = page.getByRole('dialog');
    await instantiate.getByLabel('Project name').fill('Ledger launch');
    await instantiate.getByRole('button', { name: 'Create project' }).click();
    await expect(page).toHaveURL(/\/studio\/prj_/, { timeout: 60_000 });
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    // Apply a token-based brand kit from the studio Brand tab.
    await page.getByRole('button', { name: 'Brand', exact: true }).click();
    await expect(page.getByText('Brand kits')).toBeVisible();
    const midnight = page
      .locator('div')
      .filter({ hasText: 'Midnight' })
      .filter({ has: page.getByRole('button', { name: /Preview & apply/ }) })
      .last();
    await midnight.getByRole('button', { name: /Preview & apply/ }).click();
    await expect(page.getByText(/Preview: updates/)).toBeVisible();
    await page.getByRole('button', { name: 'Apply kit' }).click();
    await expect(page.getByText('Midnight applied')).toBeVisible({ timeout: 20_000 });

    // Save the edited project as a private template and find it in the gallery.
    await page.getByRole('button', { name: /Save as template/ }).click();
    const saveDialog = page.getByRole('dialog');
    await saveDialog.getByLabel('Template name').fill('Ledger launch private');
    await saveDialog.getByLabel('Status').selectOption('published');
    await saveDialog.getByRole('button', { name: 'Save template' }).click();
    await expect(page).toHaveURL(/\/dashboard\/templates/, { timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Ledger launch private' })).toBeVisible();
  });

  test('organises assets into folders with tags and duplicate detection', async ({ page }) => {
    await signUp(page, `sprint6-assets-${Date.now()}@example.com`, 'Asset User');
    await createApp(page, 'Asset Six');

    await page.goto('/dashboard/assets');
    await page.getByRole('button', { name: 'New folder' }).click();
    const folderDialog = page.getByRole('dialog');
    await folderDialog.getByLabel('Folder name').fill('Launch captures');
    await folderDialog.getByRole('button', { name: 'Create folder' }).click();
    await expect(page.getByRole('link', { name: /Launch captures/ })).toBeVisible({
      timeout: 20_000,
    });

    const upload = page.getByLabel('Drop PNG, JPEG or safe SVG here');
    await upload.setInputFiles(capturePath);
    await expect(page.getByText('Capture uploaded')).toBeVisible({ timeout: 30_000 });
    await upload.setInputFiles(capturePath);
    await expect(page.getByText('Already in the library')).toBeVisible({ timeout: 30_000 });

    await page.getByRole('button', { name: 'Edit tags and folder' }).first().click();
    await page.getByLabel('Asset tags').fill('hero, launch');
    await page.getByLabel('Asset folder').selectOption({ label: 'Launch captures' });
    await page.getByRole('button', { name: 'Save metadata' }).click();
    await expect(page.getByText('Asset updated')).toBeVisible({ timeout: 20_000 });

    await page.getByLabel('Search assets').fill('hero');
    await page.getByLabel('Search assets').press('Enter');
    await expect(page.getByText('hero', { exact: true })).toBeVisible({ timeout: 20_000 });
  });

  test('creates and edits a custom brand kit', async ({ page }) => {
    await signUp(page, `sprint6-brand-${Date.now()}@example.com`, 'Brand User');
    await createApp(page, 'Brand Six');

    await page.goto('/dashboard/brand-kits');
    await expect(page.getByRole('heading', { name: 'Brand kits' })).toBeVisible();
    await page.getByRole('button', { name: 'New brand kit' }).click();
    const createDialog = page.getByRole('dialog');
    await createDialog.getByLabel('Name').fill('Acme Six');
    await createDialog.getByLabel('Base palette').selectOption({ label: 'Forest' });
    await createDialog.getByRole('button', { name: 'Create brand kit' }).click();
    await expect(page).toHaveURL(/\/dashboard\/brand-kits\/bkit_/, { timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Acme Six' })).toBeVisible();

    await page.getByLabel('accent colour').fill('#ff0066');
    await page.getByRole('button', { name: 'Save brand kit' }).click();
    await expect(page.getByText('Brand kit saved')).toBeVisible({ timeout: 20_000 });

    await page.goto('/dashboard/brand-kits');
    await expect(page.getByRole('heading', { name: 'Acme Six' })).toBeVisible();
  });
});
