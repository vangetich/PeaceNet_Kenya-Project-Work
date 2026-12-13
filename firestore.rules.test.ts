import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BLUEPRINT_LIMITS, validateFieldReportDraft } from './lib/rbac';

const rulesContent = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('Dirty Dozen #0 & #1: Global default-deny and strict keys (hasAll + hasOnly) block shadow fields', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  const entityCollections = [
    'users',
    'organizations',
    'field_reports',
    'peace_map_events',
    'coalition_projects',
    'inclusive_forums',
    'sustainability_metrics',
    'collision_links',
    'collaboration_tasks',
    'nerve_centre_alerts',
    'gbv_vault_records',
    'sms_dispatches',
    'audit_logs',
  ];
  for (const col of entityCollections) {
    assert.ok(
      rulesContent.includes(`match /${col}/`),
      `firestore.rules must explicitly secure /${col}`
    );
  }
  assert.ok(rulesContent.includes('hasOnly('), 'Must enforce hasOnly() to reject shadow fields');
});

test('Dirty Dozen #2 & #12: Identity spoofing and immutable ownership/timestamps blocked', () => {
  assert.ok(rulesContent.includes('data.authorId == request.auth.uid'));
  assert.ok(rulesContent.includes('incoming().authorId == existing().authorId'));
  assert.ok(rulesContent.includes('incoming().createdAt == existing().createdAt'));
});

test('Dirty Dozen #3: Admin checks enforce email_verified == true against email spoofing', () => {
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesContent.includes('function isAdmin() {\n      return isVerifiedUser()'));
});

test('Dirty Dozen #4: User PII isolated in /users/{userId}/private/{docId} with owner-only read and no list', () => {
  assert.ok(rulesContent.includes('match /private/{docId}'));
  assert.ok(rulesContent.includes('allow list: if false;'));
  assert.ok(rulesContent.includes('allow get: if isValidId(userId) && isValidId(docId) && (isOwner(userId) || isAdmin());'));
});

test('Dirty Dozen #5: Role self-escalation prevented on user profile updates', () => {
  assert.ok(rulesContent.includes('incoming().role == existing().role'));
});

test('Dirty Dozen #6: Terminal state locking protects resolved/completed/archived records', () => {
  assert.ok(rulesContent.includes("existing().status != 'resolved'"));
  assert.ok(rulesContent.includes("existing().status != 'archived'"));
  assert.ok(rulesContent.includes("existing().status != 'completed'"));
  assert.ok(rulesContent.includes("existing().status != 'accord_adopted'"));
  assert.ok(rulesContent.includes("existing().verificationStatus != 'resolved_deescalation'"));
});

test('Dirty Dozen #7, #8, #9: Server timestamps, Path ID regex, and bounded arrays enforced', () => {
  assert.ok(rulesContent.includes('incoming().createdAt == request.time'));
  assert.ok(rulesContent.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesContent.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  assert.ok(rulesContent.includes('isStrList(data.partnerOrgIds, 10)'));
});

test('Dirty Dozen #10 & #11: Validation helper guards every update and GBV/Restricted list queries enforce row-level security', () => {
  assert.ok(!rulesContent.includes('allow list: if isSignedIn();'), 'Blanket signed-in list rule is forbidden');
  assert.ok(rulesContent.includes("existing().visibility == 'public'"));
  assert.ok(rulesContent.includes("data.category != 'gbv_security' || data.visibility == 'restricted'"));
  assert.ok(rulesContent.includes("existing().category != 'gbv_security'"));
  assert.ok(rulesContent.includes('match /gbv_vault_records/{recordId}'));
  // Blueprint synchronicity verification
  assert.equal(blueprint.entities.FieldReport.properties.title.maxLength, BLUEPRINT_LIMITS.REPORT_TITLE_MAX);
  assert.equal(blueprint.entities.FieldReport.properties.summary.maxLength, BLUEPRINT_LIMITS.REPORT_SUMMARY_MAX);
  assert.equal(blueprint.entities.AuditLog.properties.summary.maxLength, 320);
  const badErrors = validateFieldReportDraft({
    title: 'x',
    summary: 'short',
    county: '',
    subCounty: '',
    lat: 99,
    lng: 99,
  });
  assert.ok(badErrors.length >= 4);
});

test('Audit logs are strictly append-only and SMS dispatches enforce PII scrubbing', () => {
  assert.ok(rulesContent.includes('match /audit_logs/{logId}'));
  assert.ok(rulesContent.includes('allow update, delete: if false;'));
  assert.ok(rulesContent.includes('match /sms_dispatches/{dispatchId}'));
  assert.ok(rulesContent.includes('data.piiStripped == true'));
});

