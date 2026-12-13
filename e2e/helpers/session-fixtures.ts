import { expect, type APIRequestContext, type Page, request as playwrightRequest } from '@playwright/test';

export const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@peacenetkenya.org';
export const ADMIN_PASSWORD =
  process.env.E2E_ADMIN_PASSWORD || process.env.DEMO_SEED_PASSWORD || 'PeaceNet2026!';

export interface DisposableUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: 'public_visitor' | 'field_monitor' | 'cso_partner' | 'policy_researcher';
  county: string;
}

/**
 * Creates a fresh isolated APIRequestContext signed in as the Secretariat Admin
 * so tests can manage disposable users, passes, and cleanup without touching browser cookies.
 */
export async function createAdminApiContext(): Promise<APIRequestContext> {
  const ctx = await playwrightRequest.newContext({ baseURL: BASE_URL });
  const res = await ctx.post('/api/auth/login', {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(res.ok(), `Admin API login failed: ${res.status()} ${await res.text()}`).toBeTruthy();
  return ctx;
}

/**
 * Registers a unique disposable user via /api/auth/register so E2E tests never mutate
 * or lock out permanent demo accounts.
 */
export async function registerDisposableUser(
  role: DisposableUser['role'],
  options: { name?: string; county?: string; password?: string } = {}
): Promise<DisposableUser> {
  const unique = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const email = `e2e_${role}_${unique}@peacenetkenya.org`;
  const password = options.password || 'PeaceNetE2E!2026';
  const name = options.name || `E2E ${role.replace('_', ' ')} ${unique.slice(-4)}`;
  const county = options.county || 'Nakuru';

  const ctx = await playwrightRequest.newContext({ baseURL: BASE_URL });
  try {
    const res = await ctx.post('/api/auth/register', {
      data: { name, email, password, role, county, languagePref: 'en' },
    });
    expect(res.status(), `Failed to register disposable user: ${await res.text()}`).toBe(201);
    const body = (await res.json()) as { user: { id: string } };
    return {
      id: body.user.id,
      name,
      email,
      password,
      role,
      county,
    };
  } finally {
    await ctx.dispose();
  }
}

/**
 * Deletes a disposable user via Admin API during test teardown.
 */
export async function cleanupDisposableUser(
  adminApi: APIRequestContext,
  userId: string
): Promise<void> {
  try {
    await adminApi.delete(`/api/admin/users/${encodeURIComponent(userId)}`);
  } catch {
    // Ignore if already deleted by a test
  }
}

/**
 * Signs into the isolated /admin backend gate using the real UI form.
 */
export async function signInToAdminUi(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/admin');
  await page.locator('#admin-email').fill(email);
  await page.locator('#admin-password').fill(password);
  await page.getByRole('button', { name: /open my backend workspace/i }).click();
}
