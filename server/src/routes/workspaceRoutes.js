import { Router } from 'express';
import WorkspaceMessage from '../models/WorkspaceMessage.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { STAFF_ROLES } from '../config/rbacPolicy.js';
import { stripMonitorPii } from '../services/piiScrubber.js';

const router = Router();

// Maintain SSE listeners alongside Socket.io rooms for dual-transport reliability
const sseSubscribers = new Map();

function broadcastSse(workspaceId, message) {
  const listeners = sseSubscribers.get(workspaceId);
  if (!listeners) return;
  for (const res of listeners) {
    try {
      res.write(`event: message\ndata: ${JSON.stringify(message)}\n\n`);
    } catch {
      listeners.delete(res);
    }
  }
}

router.get(
  '/:workspaceId/messages',
  authenticate,
  authorize(...STAFF_ROLES),
  async (req, res, next) => {
  try {
    const cleanId = String(req.params.workspaceId || '').trim();
    if (!/^[a-zA-Z0-9_-]{3,100}$/.test(cleanId)) {
      return res.status(400).json({ error: 'Invalid workspace identifier.' });
    }

    const docs = await WorkspaceMessage.find({ workspaceId: cleanId })
      .sort({ createdAt: 1 })
      .limit(120);
    const messages = docs.map((d) => d.toClientJSON());

    const accept = String(req.headers.accept || '');
    const wantStream = req.query.stream === '1' || accept.includes('text/event-stream');

    if (!wantStream) {
      return res.json({ workspaceId: cleanId, messages });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write(`event: snapshot\ndata: ${JSON.stringify({ workspaceId: cleanId, messages })}\n\n`);

    if (!sseSubscribers.has(cleanId)) {
      sseSubscribers.set(cleanId, new Set());
    }
    sseSubscribers.get(cleanId).add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': heartbeat\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      const listeners = sseSubscribers.get(cleanId);
      if (listeners) {
        listeners.delete(res);
        if (listeners.size === 0) sseSubscribers.delete(cleanId);
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:workspaceId/messages',
  authenticate,
  authorize(...STAFF_ROLES),
  async (req, res, next) => {
  try {
    const cleanId = String(req.params.workspaceId || '').trim();
    if (!/^[a-zA-Z0-9_-]{3,100}$/.test(cleanId)) {
      return res.status(400).json({ error: 'Invalid workspace identifier.' });
    }

    const body = req.body || {};
    const senderName = String(body.senderName || req.user?.name || 'Coalition Member')
      .trim()
      .slice(0, 100);
    const senderOrg = String(body.senderOrg || 'PeaceNet Coalition').trim().slice(0, 140);
    const validSectors = ['cbo', 'local_ngo', 'interfaith', 'cso_network', 'policy_research'];
    const senderSector = validSectors.includes(body.senderSector) ? body.senderSector : 'cbo';
    const validTags = ['deescalation_step', 'situation_update', 'logistics', 'accord_draft'];
    const channelTag = validTags.includes(body.channelTag)
      ? body.channelTag
      : 'deescalation_step';
    const cleanText = stripMonitorPii(body.body).sanitizedText.slice(0, 800);
    const clientMessageId =
      typeof body.clientMessageId === 'string' && body.clientMessageId.trim().length > 0
        ? body.clientMessageId.trim().slice(0, 100)
        : undefined;

    if (cleanText.length < 3) {
      return res.status(400).json({ error: 'Message must be at least 3 characters.' });
    }

    if (clientMessageId) {
      const existing = await WorkspaceMessage.findOne({ clientMessageId });
      if (existing) {
        return res.status(200).json({ message: existing.toClientJSON(), deduplicated: true });
      }
    }

    const created = await WorkspaceMessage.create({
      externalId: `wmsg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      clientMessageId,
      workspaceId: cleanId,
      senderName,
      senderOrg,
      senderSector,
      channelTag,
      body: cleanText,
      authorId: req.user ? req.user._id.toString() : 'coalition_member',
    });

    const clientMsg = created.toClientJSON();

    // Broadcast to BOTH Socket.io room and SSE clients
    const io = req.app.get('io');
    if (io) {
      io.to(`workspace:${cleanId}`).emit('workspace:message', clientMsg);
    }
    broadcastSse(cleanId, clientMsg);

    return res.status(201).json({ message: clientMsg, deduplicated: false });
  } catch (err) {
    next(err);
  }
});

export default router;
