import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPerformRoleAction,
  canPersistCollisionTasks,
  canSyncOutboxItem,
  OPERATIONS_ROLES,
  POLICY_BRIEF_ROLES,
  resolveSafeReportVisibility,
  SMS_DISPATCH_ROLES,
  STAFF_ROLES,
} from './rbacPolicy.js';

test('canPerformRoleAction enforces role groups and grants admin full authority', () => {
  assert.equal(canPerformRoleAction(null, OPERATIONS_ROLES), false);
  assert.equal(canPerformRoleAction({ role: 'public_visitor' }, STAFF_ROLES), false);
  assert.equal(canPerformRoleAction({ role: 'field_monitor' }, SMS_DISPATCH_ROLES), true);
  assert.equal(canPerformRoleAction({ role: 'policy_researcher' }, SMS_DISPATCH_ROLES), false);
  assert.equal(canPerformRoleAction({ role: 'policy_researcher' }, POLICY_BRIEF_ROLES), true);
  assert.equal(canPerformRoleAction({ role: 'admin' }, POLICY_BRIEF_ROLES), true);
});

test('canPersistCollisionTasks allows authenticated staff and blocks anonymous callers', () => {
  assert.equal(canPersistCollisionTasks(null), false);
  assert.equal(canPersistCollisionTasks({ role: 'public_visitor' }), false);
  assert.equal(canPersistCollisionTasks({ role: 'field_monitor' }), true);
  assert.equal(canPersistCollisionTasks({ role: 'cso_partner' }), true);
  assert.equal(canPersistCollisionTasks({ role: 'policy_researcher' }), true);
  assert.equal(canPersistCollisionTasks({ role: 'admin' }), true);
});

test('canSyncOutboxItem restricts unauthenticated outbox sync to public reports and forum voices', () => {
  assert.equal(canSyncOutboxItem(null, 'field_reports', 'create'), true);
  assert.equal(canSyncOutboxItem(null, 'inclusive_forums', 'update'), true);

  assert.equal(canSyncOutboxItem(null, 'field_reports', 'update'), false);
  assert.equal(canSyncOutboxItem(null, 'sms_dispatches', 'create'), false);
  assert.equal(canSyncOutboxItem(null, 'collision_links', 'create'), false);
  assert.equal(canSyncOutboxItem(null, 'collaboration_tasks', 'update'), false);

  const researcher = { role: 'policy_researcher' };
  assert.equal(canSyncOutboxItem(researcher, 'sms_dispatches', 'create'), false);

  const monitor = { role: 'field_monitor' };
  assert.equal(canSyncOutboxItem(monitor, 'sms_dispatches', 'create'), true);
  assert.equal(canSyncOutboxItem(monitor, 'field_reports', 'update'), true);
  assert.equal(canSyncOutboxItem(monitor, 'collision_links', 'create'), true);
  assert.equal(canSyncOutboxItem(monitor, 'collaboration_tasks', 'update'), true);
});

test('resolveSafeReportVisibility always restricts GBV and prevents anonymous non-GBV restriction', () => {
  assert.equal(resolveSafeReportVisibility(null, 'public', 'gbv_security'), 'restricted');
  assert.equal(resolveSafeReportVisibility(null, 'restricted', 'water_pasture'), 'public');
  assert.equal(resolveSafeReportVisibility({ role: 'field_monitor' }, 'restricted', 'water_pasture'), 'restricted');
  assert.equal(resolveSafeReportVisibility({ role: 'field_monitor' }, 'public', 'water_pasture'), 'public');
});
