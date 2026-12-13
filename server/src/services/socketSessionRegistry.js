import { JWT_COOKIE_NAME, ROLES, verifySessionToken } from '../middleware/auth.js';
import { SESSION_ERROR_CODES } from '../config/sessionPolicy.js';

export const STAFF_SOCKET_ROLES = [
  ROLES.ADMIN,
  ROLES.FIELD_MONITOR,
  ROLES.CSO_PARTNER,
  ROLES.POLICY_RESEARCHER,
];

export function userSocketRoom(userId) {
  return `user:${String(userId)}`;
}

export function roleSocketRoom(role) {
  return `role:${String(role)}`;
}

/**
 * Pure Cookie header parser (no external dependency, safe against malformed values).
 */
export function parseCookieHeader(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader.trim()) {
    return cookies;
  }
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    const rawValue = part.slice(eqIdx + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }
  return cookies;
}

/**
 * Extracts a session or ephemeral socket token from a Socket.io handshake.
 * Priority: handshake.auth.token -> Authorization Bearer header -> peacenet_token cookie.
 */
export function extractSocketToken(handshake) {
  if (!handshake || typeof handshake !== 'object') return null;

  const authToken = handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.trim();
  }

  const authHeader = handshake.headers?.authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookies = parseCookieHeader(handshake.headers?.cookie);
  if (cookies[JWT_COOKIE_NAME]) {
    return cookies[JWT_COOKIE_NAME];
  }

  return null;
}

/**
 * Creates a reusable Socket.io `io.use(...)` middleware bound to PeaceNet's
 * server-side session policy (tokenVersion, idle timeout, absolute timeout).
 *
 * - Unauthenticated public visitors (no token) are allowed in read-only public mode.
 * - Any presented token MUST be valid, unrevoked, and unexpired; stale or revoked
 *   tokens are rejected at handshake with a structured error code.
 */
export function createSocketAuthMiddleware({ verifyToken = verifySessionToken } = {}) {
  return async (socket, next) => {
    try {
      const token = extractSocketToken(socket.handshake);
      if (!token) {
        socket.data = {
          authenticated: false,
          userId: null,
          email: null,
          role: ROLES.PUBLIC_VISITOR,
          tokenVersion: null,
          sessionMeta: null,
        };
        return next();
      }

      const result = await verifyToken(token, {
        touchActivity: false,
        allowSocketToken: true,
      });

      if (!result.ok) {
        const err = new Error(result.error || 'Socket session rejected.');
        err.data = {
          code: result.code || SESSION_ERROR_CODES.INVALID_TOKEN,
        };
        return next(err);
      }

      socket.data = {
        authenticated: true,
        userId: result.user._id.toString(),
        email: result.user.email,
        role: result.user.role,
        tokenVersion: result.user.tokenVersion ?? 1,
        sessionMeta: result.sessionMeta ?? null,
      };
      return next();
    } catch {
      const err = new Error('Socket authentication failed.');
      err.data = { code: SESSION_ERROR_CODES.INVALID_TOKEN };
      return next(err);
    }
  };
}

/**
 * Joins an authenticated socket to its private user and role rooms.
 */
export function registerSocketSessionRooms(socket) {
  if (!socket?.data?.authenticated || !socket.data.userId) return;
  socket.join(userSocketRoom(socket.data.userId));
  if (socket.data.role) {
    socket.join(roleSocketRoom(socket.data.role));
  }
}

/**
 * Validates whether a socket may join a coalition workspace channel.
 */
export function canJoinWorkspaceRoom(socket, workspaceId) {
  if (typeof workspaceId !== 'string' || !/^[a-zA-Z0-9_-]{3,100}$/.test(workspaceId)) {
    return false;
  }
  return Boolean(socket?.data?.authenticated);
}

/**
 * Immediately pushes a `session:revoked` event and forcibly disconnects every live
 * socket belonging to `userId` (called on logout, role change, pass revocation, or delete).
 */
export async function revokeUserSockets(
  io,
  userId,
  {
    code = SESSION_ERROR_CODES.REVOKED,
    reason = 'Your session was revoked. Please sign in again.',
    tokenVersion = null,
  } = {}
) {
  if (!io || !userId) return { disconnectedCount: 0 };

  const room = userSocketRoom(userId);
  const payload = {
    code,
    reason,
    tokenVersion,
    revokedAt: new Date().toISOString(),
  };

  let sockets = [];
  try {
    sockets = await io.in(room).fetchSockets();
  } catch {
    sockets = [];
  }

  for (const sock of sockets) {
    try {
      sock.emit('session:revoked', payload);
      sock.leave(room);
      if (sock.data?.role) {
        sock.leave(roleSocketRoom(sock.data.role));
      }
      sock.disconnect(true);
    } catch {
      // Continue disconnecting remaining sockets even if one already closed
    }
  }

  return { disconnectedCount: sockets.length };
}

/**
 * Emits a real-time event scoped strictly to the permitted audience:
 * - 'public': broadcast to all connected clients
 * - 'staff': only authenticated staff/partner/researcher/admin sockets
 * - 'restricted': only Secretariat Admins and the record's author (e.g., GBV vault)
 */
export function emitScopedEvent(io, eventName, payload, { scope = 'public', authorId = null } = {}) {
  if (!io) return;

  if (scope === 'restricted') {
    const rooms = [roleSocketRoom(ROLES.ADMIN)];
    if (authorId) rooms.push(userSocketRoom(authorId));
    io.to(rooms).emit(eventName, payload);
    return;
  }

  if (scope === 'staff') {
    const rooms = STAFF_SOCKET_ROLES.map(roleSocketRoom);
    io.to(rooms).emit(eventName, payload);
    return;
  }

  io.emit(eventName, payload);
}
