import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canJoinWorkspaceRoom,
  createSocketAuthMiddleware,
  emitScopedEvent,
  extractSocketToken,
  parseCookieHeader,
  registerSocketSessionRooms,
  revokeUserSockets,
  roleSocketRoom,
  userSocketRoom,
} from './socketSessionRegistry.js';
import { SESSION_ERROR_CODES } from '../config/sessionPolicy.js';

test('parseCookieHeader extracts peacenet_token cleanly alongside other cookies', () => {
  const parsed = parseCookieHeader('theme=dark; peacenet_token=abc.def.ghi; lang=sw');
  assert.equal(parsed.peacenet_token, 'abc.def.ghi');
  assert.equal(parsed.lang, 'sw');
  assert.deepEqual(parseCookieHeader(''), {});
});

test('extractSocketToken prioritizes handshake.auth.token, then Bearer, then cookie', () => {
  assert.equal(
    extractSocketToken({
      auth: { token: 'ephemeral_tok' },
      headers: { authorization: 'Bearer hdr_tok', cookie: 'peacenet_token=cookie_tok' },
    }),
    'ephemeral_tok'
  );
  assert.equal(
    extractSocketToken({
      auth: {},
      headers: { authorization: 'Bearer hdr_tok', cookie: 'peacenet_token=cookie_tok' },
    }),
    'hdr_tok'
  );
  assert.equal(
    extractSocketToken({
      auth: {},
      headers: { cookie: 'peacenet_token=cookie_tok' },
    }),
    'cookie_tok'
  );
  assert.equal(extractSocketToken({ auth: {}, headers: {} }), null);
});

test('createSocketAuthMiddleware allows anonymous visitors and binds verified users', async () => {
  const middleware = createSocketAuthMiddleware({
    verifyToken: async (token) => {
      if (token === 'valid_tok') {
        return {
          ok: true,
          user: { _id: 'user_42', email: 'monitor@peacenetkenya.org', role: 'field_monitor', tokenVersion: 3 },
          sessionMeta: { tokenVersion: 3 },
        };
      }
      return {
        ok: false,
        code: SESSION_ERROR_CODES.REVOKED,
        error: 'Session revoked.',
      };
    },
  });

  // 1. Anonymous visitor
  const anonSocket = { handshake: { auth: {}, headers: {} }, data: {} };
  let anonErr = 'unset';
  await middleware(anonSocket, (err) => {
    anonErr = err;
  });
  assert.equal(anonErr, undefined);
  assert.equal(anonSocket.data.authenticated, false);
  assert.equal(anonSocket.data.role, 'public_visitor');

  // 2. Valid authenticated user
  const authedSocket = { handshake: { auth: { token: 'valid_tok' }, headers: {} }, data: {} };
  let authedErr = 'unset';
  await middleware(authedSocket, (err) => {
    authedErr = err;
  });
  assert.equal(authedErr, undefined);
  assert.equal(authedSocket.data.authenticated, true);
  assert.equal(authedSocket.data.userId, 'user_42');
  assert.equal(authedSocket.data.role, 'field_monitor');
  assert.equal(authedSocket.data.tokenVersion, 3);

  // 3. Revoked token rejected at handshake
  const revokedSocket = { handshake: { auth: { token: 'stale_tok' }, headers: {} }, data: {} };
  let revokedErr = null;
  await middleware(revokedSocket, (err) => {
    revokedErr = err;
  });
  assert.ok(revokedErr instanceof Error);
  assert.equal(revokedErr.data.code, SESSION_ERROR_CODES.REVOKED);
});

test('registerSocketSessionRooms & canJoinWorkspaceRoom enforce authenticated room access', () => {
  const joined = [];
  const authed = {
    data: { authenticated: true, userId: 'u_99', role: 'cso_partner' },
    join: (room) => joined.push(room),
  };
  registerSocketSessionRooms(authed);
  assert.deepEqual(joined, [userSocketRoom('u_99'), roleSocketRoom('cso_partner')]);
  assert.equal(canJoinWorkspaceRoom(authed, 'ws_baringo_01'), true);
  assert.equal(canJoinWorkspaceRoom(authed, '../bad'), false);

  const anon = { data: { authenticated: false, userId: null, role: 'public_visitor' } };
  assert.equal(canJoinWorkspaceRoom(anon, 'ws_baringo_01'), false);
});

test('revokeUserSockets emits session:revoked, leaves rooms, and disconnects all user sockets', async () => {
  const events = [];
  const leftRooms = [];
  let disconnected = 0;

  const mockSocket = {
    data: { role: 'field_monitor' },
    emit: (evt, payload) => events.push({ evt, payload }),
    leave: (room) => leftRooms.push(room),
    disconnect: (close) => {
      assert.equal(close, true);
      disconnected += 1;
    },
  };

  const mockIo = {
    in: (room) => {
      assert.equal(room, 'user:u_target');
      return {
        fetchSockets: async () => [mockSocket],
      };
    },
  };

  const res = await revokeUserSockets(mockIo, 'u_target', {
    code: SESSION_ERROR_CODES.REVOKED,
    reason: 'Role changed by Secretariat Admin.',
    tokenVersion: 4,
  });

  assert.equal(res.disconnectedCount, 1);
  assert.equal(disconnected, 1);
  assert.equal(events.length, 1);
  assert.equal(events[0].evt, 'session:revoked');
  assert.equal(events[0].payload.tokenVersion, 4);
  assert.deepEqual(leftRooms, ['user:u_target', 'role:field_monitor']);
});

test('emitScopedEvent routes restricted and staff events only to permitted rooms', () => {
  const calls = [];
  const mockIo = {
    emit: (evt, payload) => calls.push({ rooms: 'ALL', evt, payload }),
    to: (rooms) => ({
      emit: (evt, payload) => calls.push({ rooms, evt, payload }),
    }),
  };

  emitScopedEvent(mockIo, 'report:created', { id: 'r1' }, { scope: 'restricted', authorId: 'u_7' });
  emitScopedEvent(mockIo, 'sms:dispatched', { id: 's1' }, { scope: 'staff' });
  emitScopedEvent(mockIo, 'report:created', { id: 'r2' }, { scope: 'public' });

  assert.deepEqual(calls[0].rooms, ['role:admin', 'user:u_7']);
  assert.ok(Array.isArray(calls[1].rooms) && calls[1].rooms.includes('role:admin'));
  assert.ok(!calls[1].rooms.includes('role:public_visitor'));
  assert.equal(calls[2].rooms, 'ALL');
});
