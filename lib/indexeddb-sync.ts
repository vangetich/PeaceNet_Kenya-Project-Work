import type {
  IndexedDBSyncStats,
  OfflineAudioClip,
  OfflineEntityCollection,
  OfflineQueueItem,
  SyncConflictPolicy,
  SyncConflictRecord,
} from './types';

export const PEACENET_IDB_NAME = 'peacenet_kenya_offline_db';
export const PEACENET_IDB_VERSION = 3;

const STORE_RECORDS = 'records';
const STORE_OUTBOX = 'sync_outbox';
const STORE_META = 'sync_meta';
const STORE_AUDIO_CLIPS = 'audio_clips';
const STORE_CONFLICTS = 'sync_conflicts';

interface CachedRecordEntry<T = unknown> {
  key: string;
  collection: string;
  id: string;
  data: T;
  updatedAt: string;
}

interface MetaEntry {
  key: string;
  value: string | number | null;
}

// In-memory fallback for SSR, Node.js tests, or browsers with disabled storage
const memoryRecords = new Map<string, CachedRecordEntry>();
const memoryOutbox = new Map<string, OfflineQueueItem>();
const memoryMeta = new Map<string, string | number | null>();
const memoryAudioClips = new Map<string, OfflineAudioClip>();
const memoryConflicts = new Map<string, SyncConflictRecord>();

function hasIndexedDB(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openPeaceNetDB(): Promise<IDBDatabase> {
  if (!hasIndexedDB()) {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(PEACENET_IDB_NAME, PEACENET_IDB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        const recordStore = db.createObjectStore(STORE_RECORDS, { keyPath: 'key' });
        recordStore.createIndex('collection', 'collection', { unique: false });
        recordStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        const outboxStore = db.createObjectStore(STORE_OUTBOX, { keyPath: 'id' });
        outboxStore.createIndex('status', 'status', { unique: false });
        outboxStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO_CLIPS)) {
        const audioStore = db.createObjectStore(STORE_AUDIO_CLIPS, { keyPath: 'id' });
        audioStore.createIndex('reportId', 'reportId', { unique: false });
        audioStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CONFLICTS)) {
        const conflictStore = db.createObjectStore(STORE_CONFLICTS, { keyPath: 'id' });
        conflictStore.createIndex('status', 'status', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open PeaceNet IndexedDB'));
    };
  });

  return dbPromise;
}

function idbRequestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB operation failed'));
  });
}

function idbTransactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/**
 * Pure exponential backoff delay (ms) for low-bandwidth rural retry scheduling.
 * Caps at 60 seconds so field devices recover promptly once signal stabilizes.
 */
export function computeRetryDelayMs(retryCount: number): number {
  const safeCount = Math.max(0, Math.min(10, Math.floor(retryCount)));
  return Math.min(60000, 1500 * Math.pow(2, safeCount));
}

/**
 * Deterministic conflict resolution between local offline edits and remote cloud state.
 */
export function resolveSyncConflict<T extends { updatedAt: string }>(
  localRecord: T,
  remoteRecord: T,
  policy: SyncConflictPolicy = 'merge'
): { winner: 'local' | 'remote' | 'merged'; record: T } {
  if (policy === 'client_wins') {
    return { winner: 'local', record: localRecord };
  }
  if (policy === 'server_wins') {
    return { winner: 'remote', record: remoteRecord };
  }
  const localMs = Date.parse(localRecord.updatedAt) || 0;
  const remoteMs = Date.parse(remoteRecord.updatedAt) || 0;
  if (localMs >= remoteMs) {
    return {
      winner: 'merged',
      record: { ...remoteRecord, ...localRecord },
    };
  }
  return {
    winner: 'merged',
    record: { ...localRecord, ...remoteRecord },
  };
}

