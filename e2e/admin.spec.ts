import { expect, test, type Browser, type Page } from '@playwright/test';

const PASSWORD = 'AdminDemo2026!x';
const SUPER = 'super.admin@example.com';
const MOD = 'mod.admin@example.com';
const SUPPORT = 'support.admin@example.com';
const API = process.env.E2E_API_URL ?? 'http://127.0.0.1:4100/api/v1';

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible();
}

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/401|Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
}

test.describe('authentication', () => {
  test('anonymous visitors are sent to sign in; wrong passwords are rejected', async ({ page }) => {
    await page.goto('/users');
    await page.waitForURL('**/login');
    await page.getByLabel('Email').fill(SUPER);
    await page.getByLabel('Password').fill('wrong-password-1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('Invalid email or password');
  });

  test('super admin signs in, sees the overview, and the session survives a reload', async ({ page }) => {
    const errors = trackErrors(page);
    await signIn(page, SUPER);
    await expect(page.getByText('Subscription revenue, last 30 days')).toBeVisible();
    await expect(page.getByText('Registered users')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: /Welcome back, Ada/ })).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('**/login');
    await page.goto('/');
    await page.waitForURL('**/login');
    expect(errors).toEqual([]);
  });
});

test.describe('moderation workflows (super admin)', () => {
  // One signed-in session for the whole group: admin sign-in is rate limited (5/min per IP),
  // and replaying a saved refresh cookie would (correctly) trip token-reuse detection.
  test.describe.configure({ mode: 'serial' });
  let page: Page;
  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    page = await browser.newPage();
    await signIn(page, SUPER);
  });
  test.afterAll(async () => page?.close());

  test('revoke and re-approve a seller verification badge', async () => {
    await page.getByRole('link', { name: 'Users & sellers' }).click();
    await page.getByLabel('Search users').fill('Ade Stores');
    await page.getByRole('link', { name: 'Ade Stores' }).click();
    await expect(page.getByRole('heading', { name: 'Ade Stores' })).toBeVisible();

    await page.getByRole('button', { name: 'Revoke badge' }).click();
    await page.getByLabel(/Reason shown to the seller/).fill('E2E check: badge temporarily revoked.');
    await page.getByRole('dialog').getByRole('button', { name: 'Revoke badge' }).click();
    await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible();

    await page.getByRole('button', { name: 'Approve' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByRole('button', { name: 'Revoke badge' })).toBeVisible();
    // Super admins see the account's admin history.
    await expect(page.getByText('seller.verification_reject').first()).toBeVisible();
  });

  test('suspend and reinstate a buyer, with an audit trail', async () => {
    await page.goto('/users?q=Tunde');
    await page.getByRole('link', { name: 'Tunde Bakare' }).click();
    await page.getByRole('button', { name: 'Suspend account' }).click();
    await page.getByLabel(/Reason shown to the user/).fill('E2E check: temporary suspension.');
    await page.getByRole('dialog').getByRole('button', { name: 'Suspend' }).click();
    await expect(page.getByText('Suspension reason: E2E check: temporary suspension.')).toBeVisible();

    await page.getByRole('button', { name: 'Reinstate account' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Reinstate' }).click();
    await expect(page.getByRole('button', { name: 'Suspend account' })).toBeVisible();

    await page.getByRole('link', { name: 'Audit log' }).click();
    await expect(page.getByRole('cell', { name: 'user.unsuspend' }).first()).toBeVisible();
  });

  test('suspend and reinstate a listing', async () => {
    await page.goto('/products?q=Sony');
    const row = page.getByRole('row').filter({ hasText: 'Sony Alpha' });
    await row.getByRole('button', { name: 'Suspend' }).click();
    await page.getByLabel(/Reason shown to the seller/).fill('E2E check: listing review.');
    await page.getByRole('dialog').getByRole('button', { name: 'Suspend listing' }).click();
    await expect(row.getByText('Suspended', { exact: true })).toBeVisible();
    await row.getByRole('button', { name: 'Reinstate' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Reinstate' }).click();
    await expect(row.getByText('Active', { exact: true })).toBeVisible();
  });

  test('resolve a freshly filed report', async ({ request }) => {
    // File a report as a buyer through the public API.
    const login = await request.post(`${API}/auth/login`, { data: { email: 'zainab.bello@example.com', password: 'SukDemo2026' } });
    const token = (await login.json()).accessToken as string;
    const details = `E2E report ${Date.now().toString(36)}: seller asked for payment before inspection.`;
    const filed = await request.post(`${API}/reports`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { targetType: 'complaint', reason: 'Advance payment request', details },
    });
    expect(filed.status()).toBe(201);

    await page.getByRole('link', { name: 'Reports' }).click();
    const row = page.getByRole('row').filter({ hasText: details });
    await row.getByRole('button', { name: 'Resolve' }).click();
    await page.getByLabel(/Resolution note/).fill('Warned the seller; buyer advised to inspect first.');
    await page.getByRole('dialog').getByRole('button', { name: 'Mark resolved' }).click();
    await expect(row).toHaveCount(0);
  });

  test('create and hide a category', async () => {
    const name = `E2E Category ${Date.now().toString(36)}`;
    await page.getByRole('link', { name: 'Categories' }).click();
    await page.getByLabel('New category name').fill(name);
    await page.getByRole('button', { name: 'Add category' }).click();
    const row = page.getByRole('row').filter({ hasText: name });
    await expect(row.getByText('Visible')).toBeVisible();
    await row.getByRole('button', { name: 'Hide' }).click();
    await expect(row.getByText('Hidden')).toBeVisible();
  });

  test('payments list shows verified subscription payments', async () => {
    await page.getByRole('link', { name: 'Payments' }).click();
    await expect(page.getByRole('row').filter({ hasText: 'SUK-SEED-ADE' })).toContainText('Paid');
  });
});

test.describe('role enforcement', () => {
  test('support staff can read and resolve, but not moderate or manage admins', async ({ page }) => {
    await signIn(page, SUPPORT);
    await expect(page.getByRole('link', { name: 'Admin accounts' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Audit log' })).toHaveCount(0);
    await page.goto('/products?q=Sony');
    await expect(page.getByRole('row').filter({ hasText: 'Sony Alpha' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Suspend' })).toHaveCount(0);
    await page.goto('/admins');
    await expect(page.getByText('Only super admins can view this page.')).toBeVisible();
  });

  test('moderators can moderate but not manage admin accounts (UI and API)', async ({ page }) => {
    await signIn(page, MOD);
    await page.goto('/products?q=Sony');
    await expect(page.getByRole('row').filter({ hasText: 'Sony Alpha' }).getByRole('button', { name: 'Suspend' })).toBeVisible();
    await page.goto('/admins');
    await expect(page.getByText('Only super admins can view this page.')).toBeVisible();
    // The API enforces it independently of the UI.
    const status = await page.evaluate(async () => {
      const r = await fetch('/api/v1/admin/auth/refresh', { method: 'POST' });
      const { accessToken } = await r.json();
      return (await fetch('/api/v1/admin/admins', { headers: { Authorization: `Bearer ${accessToken}` } })).status;
    });
    expect(status).toBe(403);
  });
});
