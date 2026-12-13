import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateSessionValidity,
  getSessionPolicyConfig,
  SESSION_ERROR_CODES,
  shouldTouchSessionActivity,
} from './sessionPolicy.js';

const TEST_POLICY = getSessionPolicyConfig({
  SESSION_IDLE_TIMEOUT_MINUTES: '30',
  SESSION_ABSOLUTE_TIMEOUT_HOURS: '8',
  SESSION_TOUCH_THROTTLE_SECONDS: '60',
});

test('evaluateSessionValidity accepts a fresh session with matching tokenVersion', () => {
  const now = new Date('2026-12-13T12:15:00Z');
  const iat = Math.floor(new Date('2026-12-13T12:00:00Z').getTime() / 1000);
  const res = evaluateSessionValidity(
    { sub: 'u1', tv: 2, iat },
    { tokenVersion: 2, sessionState: { lastActivityAt: new Date('2026-12-13T12:10:00Z') } },
    now,
    TEST_POLICY
  );
  assert.equal(res.ok, true);
  assert.equal(res.sessionMeta.tokenVersion, 2);
  assert.equal(res.sessionMeta.idleTimeoutMinutes, 30);
  assert.equal(res.sessionMeta.absoluteTimeoutHours, 8);
});

test('evaluateSessionValidity rejects mismatched tokenVersion as SESSION_REVOKED', () => {
  const now = new Date('2026-12-13T12:05:00Z');
  const iat = Math.floor(new Date('2026-12-13T12:00:00Z').getTime() / 1000);
  const res = evaluateSessionValidity(
    { sub: 'u1', tv: 1, iat },
    { tokenVersion: 2, sessionState: { lastActivityAt: new Date('2026-12-13T12:04:00Z') } },
    now,
    TEST_POLICY
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, SESSION_ERROR_CODES.REVOKED);
});

test('evaluateSessionValidity rejects inactive sessions past 30-minute idle timeout', () => {
  const now = new Date('2026-12-13T12:35:00Z');
  const iat = Math.floor(new Date('2026-12-13T12:00:00Z').getTime() / 1000);
  const res = evaluateSessionValidity(
    { sub: 'u1', tv: 1, iat },
    { tokenVersion: 1, sessionState: { lastActivityAt: new Date('2026-12-13T12:04:00Z') } },
    now,
    TEST_POLICY
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, SESSION_ERROR_CODES.IDLE_EXPIRED);
});

test('evaluateSessionValidity rejects sessions past 8-hour absolute cap even with recent activity', () => {
  const now = new Date('2026-12-13T20:05:00Z');
  const iat = Math.floor(new Date('2026-12-13T12:00:00Z').getTime() / 1000);
  const res = evaluateSessionValidity(
    { sub: 'u1', tv: 1, iat },
    { tokenVersion: 1, sessionState: { lastActivityAt: new Date('2026-12-13T20:03:00Z') } },
    now,
    TEST_POLICY
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, SESSION_ERROR_CODES.ABSOLUTE_EXPIRED);
});

test('shouldTouchSessionActivity throttles MongoDB writes to once per minute', () => {
  const now = new Date('2026-12-13T12:10:00Z');
  assert.equal(shouldTouchSessionActivity(null, now, TEST_POLICY), true);
  assert.equal(
    shouldTouchSessionActivity(new Date('2026-12-13T12:09:30Z'), now, TEST_POLICY),
    false
  );
  assert.equal(
    shouldTouchSessionActivity(new Date('2026-12-13T12:08:59Z'), now, TEST_POLICY),
    true
  );
});
