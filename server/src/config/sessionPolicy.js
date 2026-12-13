/**
 * PeaceNet Kenya — Reusable Server-Side Session Policy Framework.
 * Enforces OWASP dual timeouts (idle + absolute), tokenVersion revocation,
 * and throttled activity persistence across both HTTP (Express) and real-time (Socket.io) layers.
 */

export const SESSION_ERROR_CODES = {
  MISSING_TOKEN: 'SESSION_MISSING',
  INVALID_TOKEN: 'SESSION_INVALID',
  REVOKED: 'SESSION_REVOKED',
  IDLE_EXPIRED: 'SESSION_IDLE_EXPIRED',
  ABSOLUTE_EXPIRED: 'SESSION_ABSOLUTE_EXPIRED',
};

function parsePositiveNumber(raw, fallback) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Reads runtime session timeout configuration with OWASP-aligned defaults:
 * - Idle timeout: 30 minutes (configurable via SESSION_IDLE_TIMEOUT_MINUTES)
 * - Absolute timeout: 8 hours (configurable via SESSION_ABSOLUTE_TIMEOUT_HOURS)
 * - Activity DB write throttle: 60 seconds
 */
export function getSessionPolicyConfig(env = process.env) {
  const idleMinutes = parsePositiveNumber(env.SESSION_IDLE_TIMEOUT_MINUTES, 30);
  const absoluteHours = parsePositiveNumber(env.SESSION_ABSOLUTE_TIMEOUT_HOURS, 8);
  const touchThrottleSeconds = parsePositiveNumber(env.SESSION_TOUCH_THROTTLE_SECONDS, 60);

  return {
    idleMinutes,
    absoluteHours,
    idleTimeoutMs: idleMinutes * 60 * 1000,
    absoluteTimeoutMs: absoluteHours * 60 * 60 * 1000,
    touchThrottleMs: touchThrottleSeconds * 1000,
  };
}

/**
 * Pure validator: evaluates a decoded JWT payload against the user's live DB record.
 * Returns { ok: true, sessionMeta } or { ok: false, code, error }.
 */
export function evaluateSessionValidity(decoded, user, now = new Date(), policy = getSessionPolicyConfig()) {
  if (!decoded || !user) {
    return {
      ok: false,
      code: SESSION_ERROR_CODES.INVALID_TOKEN,
      error: 'Invalid session credentials. Please sign in again.',
    };
  }

  const nowMs = now.getTime();
  const currentVersion = Number.isInteger(user.tokenVersion) ? user.tokenVersion : 1;
  const tokenVersion = typeof decoded.tv === 'number' ? decoded.tv : 1;

  if (tokenVersion !== currentVersion) {
    return {
      ok: false,
      code: SESSION_ERROR_CODES.REVOKED,
      error: 'Your session was revoked after a sign-out or role/access update. Please sign in again.',
    };
  }

  // Absolute timeout check (hard cap from token issue time)
  const issuedAtMs = typeof decoded.iat === 'number' ? decoded.iat * 1000 : nowMs;
  const absoluteExpiresAtMs = issuedAtMs + policy.absoluteTimeoutMs;
  if (nowMs >= absoluteExpiresAtMs) {
    return {
      ok: false,
      code: SESSION_ERROR_CODES.ABSOLUTE_EXPIRED,
      error: `Session reached its ${policy.absoluteHours}-hour security limit. Please sign in again.`,
    };
  }

  // Idle timeout check (server-side inactivity cap)
  const lastActivityDate = user.sessionState?.lastActivityAt
    ? new Date(user.sessionState.lastActivityAt)
    : new Date(issuedAtMs);
  const lastActivityMs = Number.isNaN(lastActivityDate.getTime())
    ? issuedAtMs
    : lastActivityDate.getTime();
  const idleExpiresAtMs = lastActivityMs + policy.idleTimeoutMs;

  if (nowMs >= idleExpiresAtMs) {
    return {
      ok: false,
      code: SESSION_ERROR_CODES.IDLE_EXPIRED,
      error: `Session expired after ${policy.idleMinutes} minutes of inactivity. Please sign in again.`,
    };
  }

  const effectiveExpiresMs = Math.min(absoluteExpiresAtMs, idleExpiresAtMs);
  return {
    ok: true,
    sessionMeta: {
      tokenVersion: currentVersion,
      issuedAt: new Date(issuedAtMs).toISOString(),
      lastActivityAt: new Date(lastActivityMs).toISOString(),
      idleExpiresAt: new Date(idleExpiresAtMs).toISOString(),
      absoluteExpiresAt: new Date(absoluteExpiresAtMs).toISOString(),
      expiresAt: new Date(effectiveExpiresMs).toISOString(),
      idleTimeoutMinutes: policy.idleMinutes,
      absoluteTimeoutHours: policy.absoluteHours,
    },
  };
}

/**
 * Determines whether MongoDB's lastActivityAt timestamp should be refreshed
 * (throttled so rapid bursts don't create unnecessary DB writes).
 */
export function shouldTouchSessionActivity(lastActivityAt, now = new Date(), policy = getSessionPolicyConfig()) {
  if (!lastActivityAt) return true;
  const lastMs = new Date(lastActivityAt).getTime();
  if (Number.isNaN(lastMs)) return true;
  return now.getTime() - lastMs >= policy.touchThrottleMs;
}
