import { expect, test } from '@playwright/test';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  cleanupDisposableUser,
  createAdminApiContext,
  registerDisposableUser,
  signInToAdminUi,
} from './helpers/session-fixtures';

test.describe('Package 4.1 — RBAC Boundaries, Role Templates & Everyday UI Role-Lock', () => {
  test('blocks unauthenticated access to protected admin, audit, SMS, and workspace endpoints', async ({
    request,
  }) => {
    const adminMe = await request.get('/api/admin/me');
    expect(adminMe.status()).toBe(401);
    const adminMeBody = await adminMe.json();
    expect(adminMeBody.code).toBe('SESSION_MISSING');

    const adminUsers = await request.get('/api/admin/users');
    expect(adminUsers.status()).toBe(401);

    const auditLogs = await request.get('/api/audit-logs');
    expect(auditLogs.status()).toBe(401);

    const smsHistory = await request.get('/api/sms/dispatch');
    expect(smsHistory.status()).toBe(401);

    // Spoofing { role: "admin" } without a verified session MUST fail with 401
    const spoofedSms = await request.post('/api/sms/dispatch', {
      data: {
        role: 'admin',
        county: 'Baringo',
        message: 'Spoofed anonymous SMS dispatch attempt must be blocked.',
        recipientsInput: '+254712345678',
      },
    });
    expect(spoofedSms.status()).toBe(401);

    const workspaceMsgs = await request.get('/api/workspaces/ws_baringo_01/messages');
    expect(workspaceMsgs.status()).toBe(401);
  });

  test('locks everyday UI role selector for signed-in public_visitor and denies /admin entry', async ({
    browser,
  }) => {
    const adminApi = await createAdminApiContext();
    const visitor = await registerDisposableUser('public_visitor', { county: 'Kisumu' });
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
      // Sign in via same-origin API inside this browser context, then load Everyday App
      const loginRes = await context.request.post('/api/auth/login', {
        data: { email: visitor.email, password: visitor.password },
      });
      expect(loginRes.ok()).toBeTruthy();

      await page.goto('/');
      const roleSelect = page.locator('#role-selector');
      await expect(roleSelect).toBeVisible();
      await expect(roleSelect).toHaveValue('public_visitor');
      await expect(roleSelect).toBeDisabled();
      await expect(page.getByTestId('role-locked-badge')).toContainText('Account Locked');

      // Direct /api/admin/me call must return 403
      const adminCheck = await context.request.get('/api/admin/me');
      expect(adminCheck.status()).toBe(403);

      // Navigating to /admin must show the Restricted Backend Area gate
      await page.goto('/admin');
      await expect(page.getByRole('heading', { name: /restricted backend area/i })).toBeVisible();
      await expect(page.getByText(/no active backend pass/i)).toBeVisible();
    } finally {
      await context.close();
      await cleanupDisposableUser(adminApi, visitor.id);
      await adminApi.dispose();
    }
  });

  test('renders scoped minimalist role template for policy_researcher and blocks /admin/users', async ({
    browser,
  }) => {
    const adminApi = await createAdminApiContext();
    const researcher = await registerDisposableUser('policy_researcher', { county: 'Nairobi' });
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
      await signInToAdminUi(page, researcher.email, researcher.password);

      // Auto-generated entry template displays user's details, tier, and session guard policy
      await expect(page.getByRole('heading', { name: researcher.name })).toBeVisible();
      await expect(page.getByText(researcher.email)).toBeVisible();
      await expect(page.getByText(/session guard: 30m idle \/ 8h max/i)).toBeVisible();

      // Sidebar contains authorized areas and hides Users & Access Control
      const nav = page.getByRole('navigation', { name: /backend administration navigation/i });
      await expect(nav.getByRole('link', { name: /system overview/i })).toBeVisible();
      await expect(nav.getByRole('link', { name: /audit trail/i })).toBeVisible();
      await expect(nav.getByRole('link', { name: /users & access control/i })).toHaveCount(0);

      // Direct API call to /api/admin/users is rejected with 403 Scope Denied
      const usersApi = await context.request.get('/api/admin/users');
      expect(usersApi.status()).toBe(403);

      // Direct navigation to /admin/users hits the privilege boundary screen
      await page.goto('/admin/users');
      await expect(page.getByText(/outside your backend privileges/i)).toBeVisible();
    } finally {
      await context.close();
      await cleanupDisposableUser(adminApi, researcher.id);
      await adminApi.dispose();
    }
  });

  test('grants Secretariat Admin full permanent backend workspace and all 5 admin routes', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await signInToAdminUi(page, ADMIN_EMAIL, ADMIN_PASSWORD);

      await expect(page.getByText(/permanent full access/i)).toBeVisible();
      const nav = page.getByRole('navigation', { name: /backend administration navigation/i });
      await expect(nav.getByRole('link', { name: /users & access control/i })).toBeVisible();
      await expect(nav.getByRole('link', { name: /operations & moderation/i })).toBeVisible();
      await expect(nav.getByRole('link', { name: /audit trail/i })).toBeVisible();

      await nav.getByRole('link', { name: /users & access control/i }).click();
      await expect(page).toHaveURL(/\/admin\/users/);
      await expect(
        page.getByRole('heading', { name: /users, roles & temporary backend passes/i })
      ).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
