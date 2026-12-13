import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSandboxSmsReceipts,
  computeSmsSegmentCount,
  maskKenyaMsisdn,
  normalizeKenyaMsisdn,
  parseRecipientsList,
  parseSmsWebhookPayload,
  stripMonitorPii,
} from './piiScrubber.js';

test('stripMonitorPii scrubs Kenyan phones, emails, national IDs, and witness names', () => {
  const raw =
    'Urgent rumour at Molo stage. Contact James Njoroge on 0722104882 or +254710993412, ID 34120987, email monitor@example.org.';
  const res = stripMonitorPii(raw);
  assert.equal(res.piiWasStripped, true);
  assert.ok(!res.sanitizedText.includes('0722104882'));
  assert.ok(!res.sanitizedText.includes('+254710993412'));
  assert.ok(!res.sanitizedText.includes('34120987'));
  assert.ok(!res.sanitizedText.includes('monitor@example.org'));
  assert.ok(res.sanitizedText.includes('[REDACTED_PHONE]'));
});

test('normalizeKenyaMsisdn & parseRecipientsList deduplicate valid Kenyan numbers', () => {
  assert.equal(normalizeKenyaMsisdn('0722104882'), '+254722104882');
  assert.equal(normalizeKenyaMsisdn('254722104882'), '+254722104882');
  assert.equal(normalizeKenyaMsisdn('0112345678'), '+254112345678');
  assert.equal(maskKenyaMsisdn('+254722104882'), '+2547•••4882');

  const parsed = parseRecipientsList('0722104882, +254722104882, 0112345678, invalid123');
  assert.deepEqual(parsed.valid, ['+254722104882', '+254112345678']);
  assert.deepEqual(parsed.invalid, ['invalid123']);
});

test('parseSmsWebhookPayload parses structured SMS tags and enforces GBV restricted visibility', () => {
  const res = parseSmsWebhookPayload({
    from: '+254701552319',
    text: '[MIGORI KEHANCHA URGENT GBV_SECURITY] Safe route concern near market; contact Grace Akinyi 0701552319.',
  });
  assert.equal(res.valid, true);
  assert.equal(res.alertData.county, 'Migori');
  assert.equal(res.alertData.category, 'gbv_security');
  assert.equal(res.alertData.visibility, 'restricted');
  assert.equal(res.alertData.piiStripped, true);
  assert.ok(!res.alertData.sanitizedText.includes('0701552319'));
});

test('computeSmsSegmentCount & buildSandboxSmsReceipts compute accurate GSM-7 segments and receipts', () => {
  assert.equal(computeSmsSegmentCount('Short peace alert'), 1);
  assert.equal(computeSmsSegmentCount('a'.repeat(200)), 2);
  const receipts = buildSandboxSmsReceipts(['+254722104882'], 1, '2026-12-13T08:00:00Z', false);
  assert.equal(receipts.length, 1);
  assert.equal(receipts[0].recipientMasked, '+2547•••4882');
  assert.equal(receipts[0].costKes, 'KES 0.80');
});
