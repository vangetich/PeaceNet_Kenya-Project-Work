import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_47_KENYA_COUNTIES, findKenyaCounty47 } from './kenya-counties-47';
import { getRegionForCounty } from './kenya-regions';
import {
  buildNerveCollisionPackage,
  computeKenya47Snapshots,
  maskSenderAlias,
  parseAfricasTalkingWebhook,
  SEED_NERVE_CENTRE_ALERTS,
  stripMonitorPii,
} from './nerve-centre';
import { detectSyncConflict, resolveSyncConflict } from './indexeddb-sync';
import {
  SEED_COALITION_PROJECTS,
  SEED_FIELD_REPORTS,
  SEED_FORUMS,
  SEED_ORGANIZATIONS,
} from './seed-data';

test('ALL_47_KENYA_COUNTIES contains all 47 unique Kenyan counties with valid coordinates', () => {
  assert.equal(ALL_47_KENYA_COUNTIES.length, 47);
  const codes = new Set(ALL_47_KENYA_COUNTIES.map((c) => c.code));
  const names = new Set(ALL_47_KENYA_COUNTIES.map((c) => c.county.toLowerCase()));
  assert.equal(codes.size, 47);
  assert.equal(names.size, 47);

  for (const c of ALL_47_KENYA_COUNTIES) {
    assert.ok(c.lat >= -5 && c.lat <= 5, `${c.county} lat out of bounds`);
    assert.ok(c.lng >= 33.5 && c.lng <= 42.5, `${c.county} lng out of bounds`);
    assert.ok(c.constituencies.length >= 2, `${c.county} must list constituencies`);
  }

  assert.equal(findKenyaCounty47('Mombasa')?.code, '001');
  assert.equal(findKenyaCounty47('Nairobi')?.code, '047');
  assert.equal(getRegionForCounty('Elgeyo-Marakwet'), 'Rift Valley');
  assert.equal(getRegionForCounty('Lamu'), 'Coast');
});

test('stripMonitorPii redacts Kenyan phone numbers, National IDs, emails, and informant names', () => {
  const raw =
    'Urgent rumour in Molo. Call John Kamau on +254722123456 or 0711987654, ID 28491023, email monitor@example.org.';
  const result = stripMonitorPii(raw);
  assert.equal(result.hadPii, true);
  assert.ok(!result.sanitizedText.includes('254722123456'));
  assert.ok(!result.sanitizedText.includes('0711987654'));
  assert.ok(!result.sanitizedText.includes('28491023'));
  assert.ok(!result.sanitizedText.includes('John Kamau'));
  assert.ok(!result.sanitizedText.includes('monitor@example.org'));
  assert.ok(result.sanitizedText.includes('[REDACTED-PHONE]'));
  assert.ok(result.sanitizedText.includes('[REDACTED-ID]'));
  assert.ok(result.sanitizedText.includes('[PROTECTED-MONITOR]'));
  assert.ok(result.sanitizedText.includes('[REDACTED-EMAIL]'));

  const alias1 = maskSenderAlias('+254722123456');
  const alias2 = maskSenderAlias('+254722123456');
  assert.equal(alias1, alias2);
  assert.match(alias1, /^MON-\d{4}$/);
});

test('parseAfricasTalkingWebhook parses SMS and USSD formats and rejects invalid payloads', () => {
  const smsRes = parseAfricasTalkingWebhook({
    from: '+254722889900',
    to: '21092',
    text: 'Urgent rumour in Molo market claiming closure; contact Peter Njoroge 0722889900.',
    county: 'Nakuru',
    constituency: 'Molo',
    urgency: 'urgent',
    category: 'rumour',
  });
  assert.equal(smsRes.valid, true);
  assert.ok(smsRes.alert);
  assert.equal(smsRes.alert.county, 'Nakuru');
  assert.equal(smsRes.alert.constituency, 'Molo');
  assert.equal(smsRes.alert.piiStripped, false);
  assert.ok(smsRes.alert.piiDetectedTypes.includes('Kenyan phone number'));

  const ussdRes = parseAfricasTalkingWebhook({
    sessionId: 'ATUid_991',
    phoneNumber: '+254710112233',
    serviceCode: '*384*92#',
    text: 'Peace milestone in Lamu West fishermen and farmers signed joint harmony accord.',
  });
  assert.equal(ussdRes.valid, true);
  assert.equal(ussdRes.alert?.channel, 'ussd_gateway');
  assert.equal(ussdRes.alert?.county, 'Lamu');
  assert.equal(ussdRes.alert?.category, 'peace_milestone');
  assert.ok(ussdRes.africasTalkingAck?.startsWith('END '));

  const badRes = parseAfricasTalkingWebhook({ text: 'hi' });
  assert.equal(badRes.valid, false);
  assert.ok(badRes.errors.length > 0);
});

test('buildNerveCollisionPackage surfaces nearby CBOs, inter-faith leaders, playbooks, and tasks', () => {
  const verifiedAlert = SEED_NERVE_CENTRE_ALERTS.find((a) => a.id === 'nc_baringo_tiaty_02')!;
  const pkg = buildNerveCollisionPackage(
    verifiedAlert,
    SEED_ORGANIZATIONS,
    SEED_COALITION_PROJECTS,
    SEED_FORUMS
  );

  assert.ok(pkg.nearbyCbos.length >= 2);
  assert.ok(pkg.interFaithLeaders.length >= 2);
  assert.ok(pkg.mediationPlaybooks.length >= 1);
  assert.ok(pkg.emergentTasks.length >= 2);
  assert.ok(pkg.formulaBanner.includes('1+1=3') || pkg.emergentSummary.includes('1+1=3'));

  const snapshots = computeKenya47Snapshots(
    SEED_NERVE_CENTRE_ALERTS,
    SEED_ORGANIZATIONS,
    SEED_FIELD_REPORTS
  );
  assert.equal(snapshots.length, 47);
});

test('IndexedDB sync conflict detection and resolution policies work deterministically', () => {
  const local = {
    status: 'triaged',
    priority: 'urgent',
    updatedAt: '2026-12-12T10:00:00Z',
  };
  const remote = {
    status: 'linked_taskforce',
    priority: 'elevated',
    updatedAt: '2026-12-12T10:05:00Z',
  };

  const detection = detectSyncConflict(local, remote);
  assert.equal(detection.hasConflict, true);
  assert.deepEqual(detection.divergingFields, ['status', 'priority']);

  assert.equal(resolveSyncConflict(local, remote, 'client_wins').record.priority, 'urgent');
  assert.equal(resolveSyncConflict(local, remote, 'server_wins').record.priority, 'elevated');
  assert.equal(resolveSyncConflict(local, remote, 'merge').record.status, 'linked_taskforce');
});
