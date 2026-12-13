import { expect, test } from '@playwright/test';
import {
  cleanupDisposableUser,
  createAdminApiContext,
  registerDisposableUser,
  signInToAdminUi,
} from './helpers/session-fixtures';

test.describe('Package 4.2 — Anti-Session-Creep: Live Revocation, Role Downgrade & Temp Passes', () => {
  test('immediately kicks active /admin user on Admin Force Sign-Out and rejects replayed cookie', async ({
    browser,
  }) => {
    const adminApi = await createAdminApiContext();
    const monitor = await registerDisposableUser('field_monitor', { county: 'Baringo' });
    const monitorCtx = await browser.newContext();
    const monitorPage = await monitorCtx.newPage();

    try {
      await signInToAdminUi(monitorPage, monitor.email, monitor.password);
      await expect(monitorPage.getByRole('heading', { name: monitor.name })).toBeVisible();

      // Capture the active httpOnly cookie before revocation so we can test replay resistance
      const cookiesBefore = await monitorCtx.cookies();
      const tokenCookie = cookiesBefore.find((c) => c.name === 'peacenet_token');
      expect(tokenCookie?.value, 'peacenet_token cookie must be issued').toBeTruthy();

      // Wait briefly for Socket.io session handshake to bind user room
      await monitorPage.waitForTimeout(800);

      // Secretariat Admin revokes all active sessions for this user
      const revokeRes = await adminApi.post(`/api/admin/users/${monitor.id}/revoke-sessions`);
      expect(revokeRes.ok()).toBeTruthy();
      const revokeBody = await revokeRes.json();
      expect(revokeBody.tokenVersion).toBeGreaterThanOrEqual(2);

      // Target user's /admin UI is immediately ejected back to the sign-in screen via Socket.io
      await expect(monitorPage.getByRole('heading', { name: /sign in to backend/i })).toBeVisible({
        timeout: 10_000,
      });
      await expect(monitorPage.locator('#admin-auth-main [role="alert"]')).toContainText(
        /ended all active sessions/i
      );

      // Replaying the captured pre-revocation JWT cookie directly against /api/auth/me MUST fail
      const replayRes = await monitorCtx.request.get('/api/auth/me', {
        headers: { Cookie: `peacenet_token=${tokenCookie!.value}` },
      });
      expect(replayRes.status()).toBe(401);
      const replayBody = await replayRes.json();
      expect(replayBody.code).toBe('SESSION_REVOKED');
    } finally {
      await monitorCtx.close();
      await cleanupDisposableUser(adminApi, monitor.id);
      await adminApi.dispose();
    }
  });

  test('immediately revokes live session on role downgrade to public_visitor', async ({
    browser,
  }) => {
    const adminApi = await createAdminApiContext();
    const partner = await registerDisposableUser('cso_partner', { county: 'Nakuru' });
    const partnerCtx = await browser.newContext();
    const partnerPage = await partnerCtx.newPage();

    try {
      await signInToAdminUi(partnerPage, partner.email, partner.password);
      await expect(partnerPage.getByRole('heading', { name: partner.name })).toBeVisible();
      await partnerPage.waitForTimeout(800);

      // Admin downgrades user from cso_partner -> public_visitor
      const downgradeRes = await adminApi.patch(`/api/admin/users/${partner.id}/role`, {
        data: { role: 'public_visitor' },
      });
      expect(downgradeRes.ok()).toBeTruthy();

      // Live session is immediately terminated
      await expect(partnerPage.getByRole('heading', { name: /sign in to backend/i })).toBeVisible({
        timeout: 10_000,
      });

      // Signing back in now lands on the Restricted Backend Area gate (no creep!)
      await partnerPage.locator('#admin-email').fill(partner.email);
      await partnerPage.locator('#admin-password').fill(partner.password);
      await partnerPage.getByRole('button', { name: /open my backend workspace/i }).click();
      await expect(
        partnerPage.getByRole('heading', { name: /restricted backend area/i })
      ).toBeVisible();
    } finally {
      await partnerCtx.close();
      await cleanupDisposableUser(adminApi, partner.id);
      await adminApi.dispose();
    }
  });

  test('grants a scoped temporary backend pass to public_visitor and locks immediately on pass revocation', async ({
    browser,
  }) => {
    const adminApi = await createAdminApiContext();
    const visitor = await registerDisposableUser('public_visitor', { county: 'Turkana' });
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    try {
      // 1. Grant 24h temporary pass scoped strictly to audit:read
      const grantRes = await adminApi.patch(`/api/admin/users/${visitor.id}/backend-access`, {
        data: {
          tier: 'temporary',
          scopes: ['audit:read'],
          durationHours: 24,
          assignedScopeNote: 'E2E 24h Audit Pass',
        },
      });
      expect(grantRes.ok()).toBeTruthy();

      // 2. Sign in and verify scoped temporary workspace
      await signInToAdminUi(page, visitor.email, visitor.password);
      await expect(page.getByRole('heading', { name: visitor.name })).toBeVisible();
      await expect(page.getByText(/E2E 24h Audit Pass/i)).toBeVisible();

      // Allowed: /api/admin/audit-logs -> 200; Disallowed: /api/admin/users -> 403
      expect((await ctx.request.get('/api/admin/audit-logs')).status()).toBe(200);
      expect((await ctx.request.get('/api/admin/users')).status()).toBe(403);

      await page.waitForTimeout(800);

      // 3. Admin revokes temporary pass -> immediate Socket.io lockout
      const revokePassRes = await adminApi.patch(`/api/admin/users/${visitor.id}/backend-access`, {
        data: { tier: 'none', scopes: [] },
      });
      expect(revokePassRes.ok()).toBeTruthy();

      await expect(page.getByRole('heading', { name: /sign in to backend/i })).toBeVisible({
        timeout: 10_000,
      });
      await expect(page.locator('#admin-auth-main [role="alert"]')).toContainText(
        /backend access pass was revoked/i
      );
    } finally {
      await ctx.close();
      await cleanupDisposableUser(adminApi, visitor.id);
      await adminApi.dispose();
    }
  });

  test('invalidates JWT server-side on POST /api/auth/logout so replayed token fails with SESSION_REVOKED', async ({
    browser,
  }) => {
    const adminApi = await createAdminApiContext();
    const monitor = await registerDisposableUser('field_monitor', { county: 'Baringo' });
    const ctx = await browser.newContext();

    try {
      const loginRes = await ctx.request.post('/api/auth/login', {
        data: { email: monitor.email, password: monitor.password },
      });
      expect(loginRes.ok()).toBeTruthy();

      const cookie = (await ctx.cookies()).find((c) => c.name === 'peacenet_token');
      expect(cookie?.value).toBeTruthy();

      const logoutRes = await ctx.request.post('/api/auth/logout');
      expect(logoutRes.ok()).toBeTruthy();
      const logoutBody = await logoutRes.json();
      expect(logoutBody.revoked).toBe(true);

      // Replaying the old cookie after logout MUST be rejected with SESSION_REVOKED
      const replayRes = await ctx.request.get('/api/auth/me', {
        headers: { Cookie: `peacenet_token=${cookie!.value}` },
      });
      expect(replayRes.status()).toBe(401);
      const replayBody = await replayRes.json();
      expect(replayBody.code).toBe('SESSION_REVOKED');
    } finally {
      await ctx.close();
      await cleanupDisposableUser(adminApi, monitor.id);
      await adminApi.dispose();
    }
  });
});
