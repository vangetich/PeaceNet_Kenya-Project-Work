import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSandboxSmsReceipts,
  computeSmsSegments,
  KENYA_TASKFORCE_PRESETS,
  maskKenyaMsisdn,
  normalizeKenyaMsisdn,
  parseRecipientList,
  validateSmsDispatchRequest,
} from './sms-dispatch';

describe('SMS Dispatch & Africa’s Talking Validation', () => {
  it('normalizes Kenyan 07xx, 01xx, 254xx, and +254xx phone numbers into E.164 and masks PII', () => {
    assert.equal(normalizeKenyaMsisdn('0722 104 812'), '+254722104812');
    assert.equal(normalizeKenyaMsisdn('254110223344'), '+254110223344');
    assert.equal(normalizeKenyaMsisdn('+254733802150'), '+254733802150');
    assert.equal(normalizeKenyaMsisdn('invalid-phone'), null);

    assert.equal(maskKenyaMsisdn('0722104812'), '+2547•••4812');
  });

  it('deduplicates valid recipients and surfaces invalid entries', () => {
    const parsed = parseRecipientList('0722104812, +254722104812\n0112334455; bad-num');
    assert.deepEqual(parsed.validNumbers, ['+254722104812', '+254112334455']);
    assert.deepEqual(parsed.invalidEntries, ['bad-num']);
  });

  it('computes GSM-7 SMS segment counts cleanly', () => {
    assert.equal(computeSmsSegments(''), 0);
    assert.equal(computeSmsSegments('Peace dialogue at Marigat borehole 4PM.'), 1);
    assert.equal(computeSmsSegments('A'.repeat(161)), 2);
  });

  it('enforces RBAC so policy researchers and public visitors cannot dispatch SMS broadcasts', () => {
    const denied = validateSmsDispatchRequest({
      role: 'policy_researcher',
      county: 'Baringo',
      constituency: 'Tiaty',
      urgency: 'urgent',
      message: 'Elders peace committee convening calm mediation circle at 4PM.',
      recipientsInput: '+254722104812',
    });
    assert.equal(denied.ok, false);
    assert.match(denied.errors[0], /RBAC Denial/i);
  });

  it('automatically redacts embedded Kenyan phone PII from broadcast message body for field monitors', () => {
    const ok = validateSmsDispatchRequest({
      role: 'field_monitor',
      county: 'Nakuru',
      constituency: 'Molo',
      urgency: 'elevated',
      message: 'Market chairs confirm Molo remains open; witness John Kamau 0722456789 verified.',
      recipientsInput: '',
      taskforcePresetId: KENYA_TASKFORCE_PRESETS[1].id,
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.piiWasStripped, true);
    assert.ok(!ok.sanitizedMessage.includes('0722456789'));
    assert.ok(ok.sanitizedMessage.includes('[REDACTED-PHONE]'));
    assert.equal(ok.recipients.length, KENYA_TASKFORCE_PRESETS[1].defaultContacts.length);
  });

  it('generates masked sandbox or queued-offline delivery receipts', () => {
    const receipts = buildSandboxSmsReceipts(
      ['+254722104812', '+254710449034'],
      2,
      '2026-12-12T10:00:00Z',
      true
    );
    assert.equal(receipts.length, 2);
    assert.equal(receipts[0].recipientMasked, '+2547•••4812');
    assert.equal(receipts[0].status, 'Queued_Offline');
    assert.equal(receipts[0].costKes, 'KES 1.60');
  });
});
