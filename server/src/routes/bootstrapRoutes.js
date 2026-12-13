import { Router } from 'express';
import Organization from '../models/Organization.js';
import FieldReport from '../models/FieldReport.js';
import PeaceMapEvent from '../models/PeaceMapEvent.js';
import CoalitionProject from '../models/CoalitionProject.js';
import InclusiveForum from '../models/InclusiveForum.js';
import SustainabilityMetric from '../models/SustainabilityMetric.js';
import CollisionLink from '../models/CollisionLink.js';
import CollaborationTask from '../models/CollaborationTask.js';
import NerveCentreAlert from '../models/NerveCentreAlert.js';
import SmsDispatch from '../models/SmsDispatch.js';
import AuditLog from '../models/AuditLog.js';
import { optionalAuth, ROLES } from '../middleware/auth.js';

const router = Router();

/**
 * Single fast hydration endpoint for the PeaceNet Kenya frontend.
 * Respects row-level visibility: restricted GBV alerts and private SMS/audit history
 * are only surfaced to authorized signed-in roles.
 */
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const isStaff =
      req.user &&
      [ROLES.ADMIN, ROLES.FIELD_MONITOR, ROLES.CSO_PARTNER, ROLES.POLICY_RESEARCHER].includes(
        req.user.role
      );

    const alertQuery =
      req.user?.role === ROLES.ADMIN
        ? {}
        : { visibility: 'public', category: { $ne: 'gbv_security' } };

    const reportQuery =
      req.user?.role === ROLES.ADMIN
        ? {}
        : req.user
          ? { $or: [{ visibility: 'public' }, { authorId: req.user._id.toString() }] }
          : { visibility: 'public' };

    const [
      organizations,
      reports,
      events,
      projects,
      forums,
      metrics,
      collisions,
      collaborationTasks,
      nerveAlerts,
      smsDispatches,
      auditLogs,
    ] = await Promise.all([
      Organization.find({ visibility: 'public' }).sort({ memberCount: -1 }).limit(100),
      FieldReport.find(reportQuery).sort({ createdAt: -1 }).limit(100),
      PeaceMapEvent.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(100),
      CoalitionProject.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(60),
      InclusiveForum.find({ visibility: 'public' }).sort({ updatedAt: -1 }).limit(60),
      SustainabilityMetric.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(60),
      CollisionLink.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(100),
      CollaborationTask.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(100),
      NerveCentreAlert.find(alertQuery).sort({ createdAt: -1 }).limit(100),
      isStaff ? SmsDispatch.find({}).sort({ dispatchedAt: -1 }).limit(60) : Promise.resolve([]),
      isStaff ? AuditLog.find({}).sort({ timestamp: -1 }).limit(150) : Promise.resolve([]),
    ]);

    return res.json({
      source: 'mongodb',
      authenticated: Boolean(req.user),
      user: req.user ? req.user.toClientJSON() : null,
      organizations: organizations.map((d) => d.toClientJSON()),
      reports: reports.map((d) => d.toClientJSON()),
      events: events.map((d) => d.toClientJSON()),
      projects: projects.map((d) => d.toClientJSON()),
      forums: forums.map((d) => d.toClientJSON()),
      metrics: metrics.map((d) => d.toClientJSON()),
      collisions: collisions.map((d) => d.toClientJSON()),
      collaborationTasks: collaborationTasks.map((d) => d.toClientJSON()),
      nerveAlerts: nerveAlerts.map((d) => d.toClientJSON()),
      smsDispatches: smsDispatches.map((d) => d.toClientJSON()),
      auditLogs: auditLogs.map((d) => d.toClientJSON()),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
