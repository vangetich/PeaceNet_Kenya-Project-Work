import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import FieldReport from '../models/FieldReport.js';
import NerveCentreAlert from '../models/NerveCentreAlert.js';
import Organization from '../models/Organization.js';
import CoalitionProject from '../models/CoalitionProject.js';
import InclusiveForum from '../models/InclusiveForum.js';
import CollaborationTask from '../models/CollaborationTask.js';
import CollisionLink from '../models/CollisionLink.js';
import SmsDispatch from '../models/SmsDispatch.js';
import AuditLog from '../models/AuditLog.js';
import { getDbStatus } from '../config/db.js';
import {
  ALL_BACKEND_SCOPES,
  BACKEND_ROLE_DEFINITIONS,
  BACKEND_SCOPES,
  resolveEffectiveBackendAccess,
} from '../config/backendRoles.js';
import { authenticate, ROLES } from '../middleware/auth.js';
import { SESSION_ERROR_CODES } from '../config/sessionPolicy.js';
import { revokeUserSockets } from '../services/socketSessionRegistry.js';

const router = Router();

export const VALID_ROLES = new Set(Object.values(ROLES));
export const VALID_REPORT_STATUSES = new Set(['new', 'triaged', 'linked_taskforce', 'resolved']);
export const VALID_REPORT_PRIORITIES = new Set(['observe', 'elevated', 'urgent']);
export const VALID_REPORT_VISIBILITY = new Set(['public', 'restricted']);
export const VALID_ALERT_STATUSES = new Set([
  'pending_verification',
  'cross_checked',
  'verified',
  'resolved_deescalation',
]);

/**
 * Resolves either a MongoDB ObjectId or a seeded externalId cleanly.
 */
export function buildIdFilter(id) {
  const raw = String(id || '').trim();
  if (!raw) return null;
  if (mongoose.Types.ObjectId.isValid(raw)) {
    return { $or: [{ _id: raw }, { externalId: raw }] };
  }
  return { externalId: raw };
}

/**
 * Pure RBAC guard for role updates: prevents invalid roles, self-demotion,
 * and removing the final Secretariat Admin account.
 */
export function validateRoleChange({
  actorId,
  targetId,
  currentRole,
  nextRole,
  totalAdmins,
}) {
  if (!VALID_ROLES.has(nextRole)) {
    return { ok: false, status: 400, error: `Invalid role "${nextRole}".` };
  }
  if (String(actorId) === String(targetId) && nextRole !== ROLES.ADMIN) {
    return {
      ok: false,
      status: 400,
      error: 'You cannot demote your own active admin account.',
    };
  }
  if (currentRole === ROLES.ADMIN && nextRole !== ROLES.ADMIN && totalAdmins <= 1) {
    return {
      ok: false,
      status: 409,
      error: 'At least one Secretariat Admin account must remain active.',
    };
  }
  return { ok: true };
}

/**
 * Pure validation helper for Field Report moderation patches.
 */
export function validateReportModeration(body) {
  const updates = {};
  if (body?.status !== undefined) {
    if (!VALID_REPORT_STATUSES.has(body.status)) {
      return { ok: false, error: 'Invalid field report status.' };
    }
    updates.status = body.status;
  }
  if (body?.priority !== undefined) {
    if (!VALID_REPORT_PRIORITIES.has(body.priority)) {
      return { ok: false, error: 'Invalid field report priority.' };
    }
    updates.priority = body.priority;
  }
  if (body?.visibility !== undefined) {
    if (!VALID_REPORT_VISIBILITY.has(body.visibility)) {
      return { ok: false, error: 'Invalid visibility setting.' };
    }
    updates.visibility = body.visibility;
  }
  if (Object.keys(updates).length === 0) {
    return { ok: false, error: 'Provide at least one valid field to update.' };
  }
  return { ok: true, updates };
}

/**
 * Pure validation helper for Nerve Centre alert moderation patches.
 * Enforces that gbv_security records always stay restricted.
 */
