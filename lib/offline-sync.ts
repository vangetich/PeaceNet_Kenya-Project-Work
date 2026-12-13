import type { OfflineEntityCollection, OfflineQueueItem } from './types';

export const OFFLINE_QUEUE_STORAGE_KEY = 'peacenet_kenya_offline_queue_v1';

export function enqueueMutation(
  queue: OfflineQueueItem[],
  item: Omit<OfflineQueueItem, 'status' | 'createdAt'> & { createdAt?: string }
): OfflineQueueItem[] {
  const existingIndex = queue.findIndex(
    (entry) =>
      entry.collection === item.collection &&
      entry.docId === item.docId &&
      entry.status !== 'synced'
  );

  const normalized: OfflineQueueItem = {
    ...item,
    createdAt: item.createdAt ?? new Date().toISOString(),
    status: 'queued',
  };

  if (existingIndex >= 0) {
    const next = [...queue];
    next[existingIndex] = {
      ...next[existingIndex],
      payload: { ...next[existingIndex].payload, ...normalized.payload },
      status: 'queued',
      errorMessage: undefined,
    };
    return next;
  }

  return [normalized, ...queue];
}

export function updateQueueItemStatus(
  queue: OfflineQueueItem[],
  id: string,
  status: OfflineQueueItem['status'],
  errorMessage?: string
): OfflineQueueItem[] {
  return queue.map((item) =>
    item.id === id ? { ...item, status, errorMessage } : item
  );
}

export function pruneSyncedItems(queue: OfflineQueueItem[]): OfflineQueueItem[] {
  return queue.filter((item) => item.status !== 'synced');
}

export function getPendingCount(queue: OfflineQueueItem[]): number {
  return queue.filter((item) => item.status === 'queued' || item.status === 'error').length;
}

export function createOfflineQueueItem(
  collection: OfflineEntityCollection,
  docId: string,
  operation: 'create' | 'update',
  payload: Record<string, unknown>
): Omit<OfflineQueueItem, 'status' | 'createdAt'> {
  return {
    id: `q_${collection}_${docId}_${Date.now()}`,
    collection,
    docId,
    operation,
    payload,
  };
}

export function loadQueueFromStorage(): OfflineQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

export function saveQueueToStorage(queue: OfflineQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}
