import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import dotenv from 'dotenv';

import { connectDB, getDbStatus } from './config/db.js';
import { autoSeedIfEmpty } from './seed.js';
import authRoutes from './routes/authRoutes.js';
import bootstrapRoutes from './routes/bootstrapRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import {
  collisionRoutes,
  eventRoutes,
  forumRoutes,
  metricRoutes,
  organizationRoutes,
  projectRoutes,
  taskRoutes,
} from './routes/coreEntityRoutes.js';
import {
  nerveCentreRoutes,
  smsDispatchRoutes,
  smsWebhookRoutes,
} from './routes/nerveAndSmsRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import {
  auditLogRoutes,
  gbvVaultRoutes,
  policyBriefRoutes,
  syncRoutes,
} from './routes/safeguardingRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import {
  canJoinWorkspaceRoom,
  createSocketAuthMiddleware,
  registerSocketSessionRooms,
} from './services/socketSessionRegistry.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1); // Required behind Render's TLS reverse proxy for rate-limit & secure cookies
const server = http.createServer(app);

function normalizeOrigin(raw) {
  const trimmed = String(raw || '').trim().replace(/\/$/, '');
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed.includes('localhost') || trimmed.startsWith('127.')
    ? `http://${trimmed}`
    : `https://${trimmed}`;
}

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

app.set('io', io);

// Security & request parsing middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.includes(origin)) {
        return cb(null, true);
      }
      return cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '256kb' }));
app.use(cookieParser());
app.use(
  '/api/',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// Health & MongoDB readiness check
app.get('/api/health', (_req, res) => {
  const db = getDbStatus();
  res.status(db.connected ? 200 : 503).json({
    status: db.connected ? 'ok' : 'degraded',
    organization: 'PeaceNet Kenya (Peace and Development Network Trust)',
    stack: 'Hybrid MERN (MongoDB Atlas + Express + Socket.io + Next.js)',
    nodeVersion: process.version,
    database: db,
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/bootstrap', bootstrapRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/forums', forumRoutes);
app.use('/api/metrics', metricRoutes);
app.use('/api/collisions', collisionRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/nerve-centre', nerveCentreRoutes);
app.use('/api/webhooks/sms', smsWebhookRoutes);
app.use('/api/sms', smsDispatchRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/gbv-vault', gbvVaultRoutes);
app.use('/api/policy-briefs', policyBriefRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/admin', adminRoutes);

// 404 & Error Handlers
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'PeaceNet API endpoint not found.' });
});

app.use((err, _req, res, _next) => {
  console.error('[PeaceNet Server Error]', err);
  const status = err.status || (err.name === 'ValidationError' ? 400 : 500);
  res.status(status).json({
    error: err.message || 'Internal server error.',
  });
});

// Socket.io Real-Time Channels (Session-Bound Handshake, Coalition Workspaces & Observatory)
io.use(createSocketAuthMiddleware());

io.on('connection', (socket) => {
  registerSocketSessionRooms(socket);

  socket.on('workspace:join', (workspaceId) => {
    if (canJoinWorkspaceRoom(socket, workspaceId)) {
      socket.join(`workspace:${workspaceId}`);
    } else {
      socket.emit('workspace:denied', {
        workspaceId,
        error: 'Authentication required to join private coalition workspaces.',
      });
    }
  });

  socket.on('workspace:leave', (workspaceId) => {
    if (typeof workspaceId === 'string') {
      socket.leave(`workspace:${workspaceId}`);
    }
  });
});

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await connectDB();

  if (process.env.AUTO_SEED_IF_EMPTY !== 'false') {
    await autoSeedIfEmpty();
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[PeaceNet MERN Server] Listening on http://0.0.0.0:${PORT}`);
    console.log(`[PeaceNet MERN Server] Allowed client origin(s): ${allowedOrigins.join(', ')}`);
  });
}

start().catch((err) => {
  console.error('[PeaceNet MERN Server] Startup failed:', err.message);
  process.exit(1);
});

export { app, io, server };