export function validateAlertModeration(body, existingCategory) {
  const updates = {};
  if (body?.verificationStatus !== undefined) {
    if (!VALID_ALERT_STATUSES.has(body.verificationStatus)) {
      return { ok: false, error: 'Invalid verification status.' };
    }
    updates.verificationStatus = body.verificationStatus;
  }
  if (body?.urgency !== undefined) {
    if (!VALID_REPORT_PRIORITIES.has(body.urgency)) {
      return { ok: false, error: 'Invalid alert urgency.' };
    }
    updates.urgency = body.urgency;
  }
  if (body?.visibility !== undefined) {
    if (!VALID_REPORT_VISIBILITY.has(body.visibility)) {
      return { ok: false, error: 'Invalid alert visibility.' };
    }
    updates.visibility =
      existingCategory === 'gbv_security' ? 'restricted' : body.visibility;
  }
  if (typeof body?.verificationNotes === 'string') {
    updates.verificationNotes = body.verificationNotes.trim().slice(0, 400);
  }
  if (Object.keys(updates).length === 0) {
    return { ok: false, error: 'Provide at least one valid field to update.' };
  }
  return { ok: true, updates };
}

/**
 * Middleware: verifies the user is authenticated AND has active, non-expired backend access.
 */
function requireBackendAccess(req, res, next) {
  const access = resolveEffectiveBackendAccess(req.user);
  req.backendAccess = access;
  if (!access.hasAccess) {
    return res.status(403).json({
      error: access.isExpired
        ? `Your temporary backend access expired on ${access.expiresAt}. Contact a Secretariat Administrator to renew it.`
        : `Backend Access Denied: "${access.categoryLabel}" does not currently hold active backend privileges.`,
      backendAccess: access,
    });
  }
  return next();
}

/**
 * Middleware factory: requires at least one of the listed backend scopes.
 */
function requireBackendScope(...requiredScopes) {
  return (req, res, next) => {
    const scopes = req.backendAccess?.scopes || [];
    const allowed = requiredScopes.some((scope) => scopes.includes(scope));
    if (!allowed) {
      return res.status(403).json({
        error: `Scope Denied: Requires one of [${requiredScopes.join(', ')}]. Your active backend tier is "${req.backendAccess?.tier}".`,
      });
    }
    return next();
  };
}

// Every route under /api/admin requires a valid JWT session + active backend access.
router.use(authenticate, requireBackendAccess);

/**
 * GET /api/admin/me
 * Returns the signed-in backend user's resolved role template, active scopes,
 * temporary expiry details, full unambiguous role catalog, and category-scoped live summary.
 */
