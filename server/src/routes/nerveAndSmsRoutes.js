import crypto from 'node:crypto';
import { Router } from 'express';
import NerveCentreAlert from '../models/NerveCentreAlert.js';
import SmsDispatch from '../models/SmsDispatch.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorize, optionalAuth, ROLES } from '../middleware/auth.js';
import {
  OPERATIONS_ROLES,
  SMS_DISPATCH_ROLES,
  STAFF_ROLES,
} from '../config/rbacPolicy.js';
import { emitScopedEvent } from '../services/socketSessionRegistry.js';
import {
  buildSandboxSmsReceipts,
  computeSmsSegmentCount,
  maskKenyaMsisdn,
  maskSenderAlias,
  parseRecipientsList,
  parseSmsWebhookPayload,
  stripMonitorPii,
} from '../services/piiScrubber.js';

function verifyWebhookSecretIfConfigured(req) {
  const configuredSecret = process.env.AFRICASTALKING_WEBHOOK_SECRET?.trim();
  if (!configuredSecret) return true;
  const provided =
    req.headers['x-peacenet-webhook-secret'] ||
    req.headers['x-at-webhook-secret'] ||
    '';
  if (!provided) return false;
  const expectedBuf = Buffer.from(configuredSecret, 'utf8');
  const providedBuf = Buffer.from(String(provided), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

// =========================================================================
// Nerve Centre Alerts API (/api/nerve-centre)
// =========================================================================
export const nerveCentreRoutes = Router();

nerveCentreRoutes.get('/alerts', optionalAuth, async (req, res, next) => {
  try {
    const query =
      req.user?.role === ROLES.ADMIN
        ? {}
        : req.user
          ? {
              $or: [
                { visibility: 'public', category: { $ne: 'gbv_security' } },
                { authorId: req.user._id.toString() },
              ],
            }
          : { visibility: 'public', category: { $ne: 'gbv_security' } };

    if (req.query.county) query.county = String(req.query.county);
    if (req.query.verificationStatus) {
      query.verificationStatus = String(req.query.verificationStatus);
    }

    const alerts = await NerveCentreAlert.find(query).sort({ createdAt: -1 }).limit(120);
    res.json({ alerts: alerts.map((a) => a.toClientJSON()) });
  } catch (err) {
    next(err);
  }
});

nerveCentreRoutes.patch(
  '/alerts/:id/verify',
  authenticate,
  authorize(...OPERATIONS_ROLES),
  async (req, res, next) => {
  try {
    const alert =
      (await NerveCentreAlert.findOne({ externalId: req.params.id })) ||
      (/^[0-9a-fA-F]{24}$/.test(req.params.id)
        ? await NerveCentreAlert.findById(req.params.id)
        : null);

    if (!alert) {
      return res.status(404).json({ error: 'Nerve Centre alert not found.' });
    }

    const validStatuses = [
      'pending_verification',
      'cross_checked',
      'verified',
      'resolved_deescalation',
    ];
    const nextStatus = String(req.body?.verificationStatus || '');
    if (!validStatuses.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid verification status.' });
    }

    alert.verificationStatus = nextStatus;
    if (typeof req.body?.verificationNotes === 'string') {
      alert.verificationNotes = stripMonitorPii(req.body.verificationNotes).sanitizedText.slice(0, 400);
    }
    alert.verifiedBy = req.user ? req.user.name : 'PeaceNet Verifier';
    await alert.save();

    await AuditLog.create({
      actorId: req.user ? req.user._id.toString() : 'verifier_local',
      actorRole: req.user ? req.user.role : ROLES.FIELD_MONITOR,
      action: 'nerve_alert_verified',
      targetCollection: 'nerve_centre_alerts',
      targetId: alert.externalId || alert._id.toString(),
      county: alert.county,
      severity: 'info',
      summary: `Nerve Centre alert in ${alert.county} transitioned to "${nextStatus}".`,
    });

    const clientAlert = alert.toClientJSON();
    const io = req.app.get('io');
    const isRestricted = alert.visibility === 'restricted' || alert.category === 'gbv_security';
    emitScopedEvent(io, 'nerve:alert_updated', clientAlert, {
      scope: isRestricted ? 'restricted' : 'public',
      authorId: alert.authorId || null,
    });

    res.json({ alert: clientAlert });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// Africa's Talking Inbound SMS/USSD Webhook (/api/webhooks/sms)
// =========================================================================
export const smsWebhookRoutes = Router();

smsWebhookRoutes.get('/', async (_req, res, next) => {
  try {
    const count = await NerveCentreAlert.estimatedDocumentCount();
    res.json({
      service: 'PeaceNet Kenya — Nerve Centre Multi-Channel SMS/USSD Webhook (MongoDB)',
      compatibleGateways: ["Africa's Talking SMS", "Africa's Talking USSD", 'Offline PWA Sync'],
      acceptedContentTypes: ['application/x-www-form-urlencoded', 'application/json'],
      webhookProtection: process.env.AFRICASTALKING_WEBHOOK_SECRET
        ? 'shared_secret_enforced'
        : 'dev_simulator_open',
      persistedAlertsCount: count,
      categories: ['tension', 'rumour', 'displacement', 'peace_milestone', 'gbv_security'],
      urgencies: ['observe', 'elevated', 'urgent'],
    });
  } catch (err) {
    next(err);
  }
});

smsWebhookRoutes.post('/', optionalAuth, async (req, res, next) => {
  try {
    if (!verifyWebhookSecretIfConfigured(req)) {
      return res.status(401).json({ error: 'Unauthorized SMS gateway webhook signature.' });
    }

    const parsed = parseSmsWebhookPayload(req.body || {});
    if (!parsed.valid || !parsed.alertData) {
      return res.status(400).json({
        error: 'SMS/USSD field report validation failed.',
        details: parsed.errors,
      });
    }

    const saved = await NerveCentreAlert.create({
      ...parsed.alertData,
      authorId: req.user ? req.user._id.toString() : 'sms_gateway',
    });

    await AuditLog.create({
      actorId: req.user ? req.user._id.toString() : 'sms_gateway',
      actorRole: req.user ? req.user.role : ROLES.FIELD_MONITOR,
      action: 'sms_webhook_ingested',
      targetCollection: 'nerve_centre_alerts',
      targetId: saved.externalId || saved._id.toString(),
      county: saved.county,
      severity: saved.category === 'gbv_security' ? 'safeguard' : 'info',
      summary: `Ingested ${saved.channel} alert in ${saved.county} (${saved.constituency}); ${saved.piiRedactionSummary}`,
    });

    const clientAlert = saved.toClientJSON();
    const io = req.app.get('io');
    const isRestricted = saved.visibility === 'restricted' || saved.category === 'gbv_security';
    emitScopedEvent(io, 'nerve:alert', clientAlert, {
      scope: isRestricted ? 'restricted' : 'public',
      authorId: saved.authorId || null,
    });

    const accept = String(req.headers.accept || '').toLowerCase();
    if (saved.channel === 'ussd_gateway' && accept.includes('text/plain')) {
      return res.status(200).type('text/plain').send(parsed.africasTalkingAck);
    }

    return res.status(200).json({
      status: 'ingested',
      ack: parsed.africasTalkingAck,
      alert: clientAlert,
    });
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// Outbound Emergency SMS Dispatch (/api/sms)
// =========================================================================
export const smsDispatchRoutes = Router();

const ALLOWED_DISPATCH_ROLES = new Set(SMS_DISPATCH_ROLES);

function mapAtStatus(rawStatus, code) {
  const s = String(rawStatus || '').toLowerCase();
  if (s.includes('success') || code === 101 || code === 100) return 'Delivered';
  if (s.includes('sent')) return 'Sent';
  if (s.includes('buffered')) return 'Buffered';
  if (code && code >= 400) return 'Failed';
  return 'Sent';
}

smsDispatchRoutes.get(
  '/dispatch',
  authenticate,
  authorize(...STAFF_ROLES),
  async (req, res, next) => {
    try {
      const configured = Boolean(
        process.env.AFRICASTALKING_API_KEY && process.env.AFRICASTALKING_USERNAME
      );
      const envMode =
        process.env.AFRICASTALKING_ENVIRONMENT === 'production' ? 'production' : 'sandbox';

      const history = await SmsDispatch.find({}).sort({ dispatchedAt: -1 }).limit(50);

      res.json({
        gateway: "Africa's Talking Messaging v1 (MongoDB Persisted)",
        configured,
        environment: envMode,
        senderIdConfigured: Boolean(process.env.AFRICASTALKING_SENDER_ID),
        dispatches: history.map((d) => d.toClientJSON()),
      });
    } catch (err) {
      next(err);
    }
  }
);

smsDispatchRoutes.post('/dispatch', authenticate, async (req, res, next) => {
  try {
    const raw = req.body || {};
    // Always enforce the server-verified JWT user role — never trust client-supplied req.body.role
    const effectiveRole = req.user.role;

    if (!ALLOWED_DISPATCH_ROLES.has(effectiveRole)) {
      await AuditLog.create({
        actorId: req.user._id.toString(),
        actorRole: effectiveRole,
        action: 'rbac_access_denied',
        targetCollection: 'sms_dispatches',
        targetId: 'outbound_sms',
        county: String(raw.county || 'Kenya'),
        severity: 'warning',
        summary: `RBAC Denial: Role "${effectiveRole}" attempted to broadcast outbound emergency SMS.`,
      });
      return res.status(403).json({
        error: `RBAC Denial: Role "${effectiveRole}" cannot broadcast emergency SMS alerts. Only Field Monitors, CSO Partners, and Admins are authorized.`,
      });
    }

    const county = String(raw.county || '').trim().slice(0, 64);
    const constituency = String(raw.constituency || county).trim().slice(0, 64);
    const urgency = ['observe', 'elevated', 'urgent'].includes(raw.urgency)
      ? raw.urgency
      : 'elevated';
    const rawMessage = String(raw.message || '').trim();
    const { valid: recipients, invalid } = parseRecipientsList(raw.recipientsInput || '');

    if (!county || rawMessage.length < 12 || rawMessage.length > 480) {
      return res.status(400).json({
        error: 'County and an alert message between 12 and 480 characters are required.',
      });
    }
    if (recipients.length === 0 || recipients.length > 50) {
      return res.status(400).json({
        error: 'Provide between 1 and 50 valid Kenyan phone numbers (+2547..., 07..., or 01...).',
        details: invalid.length ? [`Invalid numbers: ${invalid.join(', ')}`] : undefined,
      });
    }

    const pii = stripMonitorPii(rawMessage);
    const sanitizedMessage = pii.sanitizedText;
    const segmentCount = computeSmsSegmentCount(sanitizedMessage);
    const nowIso = new Date().toISOString();
    const taskforceLabel = String(raw.taskforceLabel || `${county} Peace Taskforce`).slice(0, 160);

    const apiKey = process.env.AFRICASTALKING_API_KEY?.trim();
    const username = process.env.AFRICASTALKING_USERNAME?.trim();
    const senderShortcode = process.env.AFRICASTALKING_SENDER_ID?.trim();
    const atEnv =
      process.env.AFRICASTALKING_ENVIRONMENT === 'production' ? 'production' : 'sandbox';

    let channel = 'africastalking_sandbox';
    let receipts = [];
    let gatewayNote =
      "Dispatched in Africa's Talking sandbox mode & persisted to MongoDB (configure AFRICASTALKING_API_KEY in server/.env for live Kenyan carrier delivery).";

    if (apiKey && username) {
      const endpoint =
        atEnv === 'production'
          ? 'https://api.africastalking.com/version1/messaging'
          : 'https://api.sandbox.africastalking.com/version1/messaging';

      const form = new URLSearchParams();
      form.set('username', username);
      form.set('to', recipients.join(','));
      form.set('message', sanitizedMessage);
      if (senderShortcode) form.set('from', senderShortcode);

      const atRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          apiKey,
        },
        body: form.toString(),
      });

      if (!atRes.ok) {
        const errBody = await atRes.text();
        return res.status(502).json({
          error: `Africa's Talking gateway returned HTTP ${atRes.status}: ${errBody.slice(0, 180)}`,
        });
      }

      const data = await atRes.json();
      const atRecipients = data?.SMSMessageData?.Recipients || [];
      receipts = atRecipients.map((r, idx) => ({
        recipientMasked: maskKenyaMsisdn(r.number || recipients[idx] || ''),
        status: mapAtStatus(r.status, r.statusCode),
        statusCode: r.statusCode || 101,
        costKes: r.cost || 'KES 0.80',
        messageId: r.messageId || `AT_${Date.now().toString(36)}_${idx}`,
        deliveredAt: nowIso,
      }));
      channel = 'africastalking_live';
      gatewayNote = data?.SMSMessageData?.Message || 'Live Africa’s Talking dispatch accepted.';
    } else {
      receipts = buildSandboxSmsReceipts(recipients, segmentCount, nowIso, false);
    }

    const externalId = `sms_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const actorId = req.user ? req.user._id.toString() : String(raw.senderId || effectiveRole);

    const saved = await SmsDispatch.create({
      externalId,
      county,
      constituency,
      urgency,
      taskforceLabel,
      messageBody: sanitizedMessage,
      piiStripped: true,
      senderRole: effectiveRole,
      senderAlias: maskSenderAlias(actorId),
      channel,
      segmentCount,
      estimatedCostKes: Number((recipients.length * segmentCount * 0.8).toFixed(2)),
      recipientCount: recipients.length,
      receipts,
      authorId: actorId,
      dispatchedAt: new Date(nowIso),
    });

    await AuditLog.create({
      actorId,
      actorRole: effectiveRole,
      action: 'sms_emergency_dispatched',
      targetCollection: 'sms_dispatches',
      targetId: externalId,
      county,
      severity: urgency === 'urgent' ? 'warning' : 'info',
      summary: `Dispatched ${urgency} SMS to ${recipients.length} recipient(s) in ${county} via ${channel}.`,
      metadata: { recipientCount: recipients.length, piiWasStripped: pii.piiWasStripped },
    });

    const clientDispatch = saved.toClientJSON();
    const io = req.app.get('io');
    emitScopedEvent(io, 'sms:dispatched', clientDispatch, { scope: 'staff' });

    return res.status(201).json({
      dispatch: clientDispatch,
      gatewayNote,
      piiWasStripped: pii.piiWasStripped,
    });
  } catch (err) {
    next(err);
  }
});
