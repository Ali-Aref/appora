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

test.describe('sprint eight localization studio', () => {
  test('translates RTL and LTR locales, imports safely and exports every locale', async ({
    page,
  }) => {
    await signUp(page, `sprint8-${Date.now()}@example.com`, 'Localization User');
    await createApp(page, 'Atlas Eight');

    await page.getByRole('button', { name: 'New project' }).first().click();
    const createProject = page.getByRole('dialog');
    await createProject.getByLabel('Project name').fill('Sprint Eight launch');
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

    await page.getByRole('button', { name: 'Locale', exact: true }).click();
    const panel = page.locator('[data-localization-panel]');
    await expect(panel.getByText('Localization studio')).toBeVisible();

    // German (LTR)
    await panel.getByLabel('Locale preset').selectOption('de-DE');
    await panel.getByRole('button', { name: 'Add', exact: true }).click();
    await panel
      .getByLabel('Translation for starter-headline')
      .fill('Deine App, wunderschön präsentiert.');
    await panel
      .getByLabel('Translation for starter-subtitle')
      .fill('Dies ist ein echtes, bearbeitbares Starterprojekt.');
    await panel
      .locator('[data-string-id="starter-headline"]')
      .getByRole('button', { name: 'Reviewed' })
      .click();
    await expect(
      panel.locator('[data-string-id="starter-headline"]').getByText('reviewed', { exact: true }),
    ).toBeVisible();

    // Persian (RTL, mirrored layout)
    await panel.getByLabel('Locale preset').selectOption('fa-IR');
    await panel.getByRole('button', { name: 'Add', exact: true }).click();
    await panel
      .getByLabel('Translation for starter-headline')
      .fill('برنامه شما، زیبا ارائه شده است.');
    await panel
      .getByLabel('Translation for starter-subtitle')
      .fill('این یک پروژه نمونه واقعی و قابل ویرایش است.');
    await expect(panel.getByLabel('Locale direction')).toHaveValue('rtl');
    await expect(panel.getByRole('checkbox', { name: 'Mirror layout' })).toBeChecked();
    await expect(panel.locator('canvas[data-artboard-thumbnail="true"]').first()).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    // A malformed import with an unknown stable ID is rejected with a report.
    await page.locator('input[type="file"][accept*="csv"]').setInputFiles({
      name: 'bad.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'string_id,locale,source,translation,status\nunknown-id,de-DE,,Hallo,draft\n',
      ),
    });
    await expect(panel.getByText(/Unknown string ID/).first()).toBeVisible();

    // CSV export downloads a file with the stable IDs.
    const csvDownload = page.waitForEvent('download');
    await panel.getByRole('button', { name: 'CSV', exact: true }).click();
    const csv = await csvDownload;
    expect(csv.suggestedFilename()).toMatch(/\.csv$/);

    await page.getByRole('button', { name: 'Save now' }).click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 30_000 });

    await page.getByRole('button', { name: /Export/ }).click();
    await page.getByRole('menuitem', { name: /Validate, preview/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Export to store' })).toBeVisible();
    await expect(dialog.getByText('Locales', { exact: true })).toBeVisible();
    await expect(dialog.getByLabel('Include German')).toBeVisible();
    await expect(dialog.getByLabel('Include Persian')).toBeVisible();
    await expect(dialog.getByText(/3 locales/).first()).toBeVisible();

    // A one-screen starter cannot satisfy Google Play's two-screenshot minimum.
    await dialog.getByRole('checkbox', { name: /Phone screenshots/ }).uncheck();
    await expect(dialog.getByText('0 blockers')).toBeVisible({ timeout: 15_000 });

    await dialog.getByRole('button', { name: /Export 3 files/ }).click();
    const downloadLink = dialog.getByRole('link', { name: /Download ZIP/ });
    await expect(downloadLink).toBeVisible({ timeout: 120_000 });
    await expect(dialog.getByText(/apple-app-store\/de-DE/).first()).toBeVisible();
    await expect(dialog.getByText(/apple-app-store\/fa-IR/).first()).toBeVisible();
    await expect(dialog.getByText(/Manifest: 3 files/).first()).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await downloadLink.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.zip$/);
  });
});
