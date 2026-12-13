import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIdFilter,
  validateAlertModeration,
  validateReportModeration,
  validateRoleChange,
} from './adminRoutes.js';
import { BACKEND_SCOPES, resolveEffectiveBackendAccess } from '../config/backendRoles.js';

test('validateRoleChange blocks self-demotion, invalid roles, and last-admin removal', () => {
  assert.equal(
    validateRoleChange({
      actorId: 'u1',
      targetId: 'u1',
      currentRole: 'admin',
      nextRole: 'field_monitor',
      totalAdmins: 2,
    }).ok,
    false
  );

  assert.equal(
    validateRoleChange({
      actorId: 'u1',
      targetId: 'u2',
      currentRole: 'admin',
      nextRole: 'cso_partner',
      totalAdmins: 1,
    }).ok,
    false
  );

  assert.equal(
    validateRoleChange({
      actorId: 'u1',
      targetId: 'u2',
      currentRole: 'public_visitor',
      nextRole: 'super_root',
      totalAdmins: 2,
    }).ok,
    false
  );

  assert.equal(
    validateRoleChange({
      actorId: 'u1',
      targetId: 'u2',
      currentRole: 'public_visitor',
      nextRole: 'field_monitor',
      totalAdmins: 1,
    }).ok,
    true
  );
});

test('validateReportModeration validates status, priority, and visibility updates', () => {
  const valid = validateReportModeration({ status: 'resolved', priority: 'observe' });
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.updates, { status: 'resolved', priority: 'observe' });

  assert.equal(validateReportModeration({ status: 'unknown' }).ok, false);
  assert.equal(validateReportModeration({}).ok, false);
});

test('validateAlertModeration preserves restricted visibility for GBV security alerts', () => {
  const gbv = validateAlertModeration(
    { verificationStatus: 'verified', visibility: 'public' },
    'gbv_security'
  );
  assert.equal(gbv.ok, true);
  assert.equal(gbv.updates.visibility, 'restricted');

  const normal = validateAlertModeration(
    { verificationStatus: 'resolved_deescalation', urgency: 'observe' },
    'tension'
  );
  assert.equal(normal.ok, true);
  assert.equal(normal.updates.verificationStatus, 'resolved_deescalation');
});

test('buildIdFilter supports both ObjectId and externalId strings', () => {
  assert.deepEqual(buildIdFilter('rep_baringo_water_01'), {
    externalId: 'rep_baringo_water_01',
  });
  const oidFilter = buildIdFilter('507f1f77bcf86cd799439011');
  assert.ok(Array.isArray(oidFilter.$or));
  assert.equal(buildIdFilter(''), null);
});

test('resolveEffectiveBackendAccess enforces role tiers, temporary passes, and automatic expiry', () => {
  const now = new Date('2026-12-13T12:00:00Z');

  // Admin always has full permanent backend access
  const adminAccess = resolveEffectiveBackendAccess({ role: 'admin' }, now);
  assert.equal(adminAccess.hasAccess, true);
  assert.equal(adminAccess.tier, 'full');
  assert.ok(adminAccess.scopes.includes(BACKEND_SCOPES.USERS_MANAGE));

  // Public visitor has no default backend access
  const publicAccess = resolveEffectiveBackendAccess({ role: 'public_visitor' }, now);
  assert.equal(publicAccess.hasAccess, false);
  assert.equal(publicAccess.tier, 'none');

  // Public visitor granted an active temporary pass receives scoped access (never users:manage)
  const tempActive = resolveEffectiveBackendAccess(
    {
      role: 'public_visitor',
      county: 'Nakuru',
      backendAccess: {
        tier: 'temporary',
        scopes: [BACKEND_SCOPES.AUDIT_READ, BACKEND_SCOPES.USERS_MANAGE],
        expiresAt: '2026-12-15T12:00:00Z',
        assignedScopeNote: 'Q4 Audit Review',
        grantedBy: 'admin@peacenetkenya.org',
      },
    },
    now
  );
  assert.equal(tempActive.hasAccess, true);
  assert.equal(tempActive.isTemporary, true);
  assert.equal(tempActive.isExpired, false);
  assert.deepEqual(tempActive.scopes, [BACKEND_SCOPES.AUDIT_READ]);
  assert.deepEqual(tempActive.allowedPages, ['/admin', '/admin/audit']);

  // Expired temporary pass is automatically denied
  const tempExpired = resolveEffectiveBackendAccess(
    {
      role: 'field_monitor',
      backendAccess: {
        tier: 'temporary',
        scopes: [BACKEND_SCOPES.OPERATIONS_TRIAGE],
        expiresAt: '2026-12-12T12:00:00Z',
      },
    },
    now
  );
  assert.equal(tempExpired.hasAccess, false);
  assert.equal(tempExpired.isExpired, true);
  assert.deepEqual(tempExpired.scopes, []);
});
