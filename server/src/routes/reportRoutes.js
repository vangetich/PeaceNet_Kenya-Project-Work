import { Router } from 'express';
import FieldReport from '../models/FieldReport.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorize, optionalAuth, ROLES } from '../middleware/auth.js';
import {
  canPersistCollisionTasks,
  OPERATIONS_ROLES,
  resolveSafeReportVisibility,
} from '../config/rbacPolicy.js';
import { resolveCountyMeta, stripMonitorPii } from '../services/piiScrubber.js';
import { analyzeReportCollision } from '../services/collisionEngine.js';
import { emitScopedEvent } from '../services/socketSessionRegistry.js';

const router = Router();

async function findReportByAnyId(id) {
  const byExternal = await FieldReport.findOne({ externalId: id });
  if (byExternal) return byExternal;
  if (/^[0-9a-fA-F]{24}$/.test(id)) {
    return FieldReport.findById(id);
  }
  return null;
}

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.user?.role !== ROLES.ADMIN) {
      filter.$or = req.user
        ? [{ visibility: 'public' }, { authorId: req.user._id.toString() }]
        : [{ visibility: 'public' }];
    }
    if (req.query.county) filter.county = String(req.query.county);
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.priority) filter.priority = String(req.query.priority);

    const limit = Math.min(Number(req.query.limit) || 100, 200);
    const docs = await FieldReport.find(filter).sort({ createdAt: -1 }).limit(limit);
    res.json({ reports: docs.map((d) => d.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const titlePii = stripMonitorPii(body.title);
    const summaryPii = stripMonitorPii(body.summary);

    if (titlePii.sanitizedText.length < 4 || summaryPii.sanitizedText.length < 10) {
      return res.status(400).json({
        error: 'Report title (min 4 chars) and summary (min 10 chars) are required.',
      });
    }

    const countyMeta = resolveCountyMeta(body.county || 'Nairobi');
    const lat = typeof body.lat === 'number' ? body.lat : countyMeta.lat;
    const lng = typeof body.lng === 'number' ? body.lng : countyMeta.lng;

    const externalId =
      typeof body.id === 'string' && /^[a-zA-Z0-9_-]{4,100}$/.test(body.id)
        ? body.id
        : `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const actorId = req.user ? req.user._id.toString() : String(body.authorId || 'field_monitor_local');
    const actorName = req.user ? req.user.name : String(body.authorName || 'Field Monitor (PWA)');
    const actorRole = req.user ? req.user.role : ROLES.FIELD_MONITOR;

    const existing = await FieldReport.findOne({ externalId });
    if (existing) {
      return res.status(200).json({ report: existing.toClientJSON(), deduplicated: true });
    }

    const report = await FieldReport.create({
      externalId,
      title: titlePii.sanitizedText.slice(0, 160),
      summary: summaryPii.sanitizedText.slice(0, 1200),
      county: countyMeta.county,
      subCounty: String(body.subCounty || countyMeta.county).trim().slice(0, 64),
      lat,
      lng,
      category: body.category || 'intercommunal_dialogue',
      priority: body.priority || 'elevated',
      channel: body.channel || 'offline_pwa',
      status: 'new',
      authorId: actorId,
      authorName: actorName,
      visibility: resolveSafeReportVisibility(req.user, body.visibility, body.category),
      audioClipId: body.audioClipId || undefined,
      audioUrl: body.audioUrl || undefined,
      audioDurationSec: typeof body.audioDurationSec === 'number' ? body.audioDurationSec : undefined,
      photoUrl: body.photoUrl || undefined,
      photoExifStripped: Boolean(body.photoExifStripped),
      photoStrippedSummary: body.photoStrippedSummary || undefined,
    });

    await AuditLog.create({
      actorId,
      actorRole,
      action: 'field_report_created',
      targetCollection: 'field_reports',
      targetId: externalId,
      county: report.county,
      severity: report.priority === 'urgent' ? 'warning' : 'info',
      summary: `Logged ${report.priority} signal in ${report.county} (${report.subCounty}) via ${report.channel}.`,
      metadata: {
        piiStripped: titlePii.piiWasStripped || summaryPii.piiWasStripped,
        photoExifStripped: report.photoExifStripped,
      },
    });

    const clientReport = report.toClientJSON();
    const analysis = await analyzeReportCollision(clientReport, {
      actorId,
      persistTasks: canPersistCollisionTasks(req.user),
    });

    const io = req.app.get('io');
    const isRestricted = report.visibility === 'restricted' || report.category === 'gbv_security';
    emitScopedEvent(io, 'report:created', clientReport, {
      scope: isRestricted ? 'restricted' : 'public',
      authorId: report.authorId || null,
    });
    if (io && !isRestricted && analysis.collaborationTasks.length > 0) {
      io.emit('tasks:generated', analysis.collaborationTasks);
    }

    return res.status(201).json({
      report: clientReport,
      analysis,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, authorize(...OPERATIONS_ROLES), async (req, res, next) => {
  try {
    const report = await findReportByAnyId(req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Field report not found.' });
    }

    const allowedStatuses = ['new', 'triaged', 'linked_taskforce', 'resolved'];
    if (req.body?.status && allowedStatuses.includes(req.body.status)) {
      report.status = req.body.status;
    }
    if (typeof req.body?.priority === 'string' && ['observe', 'elevated', 'urgent'].includes(req.body.priority)) {
      report.priority = req.body.priority;
    }
    if (typeof req.body?.summary === 'string' && req.body.summary.trim().length >= 10) {
      report.summary = stripMonitorPii(req.body.summary).sanitizedText.slice(0, 1200);
    }

    await report.save();

    await AuditLog.create({
      actorId: req.user ? req.user._id.toString() : 'field_monitor_local',
      actorRole: req.user ? req.user.role : ROLES.FIELD_MONITOR,
      action: 'field_report_status_updated',
      targetCollection: 'field_reports',
      targetId: report.externalId || report._id.toString(),
      county: report.county,
      severity: 'info',
      summary: `Field signal ${report.externalId || report._id} updated to status "${report.status}".`,
    });

    const clientReport = report.toClientJSON();
    const io = req.app.get('io');
    const isRestricted = report.visibility === 'restricted' || report.category === 'gbv_security';
    emitScopedEvent(io, 'report:updated', clientReport, {
      scope: isRestricted ? 'restricted' : 'public',
      authorId: report.authorId || null,
    });

    return res.json({ report: clientReport });
  } catch (err) {
    next(err);
  }
});

router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.ADMIN),
  async (req, res, next) => {
    try {
      const report = await findReportByAnyId(req.params.id);
      if (!report) {
        return res.status(404).json({ error: 'Field report not found.' });
      }
      await report.deleteOne();
      return res.json({ ok: true, deletedId: req.params.id });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
