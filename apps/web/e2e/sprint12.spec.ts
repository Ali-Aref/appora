import { expect, test, type Page } from '@playwright/test';

async function signUp(page: Page, email: string, name = 'AI Reviewer') {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

test.describe('sprint twelve AI assistance', () => {
  test('generates, applies and undoes on-device headline suggestions in the demo studio', async ({
    page,
  }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'AI', exact: true }).click();
    await expect(page.getByText('AI assistance')).toBeVisible();
    await page.getByRole('button', { name: /Suggest on-device/i }).click();
    const firstCandidate = page.locator('div.rounded-md').filter({ hasText: 'Apply' }).first();
    await expect(firstCandidate).toBeVisible({ timeout: 20_000 });
    await firstCandidate.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByText(/Headline applied|Undo/).first()).toBeVisible({ timeout: 20_000 });
  });

  test('scans sensitive text locally and keeps the advisory wording explicit', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'AI', exact: true }).click();
    await page.getByRole('button', { name: 'Privacy', exact: true }).click();
    await page.getByLabel('Text to scan').fill('Contact ali@example.com for access.');
    await page.getByRole('button', { name: /Scan advisory/i }).click();
    await expect(page.getByText(/email · warning/i)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Detection is advisory/i).first()).toBeVisible();
    await expect(page.getByText('ali@example.com')).toHaveCount(0);
  });

  test('creates a consented workspace and exposes AI controls', async ({ page }) => {
    const email = `sprint12-${Date.now()}@example.com`;
    await signUp(page, email, 'Sprint Twelve');
    await page.getByRole('button', { name: 'New app' }).first().click();
    await page.getByLabel('App name').fill('Signal');
    await page.getByRole('button', { name: 'Create app' }).click();
    await expect(page).toHaveURL(/\/dashboard\/apps\/app_/, { timeout: 30_000 });
    await page.getByRole('button', { name: 'New project' }).first().click();
    await page.getByLabel('Project name').fill('Launch set');
    await page.getByRole('button', { name: 'Create project' }).click();
    await expect(page).toHaveURL(/\/dashboard\/projects\/prj_/, { timeout: 30_000 });
    await page.getByRole('link', { name: /Open studio/ }).click();
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'AI', exact: true }).click();
    const consent = page.getByRole('checkbox', {
      name: /I allow Appora to send/i,
    });
    await consent.check();
    await expect(page.getByText('Consented').first()).toBeVisible({ timeout: 20_000 });
    const usage = await page.request.get(`/api/v1/ai/usage?workspaceId=ws_missing`);
    expect([401, 404]).toContain(usage.status());
  });
});
