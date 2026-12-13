import { Router } from 'express';
import Organization from '../models/Organization.js';
import PeaceMapEvent from '../models/PeaceMapEvent.js';
import CoalitionProject from '../models/CoalitionProject.js';
import InclusiveForum from '../models/InclusiveForum.js';
import SustainabilityMetric from '../models/SustainabilityMetric.js';
import CollisionLink from '../models/CollisionLink.js';
import CollaborationTask from '../models/CollaborationTask.js';
import FieldReport from '../models/FieldReport.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorize, optionalAuth, ROLES } from '../middleware/auth.js';
import { canPersistCollisionTasks, OPERATIONS_ROLES } from '../config/rbacPolicy.js';
import { resolveCountyMeta, stripMonitorPii } from '../services/piiScrubber.js';
import {
  analyzeReportCollision,
  PEACE_OPS_ENGINE_VERSION,
} from '../services/collisionEngine.js';

// =========================================================================
// Organizations (with MongoDB 2dsphere geospatial proximity search)
// =========================================================================
export const organizationRoutes = Router();

organizationRoutes.get('/', async (req, res, next) => {
  try {
    const { county, region, orgType, lat, lng, radiusKm } = req.query;
    const filter = { visibility: 'public' };
    if (county) filter.county = String(county);
    if (region) filter.region = String(region);
    if (orgType) filter.orgType = String(orgType);

    if (lat !== undefined && lng !== undefined) {
      const maxMeters = Math.min(Math.max(Number(radiusKm) || 150, 5), 1000) * 1000;
      filter.location = {
        $near: {
          $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
          $maxDistance: maxMeters,
        },
      };
    }

    const docs = await Organization.find(filter).limit(100);
    res.json({ organizations: docs.map((d) => d.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

organizationRoutes.post(
  '/',
  authenticate,
  authorize(ROLES.CSO_PARTNER, ROLES.ADMIN),
  async (req, res, next) => {
    try {
      const body = req.body || {};
      const meta = resolveCountyMeta(body.county || 'Nairobi');
      const org = await Organization.create({
        externalId: `org_${Date.now().toString(36)}`,
        name: String(body.name || '').trim().slice(0, 140),
        orgType: body.orgType || 'cbo',
        county: meta.county,
        region: body.region || meta.region,
        lat: typeof body.lat === 'number' ? body.lat : meta.lat,
        lng: typeof body.lng === 'number' ? body.lng : meta.lng,
        focusAreas: Array.isArray(body.focusAreas) ? body.focusAreas.slice(0, 8) : [],
        verified: req.user.role === ROLES.ADMIN,
        memberCount: Number(body.memberCount) || 25,
        ownerId: req.user._id.toString(),
      });
      res.status(201).json({ organization: org.toClientJSON() });
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================================
// Peace Map Events
// =========================================================================
export const eventRoutes = Router();

eventRoutes.get('/', async (_req, res, next) => {
  try {
    const docs = await PeaceMapEvent.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(100);
    res.json({ events: docs.map((d) => d.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

eventRoutes.post('/', authenticate, authorize(...OPERATIONS_ROLES), async (req, res, next) => {
  try {
    const body = req.body || {};
    const meta = resolveCountyMeta(body.county || 'Nairobi');
    const ev = await PeaceMapEvent.create({
      externalId: body.id || `evt_${Date.now().toString(36)}`,
      title: String(body.title || '').trim().slice(0, 160),
      eventType: body.eventType || 'dialogue_session',
      county: meta.county,
      lat: typeof body.lat === 'number' ? body.lat : meta.lat,
      lng: typeof body.lng === 'number' ? body.lng : meta.lng,
      status: body.status || 'active',
      linkedReportId: body.linkedReportId || undefined,
      participantsCount: Number(body.participantsCount) || 30,
      emergentOutcome: String(body.emergentOutcome || 'Community dialogue convened.').slice(0, 500),
      authorId: req.user ? req.user._id.toString() : 'peacenet_partner',
    });
    res.status(201).json({ event: ev.toClientJSON() });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// Coalition Projects
// =========================================================================
export const projectRoutes = Router();

projectRoutes.get('/', async (_req, res, next) => {
  try {
    const docs = await CoalitionProject.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(100);
    res.json({ projects: docs.map((d) => d.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

projectRoutes.post(
  '/',
  authenticate,
  authorize(ROLES.CSO_PARTNER, ROLES.ADMIN),
  async (req, res, next) => {
    try {
      const body = req.body || {};
      const project = await CoalitionProject.create({
        externalId: `proj_${Date.now().toString(36)}`,
        title: String(body.title || '').trim().slice(0, 160),
        description: String(body.description || '').trim().slice(0, 1000),
        county: String(body.county || 'Nairobi').trim(),
        leadOrgId: String(body.leadOrgId || 'org_nairobi_urban_peace'),
        partnerOrgIds: Array.isArray(body.partnerOrgIds) ? body.partnerOrgIds.slice(0, 10) : [],
        status: body.status || 'proposed',
        beneficiaries: Number(body.beneficiaries) || 0,
        sdgTags: Array.isArray(body.sdgTags) ? body.sdgTags.slice(0, 6) : ['SDG 16 Peace'],
        authorId: req.user._id.toString(),
      });
      res.status(201).json({ project: project.toClientJSON() });
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================================
// Inclusive Forums & Community Voices
// =========================================================================
export const forumRoutes = Router();

forumRoutes.get('/', async (_req, res, next) => {
  try {
    const docs = await InclusiveForum.find({ visibility: 'public' }).sort({ updatedAt: -1 }).limit(60);
    res.json({ forums: docs.map((d) => d.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

forumRoutes.post('/:id/voices', optionalAuth, async (req, res, next) => {
  try {
    const forum =
      (await InclusiveForum.findOne({ externalId: req.params.id })) ||
      (/^[0-9a-fA-F]{24}$/.test(req.params.id) ? await InclusiveForum.findById(req.params.id) : null);

    if (!forum) {
      return res.status(404).json({ error: 'Inclusive forum not found.' });
    }

    const cleanedNote = stripMonitorPii(req.body?.voiceNote).sanitizedText.slice(0, 280);
    const speakerGroup = String(req.body?.speakerGroup || 'Community Delegate').trim().slice(0, 80);

    if (cleanedNote.length < 6) {
      return res.status(400).json({ error: 'Community voice note must be at least 6 characters.' });
    }

    forum.voices.push({
      speakerGroup,
      voiceNote: cleanedNote,
      authorId: req.user ? req.user._id.toString() : 'community_delegate',
    });
    forum.replyCount += 1;
    forum.consensusSummary = `${forum.consensusSummary} Latest (${speakerGroup}): "${cleanedNote}"`.slice(0, 600);
    await forum.save();

    const clientForum = forum.toClientJSON();
    const io = req.app.get('io');
    if (io) io.emit('forum:updated', clientForum);

    res.status(201).json({ forum: clientForum });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// Sustainability Metrics
// =========================================================================
export const metricRoutes = Router();

metricRoutes.get('/', async (_req, res, next) => {
  try {
    const docs = await SustainabilityMetric.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(80);
    res.json({ metrics: docs.map((d) => d.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

metricRoutes.post(
  '/',
  authenticate,
  authorize(ROLES.POLICY_RESEARCHER, ROLES.CSO_PARTNER, ROLES.ADMIN),
  async (req, res, next) => {
    try {
      const body = req.body || {};
      const metric = await SustainabilityMetric.create({
        externalId: `met_${Date.now().toString(36)}`,
        county: String(body.county || 'Nairobi').trim(),
        period: String(body.period || '2026 Q4').trim(),
        indicator: String(body.indicator || '').trim().slice(0, 160),
        category: body.category || 'cohesion',
        value: Number(body.value) || 0,
        baseline: Number(body.baseline) || 0,
        target: Number(body.target) || 100,
        unit: String(body.unit || '%').trim(),
        authorId: req.user._id.toString(),
      });
      res.status(201).json({ metric: metric.toClientJSON() });
    } catch (err) {
      next(err);
    }
  }
);

// =========================================================================
// 1+1=3 Collision Engine & Activations
// =========================================================================
export const collisionRoutes = Router();

collisionRoutes.get('/', async (_req, res, next) => {
  try {
    const links = await CollisionLink.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(100);
    res.json({ collisions: links.map((l) => l.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

collisionRoutes.get('/analyze', async (_req, res, next) => {
  try {
    const openReports = await FieldReport.find({ status: { $ne: 'resolved' }, visibility: 'public' })
      .sort({ createdAt: -1 })
      .limit(15);

    const analyses = await Promise.all(
      openReports.map((r) => analyzeReportCollision(r.toClientJSON(), { persistTasks: false }))
    );

    res.json({
      service: 'PeaceNet Kenya — Peace Service Operations Backend Engine (MongoDB)',
      engineVersion: PEACE_OPS_ENGINE_VERSION,
      openReportsAnalyzed: analyses.length,
      generatedTasksCount: analyses.reduce((sum, a) => sum + a.collaborationTasks.length, 0),
      analyses,
    });
  } catch (err) {
    next(err);
  }
});

collisionRoutes.post('/analyze', optionalAuth, async (req, res, next) => {
  try {
    const report = req.body?.report;
    if (!report || typeof report !== 'object' || !report.county) {
      return res.status(400).json({ error: 'Valid field report object with county is required.' });
    }

    const persistTasks = canPersistCollisionTasks(req.user);
    const result = await analyzeReportCollision(report, {
      maxDistanceKm: req.body?.maxDistanceKm,
      actorId: req.user ? req.user._id.toString() : 'collision_engine',
      persistTasks,
    });

    const io = req.app.get('io');
    if (io && persistTasks && result.collaborationTasks.length > 0) {
      io.emit('tasks:generated', result.collaborationTasks);
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
});

collisionRoutes.post(
  '/activate',
  authenticate,
  authorize(...OPERATIONS_ROLES),
  async (req, res, next) => {
  try {
    const body = req.body || {};
    const actorId = req.user ? req.user._id.toString() : 'peacenet_partner';
    const linkId = body.id || `col_${Date.now().toString(36)}`;

    const link = await CollisionLink.create({
      externalId: linkId,
      sourceType: body.sourceType || 'field_report',
      sourceId: String(body.sourceId || ''),
      targetType: body.targetType || 'organization',
      targetId: String(body.targetId || ''),
      emergentTitle: String(body.emergentTitle || 'Rapid Dialogue Taskforce').slice(0, 180),
      emergentType: body.emergentType || 'rapid_dialogue_taskforce',
      county: String(body.county || 'Nairobi'),
      synergyScore: Number(body.synergyScore) || 85,
      rationale: String(body.rationale || '1+1=3 collision activated via PeaceNet backend.').slice(0, 600),
      status: 'activated',
      createdBy: actorId,
    });

    const meta = resolveCountyMeta(link.county);
    const event = await PeaceMapEvent.create({
      externalId: `evt_${Date.now().toString(36)}`,
      title: link.emergentTitle.slice(0, 160),
      eventType:
        link.emergentType === 'shared_resource_corridor'
          ? 'resource_sharing'
          : 'dialogue_session',
      county: link.county,
      lat: typeof body.lat === 'number' ? body.lat : meta.lat,
      lng: typeof body.lng === 'number' ? body.lng : meta.lng,
      status: 'active',
      linkedReportId: link.sourceId || undefined,
      participantsCount: 45,
      emergentOutcome: link.rationale.slice(0, 500),
      authorId: actorId,
    });

    if (link.sourceType === 'field_report' && link.sourceId) {
      await FieldReport.updateOne(
        { $or: [{ externalId: link.sourceId }, ...( /^[0-9a-fA-F]{24}$/.test(link.sourceId) ? [{ _id: link.sourceId }] : [] )] },
        { $set: { status: 'linked_taskforce' } }
      );
    }

    await AuditLog.create({
      actorId,
      actorRole: req.user ? req.user.role : ROLES.CSO_PARTNER,
      action: 'collision_activated',
      targetCollection: 'collision_links',
      targetId: linkId,
      county: link.county,
      severity: 'info',
      summary: `Activated 1+1=3 Peace Service Operation "${link.emergentTitle}" in ${link.county} County.`,
    });

    const payload = {
      collision: link.toClientJSON(),
      event: event.toClientJSON(),
    };

    const io = req.app.get('io');
    if (io) io.emit('collision:activated', payload);

    res.status(201).json(payload);
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// Collaboration Tasks (Status + Checklist Toggles)
// =========================================================================
export const taskRoutes = Router();

taskRoutes.get('/', async (_req, res, next) => {
  try {
    const docs = await CollaborationTask.find({ visibility: 'public' }).sort({ createdAt: -1 }).limit(100);
    res.json({ tasks: docs.map((d) => d.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

taskRoutes.patch('/:id', authenticate, authorize(...OPERATIONS_ROLES), async (req, res, next) => {
  try {
    const task =
      (await CollaborationTask.findOne({ externalId: req.params.id })) ||
      (/^[0-9a-fA-F]{24}$/.test(req.params.id) ? await CollaborationTask.findById(req.params.id) : null);

    if (!task) {
      return res.status(404).json({ error: 'Collaboration task not found.' });
    }

    if (
      typeof req.body?.status === 'string' &&
      ['proposed', 'assigned', 'in_progress', 'completed'].includes(req.body.status)
    ) {
      task.status = req.body.status;
    }

    if (typeof req.body?.toggledChecklistId === 'string') {
      task.checklist = task.checklist.map((item) =>
        item.id === req.body.toggledChecklistId ? { ...item.toObject(), done: !item.done } : item
      );
    } else if (Array.isArray(req.body?.checklist)) {
      task.checklist = req.body.checklist;
    }

    await task.save();

    await AuditLog.create({
      actorId: req.user ? req.user._id.toString() : 'cso_partner_local',
      actorRole: req.user ? req.user.role : ROLES.CSO_PARTNER,
      action: 'coalition_task_updated',
      targetCollection: 'collaboration_tasks',
      targetId: task.externalId || task._id.toString(),
      county: task.county,
      severity: 'info',
      summary: `Coalition task ${task.externalId || task._id} updated to "${task.status}".`,
    });

    const clientTask = task.toClientJSON();
    const io = req.app.get('io');
    if (io) io.emit('task:updated', clientTask);

    res.json({ task: clientTask });
  } catch (err) {
    next(err);
  }
});
