import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.APPORA_E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    viewport: { width: 1440, height: 1000 },
    launchOptions: process.env.APPORA_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.APPORA_CHROMIUM_EXECUTABLE }
      : {},
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `pnpm exec next dev --turbopack --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      ...process.env,
      AUTH_SECRET: process.env.AUTH_SECRET ?? 'appora-e2e-secret-0123456789abcdef',
      APPORA_DATA_DIR: process.env.APPORA_DATA_DIR ?? '.data/e2e',
      APP_URL: baseURL,
      ADMIN_EMAILS: process.env.ADMIN_EMAILS ?? 'sprint10-admin@example.com',
    },
  },
});
