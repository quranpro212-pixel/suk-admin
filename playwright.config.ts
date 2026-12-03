import { defineConfig, devices } from '@playwright/test';

/**
 * Admin console browser tests. Expect the local stack: seeded API on :4100 and the console
 * on :5173 (`npm run build && npm run preview`), plus test admins created with:
 *   ADMIN_PASSWORD='AdminDemo2026!x' npm run admin:create -- --email super.admin@example.com --name "Ada Super" --role super_admin
 *   (and mod.admin@example.com / moderator, support.admin@example.com / support)
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_ADMIN_URL ?? 'http://localhost:5173',
    channel: process.env.E2E_BROWSER_CHANNEL || undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }],
});
