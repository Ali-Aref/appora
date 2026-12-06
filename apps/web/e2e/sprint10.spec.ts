import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = 'sprint10-admin@example.com';
const PASSWORD = 'correct-horse-1';

async function ensureSignedIn(page: Page, email: string, name: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const signedIn = await page
    .waitForURL(/\/dashboard/, { timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  if (signedIn) return;
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

test.describe('sprint ten public site', () => {
  test('browses templates, devices, store sizes and tools without an account', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Store screenshots that look as good as your app/i }),
    ).toBeVisible();
    await page.getByRole('link', { name: /Browse 42 template sets/i }).click();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(page.getByRole('heading', { name: /Start from a set/i })).toBeVisible();
    await expect(page.getByText('42 sets').first()).toBeVisible();

    const ledger = page.getByRole('link', { name: /Ledger Finance/i }).first();
    await ledger.click();
    await expect(page).toHaveURL(/\/templates\/ledger$/);
    await expect(page.getByRole('heading', { name: 'Ledger Finance' })).toBeVisible();
    const useLink = page.getByRole('link', { name: /Start with this template/i });
    await expect(useLink).toHaveAttribute('href', /\/sign-up\?callbackUrl=/);

    await page.goto('/store-sizes');
    await expect(page.getByRole('heading', { name: /Exact sizes/i })).toBeVisible();
    await expect(page.getByText('Apple App Store').first()).toBeVisible();
    await expect(page.getByText('Google Play').first()).toBeVisible();

    await page.goto('/devices');
    await expect(
      page.getByRole('heading', { name: /Device frames that are drawn/i }),
    ).toBeVisible();
    await page
      .getByRole('link', { name: /Frame details and styles/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/devices\/.+/);
    await expect(page.getByText(/Store presets/i).first()).toBeVisible();

    await page.goto('/tools/validator');
    await expect(
      page.getByRole('heading', { name: /Is this screenshot the right size/i }),
    ).toBeVisible();
    await page.goto('/tools/convert');
    await expect(page.getByRole('heading', { name: /Convert, scale and compress/i })).toBeVisible();
    await page.goto('/tools/mockup');
    await expect(
      page.getByRole('heading', { name: /Put your capture in a real device frame/i }),
    ).toBeVisible();
  });

  test('serves sitemap, robots and canonical metadata', async ({ page }) => {
    const sitemap = await page.request.get('/sitemap.xml');
    expect(sitemap.ok()).toBeTruthy();
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain('/templates/ledger');
    expect(sitemapText).toContain('/store-sizes');

    const robots = await page.request.get('/robots.txt');
    expect(await robots.text()).toContain('Sitemap:');
  });
});

test.describe('sprint ten administration', () => {
  test('non-admins are redirected and cannot call admin APIs', async ({ page }) => {
    await ensureSignedIn(page, `sprint10-member-${Date.now()}@example.com`, 'Regular Member');
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
    const response = await page.request.get(
      '/api/v1/admin/assets/ast_missing/content?reason=Testing%20unauthorized%20access%20path',
    );
    expect([401, 404]).toContain(response.status());
  });

  test('publishes a template, store specification and device metadata', async ({ page }) => {
    await ensureSignedIn(page, ADMIN_EMAIL, 'Sprint Admin');
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Platform administration' })).toBeVisible();

    // Publish a platform template cloned from a built-in set.
    await page.goto('/admin/templates');
    await page.locator('#builtinId').selectOption('tpl_builtin_ledger');
    await page.getByRole('button', { name: 'Create draft' }).click();
    await expect(page.getByText('Template draft created.')).toBeVisible({ timeout: 20_000 });
    const draftCard = page.locator('div.rounded-lg').filter({ hasText: 'Ledger Finance' }).first();
    await draftCard.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText(/Template moved to published/i)).toBeVisible({ timeout: 20_000 });
    const publicLink = page.getByRole('link', { name: /Public page/i }).first();
    const publicHref = await publicLink.getAttribute('href');
    expect(publicHref).toMatch(/^\/templates\//);
    expect((await page.request.get(publicHref!)).ok()).toBeTruthy();

    // A malformed registry update is rejected before it can be saved.
    await page.goto('/admin/store-specs');
    const version = `sprint10-${Date.now()}`;
    const appleForm = page
      .locator('form')
      .filter({ has: page.locator('input[name="storeId"][value="apple-app-store"]') });
    await appleForm.locator('input[name="version"]').fill(version);
    await appleForm.locator('textarea[name="specification"]').fill('{ "targets": [] }');
    await appleForm.getByRole('button', { name: 'Create draft' }).click();
    await expect(page.getByText(/not valid and was not saved|Action failed/i)).toBeVisible({
      timeout: 20_000,
    });
    await page.goto('/admin/store-specs');
    const validForm = page
      .locator('form')
      .filter({ has: page.locator('input[name="storeId"][value="apple-app-store"]') });
    await validForm.locator('input[name="version"]').fill(version);
    await validForm.getByRole('button', { name: 'Create draft' }).click();
    await expect(page.getByText('Store specification draft created.')).toBeVisible({
      timeout: 20_000,
    });
    const specCard = page.locator('div.rounded-lg').filter({ hasText: version }).first();
    await specCard.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText('Store specification published.')).toBeVisible({ timeout: 20_000 });
    await page.goto('/store-sizes');
    await expect(page.getByText(version).first()).toBeVisible();

    // Publish a device metadata version and confirm the audit trail.
    await page.goto('/admin/devices');
    await page.getByRole('button', { name: 'Create metadata version' }).first().click();
    await expect(page.getByText('Device asset version draft created.')).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole('button', { name: 'Publish' }).first().click();
    await expect(page.getByText('Device asset version published.')).toBeVisible({
      timeout: 20_000,
    });

    await page.goto('/admin/audit');
    await expect(page.getByText('platform_template.published').first()).toBeVisible();
    await expect(page.getByText('store_spec.published').first()).toBeVisible();
    await expect(page.getByText('device_asset.published').first()).toBeVisible();
  });
});
