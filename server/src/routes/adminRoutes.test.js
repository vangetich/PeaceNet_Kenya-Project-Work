import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIdFilter,
  validateAlertModeration,
  validateReportModeration,
  validateRoleChange,
} from './adminRoutes.js';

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
