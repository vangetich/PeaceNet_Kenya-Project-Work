import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  appendAuditEntries,
  createAuditEntry,
  sanitizeAuditSummary,
  type SecurityAuditEntry,
} from './audit-log';

describe('Security & Safeguarding Audit Log', () => {
  it('masks Kenyan phone numbers, emails, and strips HTML tags in audit summaries', () => {
    const raw =
      'Monitor called +254722104812 and leaked <script>alert(1)</script> jane@example.org during verification.';
    const safe = sanitizeAuditSummary(raw);
    assert.ok(!safe.includes('722104812'));
    assert.ok(!safe.includes('jane@example.org'));
    assert.ok(!safe.includes('<script>'));
    assert.ok(safe.includes('[REDACTED-PHONE]'));
    assert.ok(safe.includes('[REDACTED-EMAIL]'));
  });

  it('creates normalized audit entries and caps log history at 250 entries', () => {
    const entry = createAuditEntry({
      actorId: 'MON 4192!',
      actorRole: 'field_monitor',
      action: 'photo_exif_stripped',
      targetCollection: 'field_reports',
      targetId: 'rep/123',
      county: 'Nakuru',
      severity: 'safeguard',
      summary: 'Stripped GPS EXIF before local save for 0712345678',
    });

    assert.equal(entry.actorId, 'MON_4192_');
    assert.equal(entry.targetId, 'rep_123');
    assert.ok(entry.summary.includes('[REDACTED-PHONE]'));

    const seedList: SecurityAuditEntry[] = Array.from({ length: 260 }, (_, idx) => ({
      ...entry,
      id: `aud_${idx}`,
    }));
    const appended = appendAuditEntries(seedList, { ...entry, id: 'aud_newest' });
    assert.equal(appended.length, 250);
    assert.equal(appended[0].id, 'aud_newest');
  });
});
