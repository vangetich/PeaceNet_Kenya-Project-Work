import { Router } from 'express';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import {
  authenticate,
  clearSessionCookie,
  issueSocketToken,
  optionalAuth,
  ROLES,
  setSessionCookie,
} from '../middleware/auth.js';
import { SESSION_ERROR_CODES } from '../config/sessionPolicy.js';
import { revokeUserSockets } from '../services/socketSessionRegistry.js';

const router = Router();

const SELF_REGISTER_ROLES = new Set([
  ROLES.PUBLIC_VISITOR,
  ROLES.FIELD_MONITOR,
  ROLES.CSO_PARTNER,
  ROLES.POLICY_RESEARCHER,
]);

router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const requestedRole = String(req.body?.role || ROLES.PUBLIC_VISITOR);
    const county = String(req.body?.county || 'Nairobi').trim().slice(0, 64);
    const languagePref = req.body?.languagePref === 'sw' ? 'sw' : 'en';

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const safeRole = SELF_REGISTER_ROLES.has(requestedRole)
      ? requestedRole
      : ROLES.PUBLIC_VISITOR;
    const passwordHash = await User.hashPassword(password);

    const now = new Date();
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: safeRole,
      county,
      languagePref,
      emailVerified: true,
      tokenVersion: 1,
      sessionState: {
        sessionStartedAt: now,
        lastActivityAt: now,
      },
    });

    await AuditLog.create({
      actorId: user._id.toString(),
      actorRole: user.role,
      action: 'user_registered',
      targetCollection: 'users',
      targetId: user._id.toString(),
      county: user.county,
      severity: 'info',
      summary: `Registered ${user.role} account for ${user.county} County.`,
    });

    const { sessionMeta } = setSessionCookie(res, user);
    return res.status(201).json({ user: user.toClientJSON(), sessionMeta });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const now = new Date();
    user.sessionState = {
      ...(user.sessionState?.toObject?.() ?? user.sessionState ?? {}),
      sessionStartedAt: now,
      lastActivityAt: now,
    };
    await user.save();

    const { sessionMeta } = setSessionCookie(res, user);
    return res.json({ user: user.toClientJSON(), sessionMeta });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', optionalAuth, async (req, res, next) => {
  try {
    let revoked = false;
    if (req.user) {
      req.user.bumpTokenVersion();
      await req.user.save();
      revoked = true;
      await revokeUserSockets(req.app.get('io'), req.user._id.toString(), {
        code: SESSION_ERROR_CODES.REVOKED,
        reason: 'You signed out of your PeaceNet account.',
        tokenVersion: req.user.tokenVersion,
      });
      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: 'user_logged_out',
        targetCollection: 'users',
        targetId: req.user._id.toString(),
        county: req.user.county,
        severity: 'info',
        summary: `User ${req.user.email} signed out and invalidated active session tokens.`,
      });
    }
    clearSessionCookie(res);
    return res.json({ ok: true, revoked });
  } catch (err) {
    clearSessionCookie(res);
    next(err);
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({
    user: req.user.toClientJSON(),
    sessionMeta: req.sessionMeta,
  });
});

router.post('/heartbeat', authenticate, (req, res) => {
  res.json({
    ok: true,
    user: req.user.toClientJSON(),
    sessionMeta: req.sessionMeta,
  });
});

router.post('/socket-token', authenticate, (req, res) => {
  const issued = issueSocketToken(req.user);
  res.json({
    token: issued.token,
    expiresAt: issued.expiresAt,
    tokenVersion: req.user.tokenVersion ?? 1,
  });
});

router.patch('/profile', authenticate, async (req, res, next) => {
  try {
    const allowedUpdates = {};
    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
      allowedUpdates.name = req.body.name.trim().slice(0, 100);
    }
    if (typeof req.body?.county === 'string' && req.body.county.trim().length >= 2) {
      allowedUpdates.county = req.body.county.trim().slice(0, 64);
    }
    if (req.body?.languagePref === 'en' || req.body?.languagePref === 'sw') {
      allowedUpdates.languagePref = req.body.languagePref;
    }
    if (req.body?.accessibilityPrefs && typeof req.body.accessibilityPrefs === 'object') {
      allowedUpdates.accessibilityPrefs = {
        highContrast: Boolean(req.body.accessibilityPrefs.highContrast),
        lowBandwidth: Boolean(req.body.accessibilityPrefs.lowBandwidth),
      };
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: allowedUpdates },
      { new: true }
    );
    return res.json({ user: updated.toClientJSON() });
  } catch (err) {
    next(err);
  }
});

router.get('/demo-accounts', (_req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.json({ accounts: [] });
  }
  return res.json({
    accounts: [
      { label: 'Field Monitor (Baringo)', email: 'monitor@peacenetkenya.org', role: 'field_monitor' },
      { label: 'CSO Partner (Nakuru)', email: 'partner@peacenetkenya.org', role: 'cso_partner' },
      { label: 'Policy Researcher (Nairobi)', email: 'researcher@peacenetkenya.org', role: 'policy_researcher' },
      { label: 'Secretariat Admin', email: 'admin@peacenetkenya.org', role: 'admin' },
    ],
  });
});

export default router;