router.get('/me', async (req, res, next) => {
  try {
    const access = req.backendAccess;
    const county = req.user.county || 'Nairobi';
    const scopes = new Set(access.scopes);

    const [
      countyReportsOpen,
      countyAlertsPending,
      totalReportsOpen,
      totalAlertsPending,
      totalOrgs,
      verifiedOrgs,
      totalUsers,
      activeTemporaryPasses,
      totalAuditLogs,
    ] = await Promise.all([
      scopes.has(BACKEND_SCOPES.OPERATIONS_TRIAGE)
        ? FieldReport.countDocuments({ county, status: { $ne: 'resolved' } })
        : Promise.resolve(0),
      scopes.has(BACKEND_SCOPES.OPERATIONS_TRIAGE)
        ? NerveCentreAlert.countDocuments({
            county,
            verificationStatus: { $in: ['pending_verification', 'cross_checked'] },
          })
        : Promise.resolve(0),
      scopes.has(BACKEND_SCOPES.OPERATIONS_TRIAGE) || scopes.has(BACKEND_SCOPES.OVERVIEW_READ)
        ? FieldReport.countDocuments({ status: { $ne: 'resolved' } })
        : Promise.resolve(0),
      scopes.has(BACKEND_SCOPES.OPERATIONS_TRIAGE) || scopes.has(BACKEND_SCOPES.OVERVIEW_READ)
        ? NerveCentreAlert.countDocuments({
            verificationStatus: { $in: ['pending_verification', 'cross_checked'] },
          })
        : Promise.resolve(0),
      scopes.has(BACKEND_SCOPES.OPERATIONS_ORGS) || scopes.has(BACKEND_SCOPES.OVERVIEW_READ)
        ? Organization.countDocuments()
        : Promise.resolve(0),
      scopes.has(BACKEND_SCOPES.OPERATIONS_ORGS) || scopes.has(BACKEND_SCOPES.OVERVIEW_READ)
        ? Organization.countDocuments({ verified: true })
        : Promise.resolve(0),
      scopes.has(BACKEND_SCOPES.USERS_MANAGE) || scopes.has(BACKEND_SCOPES.OVERVIEW_READ)
        ? User.countDocuments()
        : Promise.resolve(0),
      scopes.has(BACKEND_SCOPES.USERS_MANAGE)
        ? User.countDocuments({
            'backendAccess.tier': 'temporary',
            'backendAccess.expiresAt': { $gt: new Date() },
          })
        : Promise.resolve(0),
      scopes.has(BACKEND_SCOPES.AUDIT_READ) || scopes.has(BACKEND_SCOPES.OVERVIEW_READ)
        ? AuditLog.countDocuments()
        : Promise.resolve(0),
    ]);

    res.json({
      user: req.user.toClientJSON(),
      backendAccess: access,
      sessionMeta: req.sessionMeta,
      roleCatalog: Object.values(BACKEND_ROLE_DEFINITIONS),
      scopedSummary: {
        county,
        countyReportsOpen,
        countyAlertsPending,
        totalReportsOpen,
        totalAlertsPending,
        totalOrgs,
        verifiedOrgs,
        totalUsers,
        activeTemporaryPasses,
        totalAuditLogs,
      },
      databaseConnected: getDbStatus().connected,
      nodeVersion: process.version,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/overview
 * Live backend runtime telemetry, database status, collection counts, and role breakdown.
 */
router.get('/overview', requireBackendScope(BACKEND_SCOPES.OVERVIEW_READ), async (_req, res, next) => {
  try {
    const [
      usersCount,
      reportsCount,
      nerveAlertsCount,
      organizationsCount,
      verifiedOrganizationsCount,
      projectsCount,
      forumsCount,
      tasksCount,
      collisionsCount,
      smsDispatchesCount,
      auditLogsCount,
      roleAgg,
    ] = await Promise.all([
      User.countDocuments(),
      FieldReport.countDocuments(),
      NerveCentreAlert.countDocuments(),
      Organization.countDocuments(),
      Organization.countDocuments({ verified: true }),
      CoalitionProject.countDocuments(),
      InclusiveForum.countDocuments(),
      CollaborationTask.countDocuments(),
      CollisionLink.countDocuments(),
      SmsDispatch.countDocuments(),
      AuditLog.countDocuments(),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ]);

    const roleBreakdown = {
      admin: 0,
      field_monitor: 0,
      cso_partner: 0,
      policy_researcher: 0,
      public_visitor: 0,
    };
    for (const row of roleAgg) {
      if (row._id && Object.prototype.hasOwnProperty.call(roleBreakdown, row._id)) {
        roleBreakdown[row._id] = row.count;
      }
    }

    const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    res.json({
      runtime: {
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || 'development',
        uptimeSeconds: Math.round(process.uptime()),
        smsGatewayMode: process.env.AFRICASTALKING_API_KEY
          ? process.env.AFRICASTALKING_ENVIRONMENT || 'sandbox'
          : 'sandbox_mock',
        allowedOrigins,
        autoSeedEnabled: process.env.AUTO_SEED_IF_EMPTY !== 'false',
      },
      database: getDbStatus(),
      counts: {
        users: usersCount,
        reports: reportsCount,
        nerveAlerts: nerveAlertsCount,
        organizations: organizationsCount,
        verifiedOrganizations: verifiedOrganizationsCount,
        projects: projectsCount,
        forums: forumsCount,
        tasks: tasksCount,
        collisions: collisionsCount,
        smsDispatches: smsDispatchesCount,
        auditLogs: auditLogsCount,
      },
      roleBreakdown,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/users
 * Lists all registered users with optional role and search query filters.
 */
router.get('/users', requireBackendScope(BACKEND_SCOPES.USERS_MANAGE), async (req, res, next) => {
  try {
    const filter = {};
    const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (roleFilter && roleFilter !== 'all' && VALID_ROLES.has(roleFilter)) {
      filter.role = roleFilter;
    }
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { email: regex }, { county: regex }];
    }

    const users = await User.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .limit(200);

    res.json({
      users: users.map((u) => u.toClientJSON()),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/admin/users/:id/role
 * Updates a user's role and/or county with self-demotion & last-admin safeguards.
 */
router.patch(
  '/users/:id/role',
  requireBackendScope(BACKEND_SCOPES.USERS_MANAGE),
  async (req, res, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      if (!mongoose.Types.ObjectId.isValid(targetId)) {
        return res.status(400).json({ error: 'Invalid user ID format.' });
      }

      const target = await User.findById(targetId).select('-passwordHash');
      if (!target) {
        return res.status(404).json({ error: 'User account not found.' });
      }

      const nextRole = String(req.body?.role || target.role).trim();
      const totalAdmins = await User.countDocuments({ role: ROLES.ADMIN });
      const check = validateRoleChange({
        actorId: req.user._id.toString(),
        targetId: target._id.toString(),
        currentRole: target.role,
        nextRole,
        totalAdmins,
      });
      if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
      }

      const prevRole = target.role;
      target.role = nextRole;
      if (typeof req.body?.county === 'string' && req.body.county.trim().length >= 2) {
        target.county = req.body.county.trim().slice(0, 64);
      }
      // Invalidate prior JWTs on any role transition (prevents privilege/session creep)
      if (prevRole !== nextRole) {
        target.bumpTokenVersion();
      }
      await target.save();

      if (prevRole !== nextRole) {
        await revokeUserSockets(req.app.get('io'), target._id.toString(), {
          code: SESSION_ERROR_CODES.REVOKED,
          reason: `Your PeaceNet role was changed to "${nextRole}" by a Secretariat Administrator. Please sign in again.`,
          tokenVersion: target.tokenVersion,
        });
      }

      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: 'admin_user_role_updated',
        targetCollection: 'users',
        targetId: target._id.toString(),
        county: target.county,
        severity: nextRole === ROLES.ADMIN || prevRole === ROLES.ADMIN ? 'warning' : 'info',
        summary: `Admin ${req.user.email} updated ${target.email} role from "${prevRole}" to "${nextRole}".`,
        metadata: { prevRole, nextRole },
      });

      res.json({ user: target.toClientJSON() });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/admin/users/:id/backend-access
 * Grants, updates, extends, or revokes limited or temporary backend rights for a user.
 */
router.patch(
  '/users/:id/backend-access',
  requireBackendScope(BACKEND_SCOPES.USERS_MANAGE),
  async (req, res, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      if (!mongoose.Types.ObjectId.isValid(targetId)) {
        return res.status(400).json({ error: 'Invalid user ID format.' });
      }

      const target = await User.findById(targetId).select('-passwordHash');
      if (!target) {
        return res.status(404).json({ error: 'User account not found.' });
      }
      if (target.role === ROLES.ADMIN) {
        return res.status(400).json({
          error: 'Secretariat Administrators always hold full permanent backend access.',
        });
      }

      const tier = String(req.body?.tier || 'limited').trim();
      if (!['none', 'limited', 'temporary'].includes(tier)) {
        return res.status(400).json({
          error: 'Backend access tier must be "none", "limited", or "temporary".',
        });
      }

      let expiresAt = null;
      if (tier === 'temporary') {
        const durationHours = Number(req.body?.durationHours);
        if (Number.isFinite(durationHours) && durationHours > 0 && durationHours <= 24 * 90) {
          expiresAt = new Date(Date.now() + durationHours * 3600 * 1000);
        } else if (req.body?.expiresAt) {
          const parsed = new Date(req.body.expiresAt);
          if (Number.isNaN(parsed.getTime()) || parsed <= new Date()) {
            return res.status(400).json({ error: 'Temporary expiry must be a future date.' });
          }
          expiresAt = parsed;
        } else {
          // Default 7-day temporary pass when duration omitted
          expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);
        }
      }

      const requestedScopes = Array.isArray(req.body?.scopes)
        ? req.body.scopes.filter(
            (s) =>
              ALL_BACKEND_SCOPES.includes(s) &&
              s !== BACKEND_SCOPES.USERS_MANAGE &&
              s !== BACKEND_SCOPES.OPERATIONS_DELETE
          )
        : [];

      const scopes =
        tier === 'none'
          ? []
          : requestedScopes.length > 0
            ? requestedScopes
            : [...(BACKEND_ROLE_DEFINITIONS[target.role]?.defaultScopes || [BACKEND_SCOPES.OVERVIEW_READ])];

      const assignedScopeNote = String(req.body?.assignedScopeNote || '').trim().slice(0, 200);

      target.backendAccess = {
        tier,
        scopes,
        expiresAt,
        assignedScopeNote,
        grantedBy: req.user.email,
      };
      // Always rotate tokenVersion on pass revocation or scope modification to prevent stale sessions
      target.bumpTokenVersion();
      await target.save();

      await revokeUserSockets(req.app.get('io'), target._id.toString(), {
        code: SESSION_ERROR_CODES.REVOKED,
        reason:
          tier === 'none'
            ? 'Your backend access pass was revoked by a Secretariat Administrator.'
            : 'Your backend access privileges were updated by a Secretariat Administrator. Please sign in again.',
        tokenVersion: target.tokenVersion,
      });

      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: 'admin_backend_access_updated',
        targetCollection: 'users',
        targetId: target._id.toString(),
        county: target.county,
        severity: tier === 'none' ? 'warning' : 'safeguard',
        summary: `Admin ${req.user.email} set ${target.email} backend access to "${tier}" (${scopes.join(', ') || 'revoked'})${
          expiresAt ? ` until ${expiresAt.toISOString().slice(0, 16)}Z` : ''
        }.`,
        metadata: { tier, scopes, expiresAt: expiresAt?.toISOString() || null, assignedScopeNote },
      });

      res.json({ user: target.toClientJSON() });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/admin/users/:id/revoke-sessions
 * Immediately invalidates all active sessions for a user across all browsers/devices.
 */
router.post(
  '/users/:id/revoke-sessions',
  requireBackendScope(BACKEND_SCOPES.USERS_MANAGE),
  async (req, res, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      if (!mongoose.Types.ObjectId.isValid(targetId)) {
        return res.status(400).json({ error: 'Invalid user ID format.' });
      }

      const target = await User.findById(targetId).select('-passwordHash');
      if (!target) {
        return res.status(404).json({ error: 'User account not found.' });
      }

      const nextVersion = target.bumpTokenVersion();
      await target.save();

      const { disconnectedCount } = await revokeUserSockets(
        req.app.get('io'),
        target._id.toString(),
        {
          code: SESSION_ERROR_CODES.REVOKED,
          reason: 'A Secretariat Administrator ended all active sessions for your account.',
          tokenVersion: nextVersion,
        }
      );

      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: 'admin_sessions_revoked',
        targetCollection: 'users',
        targetId: target._id.toString(),
        county: target.county,
        severity: 'warning',
        summary: `Admin ${req.user.email} revoked all active sessions for ${target.email} (tokenVersion -> ${nextVersion}, disconnected ${disconnectedCount} live socket(s)).`,
        metadata: { tokenVersion: nextVersion, disconnectedSockets: disconnectedCount },
      });

      res.json({
        ok: true,
        user: target.toClientJSON(),
        tokenVersion: nextVersion,
        disconnectedSockets: disconnectedCount,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/admin/users/:id
 * Deletes a user account (disallows deleting self or final Secretariat Admin).
 */
router.delete(
  '/users/:id',
  requireBackendScope(BACKEND_SCOPES.USERS_MANAGE),
  async (req, res, next) => {
    try {
      const targetId = String(req.params.id || '').trim();
      if (!mongoose.Types.ObjectId.isValid(targetId)) {
        return res.status(400).json({ error: 'Invalid user ID format.' });
      }
      if (req.user._id.toString() === targetId) {
        return res.status(400).json({ error: 'You cannot delete your own active admin account.' });
      }

      const target = await User.findById(targetId).select('-passwordHash');
      if (!target) {
        return res.status(404).json({ error: 'User account not found.' });
      }

      if (target.role === ROLES.ADMIN) {
        const totalAdmins = await User.countDocuments({ role: ROLES.ADMIN });
        if (totalAdmins <= 1) {
          return res.status(409).json({
            error: 'At least one Secretariat Admin account must remain active.',
          });
        }
      }

      await User.deleteOne({ _id: target._id });

      await revokeUserSockets(req.app.get('io'), target._id.toString(), {
        code: SESSION_ERROR_CODES.REVOKED,
        reason: 'Your PeaceNet account was removed by a Secretariat Administrator.',
      });

      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: 'admin_user_deleted',
        targetCollection: 'users',
        targetId: target._id.toString(),
        county: target.county,
        severity: 'warning',
        summary: `Admin ${req.user.email} removed user account ${target.email} (${target.role}).`,
      });

      res.json({ ok: true, deletedId: targetId });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/operations
 * Returns operational queues permitted by the caller's active scopes.
 */
router.get(
  '/operations',
  requireBackendScope(BACKEND_SCOPES.OPERATIONS_TRIAGE, BACKEND_SCOPES.OPERATIONS_ORGS),
  async (req, res, next) => {
    try {
      const scopes = new Set(req.backendAccess.scopes);
      const canTriage = scopes.has(BACKEND_SCOPES.OPERATIONS_TRIAGE);
      const canOrgs = scopes.has(BACKEND_SCOPES.OPERATIONS_ORGS);

      const [reports, nerveAlerts, organizations] = await Promise.all([
        canTriage ? FieldReport.find().sort({ createdAt: -1 }).limit(100) : Promise.resolve([]),
        canTriage ? NerveCentreAlert.find().sort({ createdAt: -1 }).limit(100) : Promise.resolve([]),
        canOrgs
          ? Organization.find().sort({ verified: -1, memberCount: -1 }).limit(100)
          : Promise.resolve([]),
      ]);

      res.json({
        reports: reports.map((r) => r.toClientJSON()),
        nerveAlerts: nerveAlerts.map((a) => a.toClientJSON()),
        organizations: organizations.map((o) => o.toClientJSON()),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/admin/reports/:id
 * Moderates status, priority, or (for full admins) visibility of a Field Report.
 */
router.patch(
  '/reports/:id',
  requireBackendScope(BACKEND_SCOPES.OPERATIONS_TRIAGE),
  async (req, res, next) => {
    try {
      const filter = buildIdFilter(req.params.id);
      if (!filter) return res.status(400).json({ error: 'Invalid report ID.' });

      const body = { ...req.body };
      if (req.user.role !== ROLES.ADMIN && body.visibility !== undefined) {
        delete body.visibility;
      }

      const validation = validateReportModeration(body);
      if (!validation.ok) return res.status(400).json({ error: validation.error });

      const updated = await FieldReport.findOneAndUpdate(
        filter,
        { $set: validation.updates },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Field report not found.' });

      const clientDoc = updated.toClientJSON();
      req.app.get('io')?.emit('report:updated', clientDoc);

      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: 'admin_report_moderated',
        targetCollection: 'field_reports',
        targetId: clientDoc.id,
        county: clientDoc.county,
        severity: 'info',
        summary: `${req.user.role} (${req.user.email}) updated report "${clientDoc.title.slice(0, 60)}" (${JSON.stringify(validation.updates)}).`,
      });

      res.json({ report: clientDoc });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/admin/reports/:id
 * Permanently removes a test/spam Field Report (Secretariat Admin only).
 */
router.delete(
  '/reports/:id',
  requireBackendScope(BACKEND_SCOPES.OPERATIONS_DELETE),
  async (req, res, next) => {
    try {
      const filter = buildIdFilter(req.params.id);
      if (!filter) return res.status(400).json({ error: 'Invalid report ID.' });

      const removed = await FieldReport.findOneAndDelete(filter);
      if (!removed) return res.status(404).json({ error: 'Field report not found.' });

      const removedId = removed.externalId || removed._id.toString();
      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: 'admin_report_deleted',
        targetCollection: 'field_reports',
        targetId: removedId,
        county: removed.county,
        severity: 'warning',
        summary: `Admin removed field report "${removed.title.slice(0, 80)}" (${removed.county}).`,
      });

      res.json({ ok: true, deletedId: removedId });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/admin/nerve-alerts/:id
 * Updates verification status, urgency, or visibility of a Nerve Centre Alert.
 */
router.patch(
  '/nerve-alerts/:id',
  requireBackendScope(BACKEND_SCOPES.OPERATIONS_TRIAGE),
  async (req, res, next) => {
    try {
      const filter = buildIdFilter(req.params.id);
      if (!filter) return res.status(400).json({ error: 'Invalid alert ID.' });

      const existing = await NerveCentreAlert.findOne(filter);
      if (!existing) return res.status(404).json({ error: 'Nerve Centre alert not found.' });

      const validation = validateAlertModeration(req.body, existing.category);
      if (!validation.ok) return res.status(400).json({ error: validation.error });

      Object.assign(existing, validation.updates);
      if (validation.updates.verificationStatus) {
        existing.verifiedBy = req.user.name || req.user.email;
      }
      await existing.save();

      const clientDoc = existing.toClientJSON();
      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: 'admin_nerve_alert_updated',
        targetCollection: 'nerve_centre_alerts',
        targetId: clientDoc.id,
        county: clientDoc.county,
        severity: existing.category === 'gbv_security' ? 'safeguard' : 'info',
        summary: `${req.user.role} (${req.user.email}) updated Nerve Centre alert (${clientDoc.county}) to ${clientDoc.verificationStatus}.`,
      });

      res.json({ alert: clientDoc });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/admin/organizations/:id/verify
 * Verifies or unverifies a partner organization in the Living Directory.
 */
router.patch(
  '/organizations/:id/verify',
  requireBackendScope(BACKEND_SCOPES.OPERATIONS_ORGS),
  async (req, res, next) => {
    try {
      const filter = buildIdFilter(req.params.id);
      if (!filter) return res.status(400).json({ error: 'Invalid organization ID.' });

      const verified = Boolean(req.body?.verified);
      const updated = await Organization.findOneAndUpdate(
        filter,
        { $set: { verified } },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Organization not found.' });

      const clientDoc = updated.toClientJSON();
      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: req.user.role,
        action: verified ? 'admin_org_verified' : 'admin_org_unverified',
        targetCollection: 'organizations',
        targetId: clientDoc.id,
        county: clientDoc.county,
        severity: 'info',
        summary: `${req.user.role} (${req.user.email}) marked "${clientDoc.name}" as ${
          verified ? 'verified' : 'unverified'
        }.`,
      });

      res.json({ organization: clientDoc });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/audit-logs
 * Searchable, severity-filterable append-only audit trail.
 */
router.get('/audit-logs', requireBackendScope(BACKEND_SCOPES.AUDIT_READ), async (req, res, next) => {
  try {
    const filter = {};
    const severity = typeof req.query.severity === 'string' ? req.query.severity.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (severity && ['info', 'safeguard', 'warning'].includes(severity)) {
      filter.severity = severity;
    }
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { action: regex },
        { summary: regex },
        { targetCollection: regex },
        { county: regex },
      ];
    }

    const logs = await AuditLog.find(filter).sort({ timestamp: -1 }).limit(200);
    res.json({
      logs: logs.map((l) => l.toClientJSON()),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
