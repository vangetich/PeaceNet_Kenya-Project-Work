'use client';

import { idbClearCollection } from './indexeddb-sync';

/**
 * PeaceNet Kenya — Reusable Cross-Tab Session Synchronization & Cache Purge Framework.
 * Prevents session creep across multiple open tabs and shared devices.
 */

export type SessionSyncEventType =
  | 'LOGOUT'
  | 'LOGIN'
  | 'SESSION_REVOKED'
  | 'SESSION_EXPIRED'
  | 'ROLE_UPDATED';

export interface SessionSyncMessage {
  type: SessionSyncEventType;
  reason?: string;
  timestamp: number;
  senderId: string;
}

const CHANNEL_NAME = 'peacenet-session-sync-v1';
const STORAGE_FALLBACK_KEY = 'peacenet_session_sync_event_v1';
const AUDIT_STORAGE_KEY = 'peacenet_security_audit_log_v1';

const TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

/**
 * Broadcasts a session lifecycle event to all other open tabs of this origin.
 */
export function broadcastSessionEvent(type: SessionSyncEventType, reason?: string): void {
  if (typeof window === 'undefined') return;
  const payload: SessionSyncMessage = {
    type,
    reason,
    timestamp: Date.now(),
    senderId: TAB_ID,
  };

  const ch = getChannel();
  if (ch) {
    try {
      ch.postMessage(payload);
    } catch {
      // Fall through to localStorage event
    }
  }

  try {
    window.localStorage.setItem(STORAGE_FALLBACK_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-mode storage quota errors
  }
}

/**
 * Subscribes to cross-tab session events (ignores events originated by this tab).
 */
export function subscribeSessionEvents(
  handler: (event: SessionSyncMessage) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const ch = getChannel();
  const onChannelMsg = (evt: MessageEvent<SessionSyncMessage>) => {
    const data = evt.data;
    if (data && data.senderId !== TAB_ID) {
      handler(data);
    }
  };

  const onStorage = (evt: StorageEvent) => {
    if (evt.key !== STORAGE_FALLBACK_KEY || !evt.newValue) return;
    try {
      const parsed = JSON.parse(evt.newValue) as SessionSyncMessage;
      if (parsed && parsed.senderId !== TAB_ID) {
        handler(parsed);
      }
    } catch {
      // Ignore malformed payloads
    }
  };

  ch?.addEventListener('message', onChannelMsg);
  window.addEventListener('storage', onStorage);

  return () => {
    ch?.removeEventListener('message', onChannelMsg);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Purges sensitive authenticated caches on sign-out or session revocation while
 * preserving unsynced rural field report drafts in IndexedDB outbox.
 */
export function purgeClientSensitiveCaches(): void {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(AUDIT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }

  // Purge cached staff-only collections from IndexedDB while keeping unsynced rural outbox drafts intact
  void idbClearCollection('audit_logs');
  void idbClearCollection('sms_dispatches');

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'PEACENET_PURGE_AUTH_CACHES',
      });
    }
  } catch {
    // Ignore SW postMessage errors
  }
}
