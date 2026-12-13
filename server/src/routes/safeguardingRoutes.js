import { Router } from 'express';
import GbvVaultRecord from '../models/GbvVaultRecord.js';
import PolicyBrief from '../models/PolicyBrief.js';
import AuditLog from '../models/AuditLog.js';
import FieldReport from '../models/FieldReport.js';
import CollisionLink from '../models/CollisionLink.js';
import CollaborationTask from '../models/CollaborationTask.js';
import InclusiveForum from '../models/InclusiveForum.js';
import SmsDispatch from '../models/SmsDispatch.js';
import { authenticate, authorize, optionalAuth, ROLES } from '../middleware/auth.js';
import {
  canSyncOutboxItem,
  POLICY_BRIEF_ROLES,
  resolveSafeReportVisibility,
  STAFF_ROLES,
} from '../config/rbacPolicy.js';
import { resolveCountyMeta, stripMonitorPii } from '../services/piiScrubber.js';

// =========================================================================
// Trauma-Informed Encrypted GBV Vault (/api/gbv-vault) — Strictly Owner-Only
// =========================================================================
export const gbvVaultRoutes = Router();

gbvVaultRoutes.get('/', authenticate, async (req, res, next) => {
  try {
    const records = await GbvVaultRecord.find({ authorId: req.user._id.toString() })
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ records: records.map((r) => r.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

gbvVaultRoutes.post('/', authenticate, async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.ciphertextBase64 || !body.ivBase64 || !body.county) {
      return res.status(400).json({
        error: 'Encrypted ciphertext, IV, and county are required. Never transmit plaintext GBV notes.',
      });
    }

    const record = await GbvVaultRecord.create({
      externalId: body.id || `gbv_${Date.now().toString(36)}`,
      county: String(body.county).trim().slice(0, 64),
      incidentType: body.incidentType || 'safe_route_harassment',
      anonymous: body.anonymous !== false,
      cryptoMode: body.cryptoMode || 'aes_gcm_256',
      ivBase64: String(body.ivBase64).slice(0, 128),
      ciphertextBase64: String(body.ciphertextBase64).slice(0, 8000),
      authorId: req.user._id.toString(),
    });

    await AuditLog.create({
      actorId: req.user._id.toString(),
      actorRole: req.user.role,
      action: 'gbv_vault_sealed',
      targetCollection: 'gbv_vault_records',
      targetId: record.externalId || record._id.toString(),
      county: record.county,
      severity: 'safeguard',
      summary: `Stored client-encrypted AES-GCM 256 GBV vault record for ${record.county} County.`,
    });

    res.status(201).json({ record: record.toClientJSON() });
  } catch (err) {
    next(err);
  }
});

gbvVaultRoutes.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const deleted = await GbvVaultRecord.findOneAndDelete({
      authorId: req.user._id.toString(),
      $or: [
        { externalId: req.params.id },
        ...(/^[0-9a-fA-F]{24}$/.test(req.params.id) ? [{ _id: req.params.id }] : []),
      ],
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Encrypted vault record not found.' });
    }
    res.json({ ok: true, deletedId: req.params.id });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// Traceable 1+1=3 Policy Briefs (/api/policy-briefs)
// =========================================================================
export const policyBriefRoutes = Router();

policyBriefRoutes.get('/', async (_req, res, next) => {
  try {
    const briefs = await PolicyBrief.find({}).sort({ createdAt: -1 }).limit(50);
    res.json({ briefs: briefs.map((b) => b.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

policyBriefRoutes.post(
  '/',
  authenticate,
  authorize(...POLICY_BRIEF_ROLES),
  async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.title || !body.markdownDocument) {
      return res.status(400).json({ error: 'Policy brief title and markdown document are required.' });
    }
    const brief = await PolicyBrief.create({
      externalId: body.id || `brief_${Date.now().toString(36)}`,
      title: String(body.title).trim().slice(0, 200),
      targetLevel: body.targetLevel || 'County Assembly / Executive',
      targetCounty: String(body.targetCounty || 'Nairobi').trim().slice(0, 64),
      researcherOrg: String(body.researcherOrg || 'PeaceNet Policy Desk').trim().slice(0, 160),
      collisionFormula: body.collisionFormula,
      traceableChains: Array.isArray(body.traceableChains) ? body.traceableChains.slice(0, 20) : [],
      markdownDocument: String(body.markdownDocument).slice(0, 30000),
      status: body.status || 'draft',
      authorId: req.user ? req.user._id.toString() : 'policy_researcher_local',
    });
    res.status(201).json({ brief: brief.toClientJSON() });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// Append-Only Safeguarding Audit Trail (/api/audit-logs)
// =========================================================================
export const auditLogRoutes = Router();

auditLogRoutes.get('/', authenticate, authorize(...STAFF_ROLES), async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 120, 250);
    const docs = await AuditLog.find({}).sort({ timestamp: -1 }).limit(limit);
    res.json({ auditLogs: docs.map((d) => d.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

auditLogRoutes.post('/', authenticate, async (req, res, next) => {
  try {
    const body = req.body || {};
    const summaryClean = stripMonitorPii(body.summary || 'Safeguarding event logged.').sanitizedText;
    const entry = await AuditLog.create({
      externalId: body.id || `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      actorId: req.user._id.toString(),
      actorRole: req.user.role,
      action: String(body.action || 'safeguard_event').slice(0, 64),
      targetCollection: String(body.targetCollection || 'workspace').slice(0, 64),
      targetId: String(body.targetId || 'general').slice(0, 128),
      county: body.county ? String(body.county).slice(0, 64) : undefined,
      severity: ['info', 'safeguard', 'warning'].includes(body.severity) ? body.severity : 'info',
      summary: summaryClean.slice(0, 360),
      metadata: body.metadata && typeof body.metadata === 'object' ? body.metadata : {},
    });
    res.status(201).json({ auditLog: entry.toClientJSON() });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// Offline-First IndexedDB Batch Sync Endpoint (/api/sync/batch)
// =========================================================================
export const syncRoutes = Router();

syncRoutes.post('/batch', optionalAuth, async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 100) : [];
    const results = [];
    const actorId = req.user ? req.user._id.toString() : 'offline_pwa_sync';

    for (const item of items) {
      try {
        const { id, collection, docId, operation, payload = {} } = item;

        if (!canSyncOutboxItem(req.user, collection, operation)) {
          results.push({
            id,
            docId,
            status: 'forbidden',
            error: `Authentication or authorized staff role required to sync ${collection}:${operation}.`,
          });
          continue;
        }

        if (collection === 'field_reports') {
          if (operation === 'create') {
            const meta = resolveCountyMeta(payload.county || 'Nairobi');
            const lat = typeof payload.lat === 'number' ? payload.lat : meta.lat;
            const lng = typeof payload.lng === 'number' ? payload.lng : meta.lng;
            await FieldReport.updateOne(
              { externalId: docId },
              {
                $setOnInsert: {
                  externalId: docId,
                  title: stripMonitorPii(payload.title || 'Offline Field Signal').sanitizedText.slice(0, 160),
                  summary: stripMonitorPii(payload.summary || 'Synced from rural IndexedDB outbox.').sanitizedText.slice(0, 1200),
                  county: meta.county,
                  subCounty: String(payload.subCounty || meta.county).slice(0, 64),
                  lat,
                  lng,
                  location: { type: 'Point', coordinates: [lng, lat] },
                  category: payload.category || 'intercommunal_dialogue',
                  priority: payload.priority || 'elevated',
                  channel: payload.channel || 'offline_pwa',
                  status: payload.status || 'new',
                  authorId: req.user ? req.user._id.toString() : actorId,
                  visibility: resolveSafeReportVisibility(
                    req.user,
                    payload.visibility,
                    payload.category
                  ),
                },
              },
              { upsert: true }
            );
          } else if (operation === 'update' && payload.status) {
            await FieldReport.updateOne({ externalId: docId }, { $set: { status: payload.status } });
          }
        } else if (collection === 'collision_links' && operation === 'create') {
          await CollisionLink.updateOne(
            { externalId: docId },
            {
              $setOnInsert: {
                externalId: docId,
                sourceType: payload.sourceType || 'field_report',
                sourceId: String(payload.sourceId || ''),
                targetType: payload.targetType || 'organization',
                targetId: String(payload.targetId || ''),
                emergentTitle: String(payload.emergentTitle || 'Offline Activated Operation').slice(0, 180),
                emergentType: payload.emergentType || 'rapid_dialogue_taskforce',
                county: String(payload.county || 'Nairobi'),
                synergyScore: Number(payload.synergyScore) || 85,
                rationale: String(payload.rationale || 'Synced from offline PWA.').slice(0, 600),
                status: 'activated',
                createdBy: payload.createdBy || actorId,
              },
            },
            { upsert: true }
          );
        } else if (collection === 'collaboration_tasks' && operation === 'update') {
          const task = await CollaborationTask.findOne({ externalId: docId });
          if (task) {
            if (payload.status) task.status = payload.status;
            if (payload.toggledChecklistId) {
              task.checklist = task.checklist.map((c) =>
                c.id === payload.toggledChecklistId ? { ...c.toObject(), done: !c.done } : c
              );
            }
            await task.save();
          }
        } else if (collection === 'inclusive_forums' && operation === 'update') {
          const forum = await InclusiveForum.findOne({ externalId: docId });
          if (forum && payload.latestVoiceExcerpt) {
            const note = stripMonitorPii(payload.latestVoiceExcerpt).sanitizedText;
            const group = String(payload.speakerGroup || 'Community Member');
            forum.voices.push({ speakerGroup: group, voiceNote: note, authorId: actorId });
            forum.replyCount += 1;
            forum.consensusSummary = `${forum.consensusSummary} Latest (${group}): "${note}"`.slice(0, 600);
            await forum.save();
          }
        } else if (collection === 'sms_dispatches' && operation === 'create') {
          await SmsDispatch.updateOne(
            { externalId: docId },
            {
              $setOnInsert: {
                externalId: docId,
                county: String(payload.county || 'Nairobi'),
                constituency: String(payload.constituency || payload.county || 'Nairobi'),
                urgency: payload.urgency || 'elevated',
                taskforceLabel: String(payload.taskforceLabel || 'County Peace Taskforce'),
                messageBody: stripMonitorPii(payload.messageBody || '').sanitizedText.slice(0, 480),
                piiStripped: true,
                senderRole: req.user.role,
                senderAlias: payload.senderAlias || 'MON-SYNC',
                channel: 'africastalking_sandbox',
                segmentCount: 1,
                estimatedCostKes: Number(payload.recipientCount || 1) * 0.8,
                recipientCount: Number(payload.recipientCount) || 1,
                receipts: [],
                authorId: actorId,
              },
            },
            { upsert: true }
          );
        }

        results.push({ id, docId, status: 'synced' });
      } catch (itemErr) {
        results.push({
          id: item.id,
          docId: item.docId,
          status: 'error',
          error: itemErr instanceof Error ? itemErr.message : 'Sync failed',
        });
      }
    }

    const syncedCount = results.filter((r) => r.status === 'synced').length;
    if (syncedCount > 0) {
      await AuditLog.create({
        actorId,
        actorRole: req.user ? req.user.role : ROLES.FIELD_MONITOR,
        action: 'offline_sync_flushed',
        targetCollection: 'sync_outbox',
        targetId: `sync_${Date.now().toString(36)}`,
        severity: 'info',
        summary: `Synchronized ${syncedCount} offline IndexedDB record(s) into MongoDB.`,
        metadata: { syncedCount },
      });
    }

    res.json({
      syncedAt: new Date().toISOString(),
      syncedCount,
      results,
    });
  } catch (err) {
    next(err);
  }
});
