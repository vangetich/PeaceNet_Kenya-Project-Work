import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const ROLES = {
  PUBLIC_VISITOR: 'public_visitor',
  FIELD_MONITOR: 'field_monitor',
  CSO_PARTNER: 'cso_partner',
  POLICY_RESEARCHER: 'policy_researcher',
  ADMIN: 'admin',
};

const JWT_COOKIE_NAME = 'peacenet_token';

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

export function setSessionCookie(res, userId) {
  const token = jwt.sign({ sub: String(userId) }, getJwtSecret(), {
    expiresIn: '7d',
  });
  res.cookie(JWT_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

export function clearSessionCookie(res) {
  res.clearCookie(JWT_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

export async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.sub).select('-passwordHash');
      if (user) {
        req.user = user;
      }
    }
  } catch {
    // Proceed unauthenticated for public/optional endpoints
  }
  next();
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (req.user.role === ROLES.ADMIN || allowedRoles.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({
      error: `RBAC Denial: Role "${req.user.role}" does not have permission for this peacebuilding resource.`,
    });
  };
}
