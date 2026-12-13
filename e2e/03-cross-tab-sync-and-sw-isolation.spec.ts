import { expect, test } from '@playwright/test';
import {
  cleanupDisposableUser,
  createAdminApiContext,
  registerDisposableUser,
  signInToAdminUi,
} from './helpers/session-fixtures';

test.describe('Package 4.3 — Cross-Tab Logout Sync & Service Worker Cache Isolation', () => {
  test('signing out in Tab 1 immediately locks Tab 2 in the same browser context', async ({
    browser,
  }) => {
    const adminApi = await createAdminApiContext();
    const monitor = await registerDisposableUser('field_monitor', { county: 'Baringo' });
    const context = await browser.newContext();
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();

    try {
      await signInToAdminUi(tab1, monitor.email, monitor.password);
      await expect(tab1.getByRole('heading', { name: monitor.name })).toBeVisible();

      // Open Tab 2 on /admin — shares the same session cookie
      await tab2.goto('/admin');
      await expect(tab2.getByRole('heading', { name: monitor.name })).toBeVisible();

      // Click Sign Out in Tab 1
      await tab1.getByRole('button', { name: /sign out of backend console/i }).click();
      await expect(tab1.getByRole('heading', { name: /sign in to backend/i })).toBeVisible();

      // Tab 2 MUST immediately lock via BroadcastChannel / localStorage session sync
      await expect(tab2.getByRole('heading', { name: /sign in to backend/i })).toBeVisible({
        timeout: 8_000,
      });
      await expect(tab2.locator('#admin-auth-main [role="alert"]')).toContainText(/signed out/i);
    } finally {
      await context.close();
      await cleanupDisposableUser(adminApi, monitor.id);
      await adminApi.dispose();
    }
  });

  test('never caches /api/auth/* or /api/admin/* in Service Worker and preserves rural IndexedDB drafts on logout', async ({
    browser,
  }) => {
    const adminApi = await createAdminApiContext();
    const researcher = await registerDisposableUser('policy_researcher', { county: 'Nairobi' });
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
      await signInToAdminUi(page, researcher.email, researcher.password);
      await expect(page.getByRole('heading', { name: researcher.name })).toBeVisible();

      // Seed a simulated staff audit localStorage entry + an unsynced rural field draft in IndexedDB outbox
      await page.evaluate(async () => {
        window.localStorage.setItem(
          'peacenet_security_audit_log_v1',
          JSON.stringify([{ id: 'aud_sensitive_1', summary: 'Confidential staff log' }])
        );

        await new Promise<void>((resolve, reject) => {
          const req = window.indexedDB.open('peacenet_kenya_offline_db', 3);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains('records')) {
              const store = db.createObjectStore('records', { keyPath: 'key' });
              store.createIndex('collection', 'collection', { unique: false });
              store.createIndex('updatedAt', 'updatedAt', { unique: false });
            }
            if (!db.objectStoreNames.contains('sync_outbox')) {
              const outbox = db.createObjectStore('sync_outbox', { keyPath: 'id' });
              outbox.createIndex('status', 'status', { unique: false });
              outbox.createIndex('createdAt', 'createdAt', { unique: false });
            }
            if (!db.objectStoreNames.contains('sync_meta')) {
              db.createObjectStore('sync_meta', { keyPath: 'key' });
            }
            if (!db.objectStoreNames.contains('audio_clips')) {
              const audio = db.createObjectStore('audio_clips', { keyPath: 'id' });
              audio.createIndex('reportId', 'reportId', { unique: false });
              audio.createIndex('createdAt', 'createdAt', { unique: false });
            }
            if (!db.objectStoreNames.contains('sync_conflicts')) {
              const conf = db.createObjectStore('sync_conflicts', { keyPath: 'id' });
              conf.createIndex('status', 'status', { unique: false });
            }
          };
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction(['sync_outbox', 'records'], 'readwrite');
            tx.objectStore('sync_outbox').put({
              id: 'draft_rural_turkana_1',
              collection: 'field_reports',
              docId: 'rep_draft_1',
              operation: 'create',
              status: 'pending',
              createdAt: new Date().toISOString(),
              payload: { title: 'Unsynced rural water-point report' },
            });
            tx.objectStore('records').put({
              key: 'audit_logs:aud_staff_1',
              collection: 'audit_logs',
              id: 'aud_staff_1',
              data: { id: 'aud_staff_1', summary: 'Cached staff audit entry' },
              updatedAt: new Date().toISOString(),
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
          req.onerror = () => reject(req.error);
        });
      });

      // Hit sensitive endpoints while signed in
      await page.evaluate(async () => {
        await fetch('/api/auth/me', { credentials: 'include' });
        await fetch('/api/admin/me', { credentials: 'include' });
        await fetch('/api/audit-logs', { credentials: 'include' });
      });

      // Verify ZERO sensitive URLs exist in browser Cache Storage
      const cachedSensitiveUrls = await page.evaluate(async () => {
        if (!('caches' in window)) return [];
        const names = await caches.keys();
        const found: string[] = [];
        for (const name of names) {
          const cache = await caches.open(name);
          const keys = await cache.keys();
          for (const req of keys) {
            const path = new URL(req.url).pathname;
            if (
              path.startsWith('/admin') ||
              path.startsWith('/api/auth') ||
              path.startsWith('/api/admin') ||
              path.startsWith('/api/audit-logs') ||
              path.startsWith('/api/gbv-vault') ||
              path.startsWith('/api/bootstrap') ||
              path.startsWith('/api/sms')
            ) {
              found.push(path);
            }
          }
        }
        return found;
      });
      expect(cachedSensitiveUrls).toEqual([]);

      // Sign out via UI
      await page.getByRole('button', { name: /sign out of backend console/i }).click();
      await expect(page.getByRole('heading', { name: /sign in to backend/i })).toBeVisible();

      // Wait briefly for async IndexedDB cleanup to settle
      await page.waitForTimeout(400);

      // Verify staff localStorage + IndexedDB audit_logs are purged while unsynced rural draft is preserved!
      const storageState = await page.evaluate(async () => {
        const auditLocalStorage = window.localStorage.getItem('peacenet_security_audit_log_v1');
        const idbState = await new Promise<{ outboxIds: string[]; auditRecordCount: number }>(
          (resolve, reject) => {
            const req = window.indexedDB.open('peacenet_kenya_offline_db', 3);
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction(['sync_outbox', 'records'], 'readonly');
              const outboxReq = tx.objectStore('sync_outbox').getAll();
              const auditReq = tx.objectStore('records').index('collection').getAll('audit_logs');
              tx.oncomplete = () => {
                const outboxIds = (outboxReq.result as Array<{ id: string }>).map((r) => r.id);
                const auditRecordCount = (auditReq.result as unknown[]).length;
                db.close();
                resolve({ outboxIds, auditRecordCount });
              };
              tx.onerror = () => reject(tx.error);
            };
            req.onerror = () => reject(req.error);
          }
        );
        return { auditLocalStorage, ...idbState };
      });

      expect(storageState.auditLocalStorage).toBeNull();
      expect(storageState.auditRecordCount).toBe(0);
      expect(storageState.outboxIds).toContain('draft_rural_turkana_1');
    } finally {
      await context.close();
      await cleanupDisposableUser(adminApi, researcher.id);
      await adminApi.dispose();
    }
  });
});