export function detectSyncConflict(
  localRecord: Record<string, unknown> & { updatedAt: string },
  remoteRecord: Record<string, unknown> & { updatedAt: string },
  watchedFields: string[] = ['status', 'priority', 'summary', 'verificationStatus', 'piiStripped']
): { hasConflict: boolean; divergingFields: string[] } {
  const divergingFields = watchedFields.filter((field) => {
    const localVal = localRecord[field];
    const remoteVal = remoteRecord[field];
    if (localVal === undefined && remoteVal === undefined) return false;
    return JSON.stringify(localVal) !== JSON.stringify(remoteVal);
  });
  return {
    hasConflict: divergingFields.length > 0 && localRecord.updatedAt !== remoteRecord.updatedAt,
    divergingFields,
  };
}

export async function idbSaveConflicts(conflicts: SyncConflictRecord[]): Promise<void> {
  if (!hasIndexedDB()) {
    memoryConflicts.clear();
    for (const c of conflicts) memoryConflicts.set(c.id, c);
    return;
  }
  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_CONFLICTS, 'readwrite');
    const store = tx.objectStore(STORE_CONFLICTS);
    store.clear();
    for (const c of conflicts) store.put(c);
    await idbTransactionDone(tx);
  } catch {
    memoryConflicts.clear();
    for (const c of conflicts) memoryConflicts.set(c.id, c);
  }
}

export async function idbLoadConflicts(): Promise<SyncConflictRecord[]> {
  if (!hasIndexedDB()) {
    return Array.from(memoryConflicts.values());
  }
  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_CONFLICTS, 'readonly');
    return await idbRequestToPromise<SyncConflictRecord[]>(tx.objectStore(STORE_CONFLICTS).getAll());
  } catch {
    return Array.from(memoryConflicts.values());
  }
}

/**
 * Persists a full collection snapshot into IndexedDB for offline-first reading.
 */
export async function idbSaveCollection<T extends { id: string; updatedAt?: string }>(
  collectionName: string,
  items: T[]
): Promise<void> {
  const nowIso = new Date().toISOString();
  if (!hasIndexedDB()) {
    for (const item of items) {
      const key = `${collectionName}:${item.id}`;
      memoryRecords.set(key, {
        key,
        collection: collectionName,
        id: item.id,
        data: item,
        updatedAt: item.updatedAt ?? nowIso,
      });
    }
    return;
  }

  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_RECORDS, 'readwrite');
    const store = tx.objectStore(STORE_RECORDS);
    for (const item of items) {
      const entry: CachedRecordEntry<T> = {
        key: `${collectionName}:${item.id}`,
        collection: collectionName,
        id: item.id,
        data: item,
        updatedAt: item.updatedAt ?? nowIso,
      };
      store.put(entry);
    }
    await idbTransactionDone(tx);
  } catch {
    // Fallback silently to memory cache if storage quota is blocked
    for (const item of items) {
      const key = `${collectionName}:${item.id}`;
      memoryRecords.set(key, {
        key,
        collection: collectionName,
        id: item.id,
        data: item,
        updatedAt: item.updatedAt ?? nowIso,
      });
    }
  }
}

/**
 * Loads all cached records for a given collection from IndexedDB.
 */
export async function idbLoadCollection<T>(collectionName: string): Promise<T[]> {
  if (!hasIndexedDB()) {
    return Array.from(memoryRecords.values())
      .filter((entry) => entry.collection === collectionName)
      .map((entry) => entry.data as T);
  }

  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_RECORDS, 'readonly');
    const index = tx.objectStore(STORE_RECORDS).index('collection');
    const entries = await idbRequestToPromise<CachedRecordEntry<T>[]>(index.getAll(collectionName));
    return entries.map((e) => e.data);
  } catch {
    return Array.from(memoryRecords.values())
      .filter((entry) => entry.collection === collectionName)
      .map((entry) => entry.data as T);
  }
}

/**
 * Deletes all cached records belonging to a single collection from IndexedDB
 * (used on sign-out to purge sensitive staff caches while keeping unsynced outbox drafts intact).
 */
