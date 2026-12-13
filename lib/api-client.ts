'use client';

import { io, type Socket } from 'socket.io-client';
import type { EffectiveBackendAccess } from './backend-roles';
import type { LanguageCode, UserRole } from './types';

export interface AuthUser {
  uid: string;
  id: string;
  displayName: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: UserRole | 'admin';
  county: string;
  organizationId?: string;
  languagePref: LanguageCode;
  visibility?: 'public' | 'network';
  backendAccess?: EffectiveBackendAccess;
  createdAt?: string;
  updatedAt?: string;
}

export interface SessionMeta {
  tokenVersion: number;
  issuedAt: string;
  lastActivityAt: string;
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  expiresAt: string;
  idleTimeoutMinutes: number;
  absoluteTimeoutHours: number;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: string[];

  constructor(message: string, status: number, details?: string[], code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string; code?: string; details?: string[] };
    throw new ApiError(
      errObj.error || `Request failed with HTTP ${res.status}`,
      res.status,
      errObj.details,
      errObj.code
    );
  }

  return parsed as T;
}

/**
 * Converts a client data URL (EXIF-stripped photo or voice audio clip) into a Blob
 * and uploads it to the Express Multer endpoint (/api/media/upload).
 */
export async function uploadMediaDataUrl(
  dataUrl: string,
  filename: string
): Promise<{ url: string; filename: string; mimeType: string; sizeBytes: number } | null> {
  try {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const form = new FormData();
    form.append('file', blob, filename);

    return await apiFetch<{
      url: string;
      filename: string;
      mimeType: string;
      sizeBytes: number;
    }>('/api/media/upload', {
      method: 'POST',
      body: form,
    });
  } catch {
    return null;
  }
}

export interface SocketRevocationPayload {
  code?: string;
  reason?: string;
  tokenVersion?: number | null;
  revokedAt?: string;
}

let sharedSocket: Socket | null = null;

export function getPeaceNetSocket(): Socket | null {
  if (typeof window === 'undefined') return null;
  if (!sharedSocket) {
    const rawUrl = (process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000')
      .trim()
      .replace(/\/$/, '');
    const socketUrl = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : rawUrl.includes('localhost') || rawUrl.startsWith('127.')
        ? `http://${rawUrl}`
        : `https://${rawUrl}`;
    sharedSocket = io(socketUrl, {
      withCredentials: true,
      autoConnect: false,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 12,
      reconnectionDelay: 2500,
      reconnectionDelayMax: 10000,
    });
  }
  return sharedSocket;
}

/**
 * Synchronizes the shared Socket.io connection with the user's current auth session.
 * When authenticated, fetches a short-lived single-purpose handshake token via same-origin
 * /api/auth/socket-token so cross-origin WebSockets (Vercel -> Render) bind cleanly to the
 * server's tokenVersion and private user/role rooms without exposing the httpOnly cookie.
 */
export async function syncPeaceNetSocketAuth(
  authenticated: boolean,
  options: { connectWhenAnonymous?: boolean } = {}
): Promise<Socket | null> {
  const socket = getPeaceNetSocket();
  if (!socket) return null;

  if (!authenticated) {
    socket.auth = {};
    if (socket.connected) {
      socket.disconnect();
    }
    if (options.connectWhenAnonymous) {
      socket.connect();
    }
    return socket;
  }

  try {
    const res = await apiFetch<{ token: string; expiresAt: string; tokenVersion: number }>(
      '/api/auth/socket-token',
      { method: 'POST' }
    );
    socket.auth = { token: res.token };
  } catch {
    socket.auth = {};
  }

  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
  return socket;
}
