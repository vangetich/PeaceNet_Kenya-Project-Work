import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import {
  evaluateSessionValidity,
  getSessionPolicyConfig,
  SESSION_ERROR_CODES,
  shouldTouchSessionActivity,
} from '../config/sessionPolicy.js';

export const ROLES = {
  PUBLIC_VISITOR: 'public_visitor',
  FIELD_MONITOR: 'field_monitor',
  CSO_PARTNER: 'cso_partner',
  POLICY_RESEARCHER: 'policy_researcher',
  ADMIN: 'admin',
};

export const JWT_COOKIE_NAME = 'peacenet_token';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'peacenet_dev_secret_change_in_production_32chars';
}

export function extractToken(req) {
  if (req.cookies?.[JWT_COOKIE_NAME]) {
    return req.cookies[JWT_COOKIE_NAME];
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function setSessionCookie(res, userOrId) {
  const policy = getSessionPolicyConfig();
  const userId = typeof userOrId === 'object' && userOrId !== null ? userOrId._id : userOrId;
  const tokenVersion =
    typeof userOrId === 'object' && userOrId !== null && Number.isInteger(userOrId.tokenVersion)
      ? userOrId.tokenVersion
      : 1;

  const expiresInSec = Math.floor(policy.absoluteTimeoutMs / 1000);
  const token = jwt.sign(
    {
      sub: String(userId),
      tv: tokenVersion,
      jti: crypto.randomUUID(),
    },
    getJwtSecret(),
    { expiresIn: expiresInSec }
  );

  res.cookie(JWT_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: policy.absoluteTimeoutMs,
    path: '/',
  });

  const now = new Date();
  return {
    token,
    sessionMeta: {
      tokenVersion,
      issuedAt: now.toISOString(),
      lastActivityAt: now.toISOString(),
      idleExpiresAt: new Date(now.getTime() + policy.idleTimeoutMs).toISOString(),
      absoluteExpiresAt: new Date(now.getTime() + policy.absoluteTimeoutMs).toISOString(),
      expiresAt: new Date(now.getTime() + Math.min(policy.idleTimeoutMs, policy.absoluteTimeoutMs)).toISOString(),
      idleTimeoutMinutes: policy.idleMinutes,
      absoluteTimeoutHours: policy.absoluteHours,
    },
  };
}

export function clearSessionCookie(res) {
  res.clearCookie(JWT_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

/**
 * Issues a short-lived (5-minute) single-purpose Socket.io handshake token tied to the
 * user's current tokenVersion. Enables authenticated cross-origin WebSocket handshakes
 * (e.g. Vercel frontend -> Render API) without ever exposing the httpOnly session cookie.
 */
export function issueSocketToken(user) {
  const userId = typeof user === 'object' && user !== null ? user._id : user;
  const tokenVersion =
    typeof user === 'object' && user !== null && Number.isInteger(user.tokenVersion)
      ? user.tokenVersion
      : 1;
  const ttlSeconds = 5 * 60;

  const token = jwt.sign(
    {
      sub: String(userId),
      tv: tokenVersion,
      typ: 'socket',
      jti: crypto.randomUUID(),
    },
    getJwtSecret(),
    { expiresIn: ttlSeconds }
  );

  return {
    token,
    expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
  };
}

/**
 * Reusable server-side JWT + DB session verifier (used by Express middleware and Socket.io).
 */
export async function verifySessionToken(
  token,
  { touchActivity = true, allowSocketToken = false } = {}
) {
  if (!token) {
    return {
      ok: false,
      code: SESSION_ERROR_CODES.MISSING_TOKEN,
      error: 'Authentication required. Please sign in.',
    };
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch (err) {
    const isExpired = err?.name === 'TokenExpiredError';
    return {
      ok: false,
      code: isExpired ? SESSION_ERROR_CODES.ABSOLUTE_EXPIRED : SESSION_ERROR_CODES.INVALID_TOKEN,
      error: isExpired
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid session token. Please sign in again.',
    };
  }

  // Strictly prevent ephemeral socket tokens from being used on HTTP API endpoints
  if (decoded?.typ === 'socket' && !allowSocketToken) {
    return {
      ok: false,
      code: SESSION_ERROR_CODES.INVALID_TOKEN,
      error: 'Socket handshake token cannot be used for HTTP API requests.',
    };
  }

  const user = await User.findById(decoded.sub).select('-passwordHash');
  if (!user) {
    return {
      ok: false,
      code: SESSION_ERROR_CODES.REVOKED,
      error: 'User account no longer exists. Please sign in again.',
    };
  }

  const now = new Date();
  const policy = getSessionPolicyConfig();
  const check = evaluateSessionValidity(decoded, user, now, policy);
  if (!check.ok) {
    return check;
  }

  if (touchActivity && shouldTouchSessionActivity(user.sessionState?.lastActivityAt, now, policy)) {
    await User.updateOne(
      { _id: user._id },
      { $set: { 'sessionState.lastActivityAt': now } }
    );
    check.sessionMeta.lastActivityAt = now.toISOString();
    const nextIdleMs = now.getTime() + policy.idleTimeoutMs;
    const absMs = new Date(check.sessionMeta.absoluteExpiresAt).getTime();
    check.sessionMeta.idleExpiresAt = new Date(nextIdleMs).toISOString();
    check.sessionMeta.expiresAt = new Date(Math.min(nextIdleMs, absMs)).toISOString();
  }

  return {
    ok: true,
    user,
    decoded,
    sessionMeta: check.sessionMeta,
  };
}

export async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    const result = await verifySessionToken(token, { touchActivity: true });
    if (!result.ok) {
      if (token) clearSessionCookie(res);
      return res.status(401).json({
        error: result.error,
        code: result.code,
      });
    }

    req.user = result.user;
    req.sessionMeta = result.sessionMeta;
    return next();
  } catch {
    clearSessionCookie(res);
    return res.status(401).json({
      error: 'Invalid or expired session. Please sign in again.',
      code: SESSION_ERROR_CODES.INVALID_TOKEN,
    });
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const result = await verifySessionToken(token, { touchActivity: true });
      if (result.ok) {
        req.user = result.user;
        req.sessionMeta = result.sessionMeta;
      } else {
        clearSessionCookie(res);
      }
    }
  } catch {
    // Proceed unauthenticated for public/optional endpoints
  }
  return next();
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required.',
        code: SESSION_ERROR_CODES.MISSING_TOKEN,
      });
    }
    if (req.user.role === ROLES.ADMIN || allowedRoles.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({
      error: `RBAC Denial: Role "${req.user.role}" does not have permission for this peacebuilding resource.`,
    });
  };
}