export async function idbClearCollection(collectionName: string): Promise<void> {
  for (const [key, entry] of memoryRecords.entries()) {
    if (entry.collection === collectionName) {
      memoryRecords.delete(key);
    }
  }
  if (!hasIndexedDB()) return;

  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_RECORDS, 'readwrite');
    const store = tx.objectStore(STORE_RECORDS);
    const index = store.index('collection');
    const keys = await idbRequestToPromise<IDBValidKey[]>(index.getAllKeys(collectionName));
    for (const key of keys) {
      store.delete(key);
    }
    await idbTransactionDone(tx);
  } catch {
    // Ignore storage errors during logout cleanup
  }
}

/**
 * Replaces the durable sync outbox in IndexedDB (write-ahead mutation log).
 */
export async function idbSaveOutbox(items: OfflineQueueItem[]): Promise<void> {
  if (!hasIndexedDB()) {
    memoryOutbox.clear();
    for (const item of items) memoryOutbox.set(item.id, item);
    return;
  }

  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    const store = tx.objectStore(STORE_OUTBOX);
    store.clear();
    for (const item of items) {
      store.put({
        ...item,
        retryCount: item.retryCount ?? 0,
        conflictPolicy: item.conflictPolicy ?? 'merge',
      });
    }
    await idbTransactionDone(tx);
  } catch {
    memoryOutbox.clear();
    for (const item of items) memoryOutbox.set(item.id, item);
  }
}

export async function idbLoadOutbox(): Promise<OfflineQueueItem[]> {
  if (!hasIndexedDB()) {
    return Array.from(memoryOutbox.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_OUTBOX, 'readonly');
    const items = await idbRequestToPromise<OfflineQueueItem[]>(
      tx.objectStore(STORE_OUTBOX).getAll()
    );
    return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch {
    return Array.from(memoryOutbox.values());
  }
}

export async function idbSetLastSynced(isoTimestamp: string): Promise<void> {
  if (!hasIndexedDB()) {
    memoryMeta.set('lastSyncedAt', isoTimestamp);
    return;
  }
  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ key: 'lastSyncedAt', value: isoTimestamp } satisfies MetaEntry);
    await idbTransactionDone(tx);
  } catch {
    memoryMeta.set('lastSyncedAt', isoTimestamp);
  }
}

export async function idbSaveAudioClip(clip: OfflineAudioClip): Promise<void> {
  if (!hasIndexedDB()) {
    memoryAudioClips.set(clip.id, clip);
    return;
  }
  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_AUDIO_CLIPS, 'readwrite');
    tx.objectStore(STORE_AUDIO_CLIPS).put(clip);
    await idbTransactionDone(tx);
  } catch {
    memoryAudioClips.set(clip.id, clip);
  }
}

export async function idbLoadAudioClip(clipId: string): Promise<OfflineAudioClip | null> {
  if (!hasIndexedDB()) {
    return memoryAudioClips.get(clipId) ?? null;
  }
  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_AUDIO_CLIPS, 'readonly');
    const clip = await idbRequestToPromise<OfflineAudioClip | undefined>(
      tx.objectStore(STORE_AUDIO_CLIPS).get(clipId)
    );
    return clip ?? null;
  } catch {
    return memoryAudioClips.get(clipId) ?? null;
  }
}

export async function idbListAudioClips(): Promise<OfflineAudioClip[]> {
  if (!hasIndexedDB()) {
    return Array.from(memoryAudioClips.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }
  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(STORE_AUDIO_CLIPS, 'readonly');
    const clips = await idbRequestToPromise<OfflineAudioClip[]>(
      tx.objectStore(STORE_AUDIO_CLIPS).getAll()
    );
    return clips.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return Array.from(memoryAudioClips.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }
}

export async function idbGetSyncStats(): Promise<IndexedDBSyncStats> {
  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  let swStatus: IndexedDBSyncStats['swStatus'] = swSupported ? 'registering' : 'unsupported';
  let backgroundSyncSupported = false;

  if (swSupported) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active) {
        swStatus = 'active';
      }
      backgroundSyncSupported = Boolean(reg && 'sync' in reg);
    } catch {
      swStatus = 'unsupported';
    }
  }

  if (!hasIndexedDB()) {
    const outbox = Array.from(memoryOutbox.values());
    const unresolvedConflicts = Array.from(memoryConflicts.values()).filter(
      (c) => c.status === 'unresolved'
    ).length;
    return {
      engine: 'memory',
      dbName: PEACENET_IDB_NAME,
      cachedRecordsCount: memoryRecords.size,
      cachedAudioClipsCount: memoryAudioClips.size,
      outboxPendingCount: outbox.filter((i) => i.status === 'queued' || i.status === 'error').length,
      outboxErrorCount: outbox.filter((i) => i.status === 'error').length,
      unresolvedConflictsCount: unresolvedConflicts,
      lastSyncedAt: (memoryMeta.get('lastSyncedAt') as string) ?? null,
      swStatus,
      backgroundSyncSupported,
    };
  }

  try {
    const db = await openPeaceNetDB();
    const tx = db.transaction(
      [STORE_RECORDS, STORE_OUTBOX, STORE_META, STORE_AUDIO_CLIPS, STORE_CONFLICTS],
      'readonly'
    );
    const [recordsCount, outbox, meta, audioCount, conflicts] = await Promise.all([
      idbRequestToPromise<number>(tx.objectStore(STORE_RECORDS).count()),
      idbRequestToPromise<OfflineQueueItem[]>(tx.objectStore(STORE_OUTBOX).getAll()),
      idbRequestToPromise<MetaEntry | undefined>(tx.objectStore(STORE_META).get('lastSyncedAt')),
      idbRequestToPromise<number>(tx.objectStore(STORE_AUDIO_CLIPS).count()),
      idbRequestToPromise<SyncConflictRecord[]>(tx.objectStore(STORE_CONFLICTS).getAll()),
    ]);

    return {
      engine: 'indexeddb',
      dbName: PEACENET_IDB_NAME,
      cachedRecordsCount: recordsCount,
      cachedAudioClipsCount: audioCount,
      outboxPendingCount: outbox.filter((i) => i.status === 'queued' || i.status === 'error').length,
      outboxErrorCount: outbox.filter((i) => i.status === 'error').length,
      unresolvedConflictsCount: conflicts.filter((c) => c.status === 'unresolved').length,
      lastSyncedAt: typeof meta?.value === 'string' ? meta.value : null,
      swStatus,
      backgroundSyncSupported,
    };
  } catch {
    return {
      engine: 'memory',
      dbName: PEACENET_IDB_NAME,
      cachedRecordsCount: memoryRecords.size,
      cachedAudioClipsCount: memoryAudioClips.size,
      outboxPendingCount: 0,
      outboxErrorCount: 0,
      unresolvedConflictsCount: 0,
      lastSyncedAt: null,
      swStatus,
      backgroundSyncSupported,
    };
  }
}

/**
 * Requests a Background Sync tag from the active Service Worker when supported,
 * so rural devices automatically flush pending IndexedDB mutations upon reconnection.
 */
export async function requestBackgroundSync(tag = 'peacenet-field-sync'): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const syncManager = (
      registration as ServiceWorkerRegistration & {
        sync?: { register: (syncTag: string) => Promise<void> };
      }
    ).sync;
    if (syncManager) {
      await syncManager.register(tag);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Helper to create an IndexedDB outbox item with default retry metadata.
 */
export function buildOutboxEntry(
  collection: OfflineEntityCollection,
  docId: string,
  operation: 'create' | 'update',
  payload: Record<string, unknown>,
  conflictPolicy: SyncConflictPolicy = 'merge'
): OfflineQueueItem {
  return {
    id: `idb_${collection}_${docId}_${Date.now().toString(36)}`,
    collection,
    docId,
    operation,
    payload,
    createdAt: new Date().toISOString(),
    status: 'queued',
    retryCount: 0,
    conflictPolicy,
  };
}
