'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  apiFetch,
  ApiError,
  getPeaceNetSocket,
  syncPeaceNetSocketAuth,
  uploadMediaDataUrl,
  type AuthUser,
  type SocketRevocationPayload,
} from '@/lib/api-client';
import { analyzeFieldReportBackend } from '@/lib/collision-engine';
import {
  buildOutboxEntry,
  idbGetSyncStats,
  idbListAudioClips,
  idbLoadCollection,
  idbLoadOutbox,
  idbSaveAudioClip,
  idbSaveCollection,
  idbSaveOutbox,
  idbSetLastSynced,
  PEACENET_IDB_NAME,
  requestBackgroundSync,
} from '@/lib/indexeddb-sync';
import {
  SEED_COALITION_PROJECTS,
  SEED_COLLABORATION_TASKS,
  SEED_COLLISION_LINKS,
  SEED_FIELD_REPORTS,
  SEED_FORUMS,
  SEED_METRICS,
  SEED_ORGANIZATIONS,
  SEED_PEACE_EVENTS,
} from '@/lib/seed-data';
import {
  enqueueMutation,
  getPendingCount,
  loadQueueFromStorage,
  pruneSyncedItems,
  saveQueueToStorage,
  updateQueueItemStatus,
} from '@/lib/offline-sync';
import { CIVIC_EDUCATION_MODULES } from '@/lib/governance-research';
import {
  appendAuditEntries,
  createAuditEntry,
  loadAuditEntriesFromStorage,
  saveAuditEntriesToStorage,
  SEED_AUDIT_ENTRIES,
  type AuditActionType,
  type AuditSeverity,
  type SecurityAuditEntry,
} from '@/lib/audit-log';
import {
  buildSandboxSmsReceipts,
  KENYA_TASKFORCE_PRESETS,
  SEED_SMS_DISPATCH_HISTORY,
  validateSmsDispatchRequest,
  type SmsDispatchRecord,
} from '@/lib/sms-dispatch';
import { maskSenderAlias } from '@/lib/nerve-centre';
import {
  broadcastSessionEvent,
  purgeClientSensitiveCaches,
  subscribeSessionEvents,
} from '@/lib/session-sync';
import { useOnlineStatus } from '@/hooks/use-online-status';
import type {
  BackendCollisionAnalysisResult,
  CoalitionProject,
  CollaborationTask,
  CollaborationTaskStatus,
  CollisionLink,
  CollisionRecommendation,
  FieldReport,
  InclusiveForum,
  IndexedDBSyncStats,
  KenyaRegion,
  LanguageCode,
  OfflineAudioClip,
  OfflineQueueItem,
  Organization,
  PeaceMapEvent,
  PolicyAssistantMessage,
  ReportCategory,
  ReportChannel,
  ReportPriority,
  ReportStatus,
  SustainabilityMetric,
  UserRole,
} from '@/lib/types';

const LOCAL_STATE_KEY = 'peacenet_kenya_local_records_v2';

interface LocalPersistedState {
  reports: FieldReport[];
  collisions: CollisionLink[];
  events: PeaceMapEvent[];
  forums: InclusiveForum[];
  collaborationTasks: CollaborationTask[];
}

interface BootstrapResponse {
  source: string;
  authenticated: boolean;
  user: AuthUser | null;
  organizations: Organization[];
  reports: FieldReport[];
  events: PeaceMapEvent[];
  projects: CoalitionProject[];
  forums: InclusiveForum[];
  metrics: SustainabilityMetric[];
  collisions: CollisionLink[];
  collaborationTasks: CollaborationTask[];
  smsDispatches: SmsDispatchRecord[];
  auditLogs: SecurityAuditEntry[];
}

const DEFAULT_SYNC_STATS: IndexedDBSyncStats = {
  engine: 'indexeddb',
  dbName: PEACENET_IDB_NAME,
  cachedRecordsCount: 0,
  cachedAudioClipsCount: 0,
  outboxPendingCount: 0,
  outboxErrorCount: 0,
  lastSyncedAt: null,
  swStatus: 'registering',
  backgroundSyncSupported: false,
};

interface PeaceNetContextValue {
  user: AuthUser | null;
  authReady: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  backendStatus: 'connecting' | 'connected' | 'offline_fallback';
  role: UserRole;
  canSwitchWorkspaceRole: boolean;
  setRole: (role: UserRole) => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  lowBandwidth: boolean;
  setLowBandwidth: (enabled: boolean) => void;
  simulatedOffline: boolean;
  setSimulatedOffline: (offline: boolean) => void;
  isOnline: boolean;
  selectedRegion: KenyaRegion | 'all';
  setSelectedRegion: (region: KenyaRegion | 'all') => void;
  selectedCounty: string;
  setSelectedCounty: (county: string) => void;
  organizations: Organization[];
  reports: FieldReport[];
  events: PeaceMapEvent[];
  projects: CoalitionProject[];
  forums: InclusiveForum[];
  metrics: SustainabilityMetric[];
  collisions: CollisionLink[];
  collaborationTasks: CollaborationTask[];
  lastAnalysisResult: BackendCollisionAnalysisResult | null;
  policyMessages: PolicyAssistantMessage[];
  appendPolicyMessage: (message: PolicyAssistantMessage) => void;
  clearPolicyMessages: () => void;
  offlineQueue: OfflineQueueItem[];
  audioClips: OfflineAudioClip[];
  auditLogs: SecurityAuditEntry[];
  smsDispatches: SmsDispatchRecord[];
  pendingSyncCount: number;
  syncStats: IndexedDBSyncStats;
  refreshSyncStats: () => Promise<void>;
  lastNotice: string | null;
  notifyUser: (message: string) => void;
  clearNotice: () => void;
  recordAuditEvent: (input: {
    action: AuditActionType;
    targetCollection: string;
    targetId: string;
    county?: string;
    severity?: AuditSeverity;
    summary: string;
    metadata?: Record<string, string | number | boolean>;
  }) => void;
  handleEmailSignIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  handleRegister: (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    county: string;
    languagePref: LanguageCode;
  }) => Promise<{ ok: boolean; error?: string }>;
  handleGoogleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  submitFieldReport: (input: {
    title: string;
    summary: string;
    county: string;
    subCounty: string;
    lat: number;
    lng: number;
    category: ReportCategory;
    priority: ReportPriority;
    channel: ReportChannel;
    forceOfflineQueue?: boolean;
    photoDataUrl?: string;
    photoExifStripped?: boolean;
    photoStrippedSummary?: string;
  }) => Promise<FieldReport>;
  submitVoiceIncidentLog: (input: {
    title: string;
    summary: string;
    county: string;
    subCounty: string;
    lat: number;
    lng: number;
    category: ReportCategory;
    priority: ReportPriority;
    forceOfflineQueue?: boolean;
    audio?: {
      mimeType: string;
      dataUrl: string;
      durationSec: number;
      transcript: string;
      transcribedBy: OfflineAudioClip['transcribedBy'];
    };
  }) => Promise<FieldReport>;
  dispatchEmergencySms: (input: {
    county: string;
    constituency: string;
    urgency: ReportPriority;
    message: string;
    recipientsInput: string;
    taskforcePresetId?: string;
    forceOfflineQueue?: boolean;
  }) => Promise<{
    ok: boolean;
    dispatch?: SmsDispatchRecord;
    gatewayNote?: string;
    error?: string;
  }>;
  updateReportStatus: (reportId: string, nextStatus: ReportStatus) => Promise<void>;
  runBackendCollisionAnalysis: (report: FieldReport) => Promise<BackendCollisionAnalysisResult>;
  activateCollision: (rec: CollisionRecommendation) => Promise<CollisionLink>;
  advanceTaskStatus: (taskId: string, nextStatus: CollaborationTaskStatus) => Promise<void>;
  toggleTaskChecklistItem: (taskId: string, checklistId: string) => Promise<void>;
  addForumVoice: (forumId: string, voiceNote: string, speakerGroup: string) => Promise<void>;
  syncOfflineQueue: () => Promise<void>;
  cacheAllOfflineRecords: () => Promise<void>;
}

const PeaceNetContext = createContext<PeaceNetContextValue | null>(null);

function mergeById<T extends { id: string }>(base: T[], overrides: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of base) map.set(item.id, item);
  for (const item of overrides) map.set(item.id, item);
  return Array.from(map.values());
}

function mapAuthRoleToUiRole(authRole: AuthUser['role'] | undefined): UserRole {
  if (
    authRole === 'field_monitor' ||
    authRole === 'cso_partner' ||
    authRole === 'policy_researcher' ||
    authRole === 'public_visitor'
  ) {
    return authRole;
  }
  return 'cso_partner'; // Admin receives full operational partner privileges in UI
}

export function PeaceNetProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'connecting' | 'connected' | 'offline_fallback'>(
    'connecting'
  );

  const [role, setRole] = useState<UserRole>('public_visitor');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [highContrast, setHighContrast] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const isOnline = useOnlineStatus(simulatedOffline);

  const [selectedRegion, setSelectedRegion] = useState<KenyaRegion | 'all'>('all');
  const [selectedCounty, setSelectedCounty] = useState<string>('all');

  const [organizations, setOrganizations] = useState<Organization[]>(SEED_ORGANIZATIONS);
  const [reports, setReports] = useState<FieldReport[]>(SEED_FIELD_REPORTS);
  const [events, setEvents] = useState<PeaceMapEvent[]>(SEED_PEACE_EVENTS);
  const [projects, setProjects] = useState<CoalitionProject[]>(SEED_COALITION_PROJECTS);
  const [forums, setForums] = useState<InclusiveForum[]>(SEED_FORUMS);
  const [metrics, setMetrics] = useState<SustainabilityMetric[]>(SEED_METRICS);
  const [collisions, setCollisions] = useState<CollisionLink[]>(SEED_COLLISION_LINKS);
  const [collaborationTasks, setCollaborationTasks] = useState<CollaborationTask[]>(
    SEED_COLLABORATION_TASKS
  );
  const [lastAnalysisResult, setLastAnalysisResult] =
    useState<BackendCollisionAnalysisResult | null>(null);
  const [policyMessages, setPolicyMessages] = useState<PolicyAssistantMessage[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [audioClips, setAudioClips] = useState<OfflineAudioClip[]>([]);
  const [auditLogs, setAuditLogs] = useState<SecurityAuditEntry[]>(SEED_AUDIT_ENTRIES);
  const [smsDispatches, setSmsDispatches] = useState<SmsDispatchRecord[]>(
    SEED_SMS_DISPATCH_HISTORY
  );
  const [syncStats, setSyncStats] = useState<IndexedDBSyncStats>(DEFAULT_SYNC_STATS);
  const [lastNotice, setLastNotice] = useState<string | null>(null);

  const refreshSyncStats = useCallback(async () => {
    const stats = await idbGetSyncStats();
    setSyncStats(stats);
  }, []);

  const persistLocalSnapshot = useCallback(
    (next: Partial<LocalPersistedState>) => {
      if (typeof window === 'undefined') return;
      try {
        const existingRaw = window.localStorage.getItem(LOCAL_STATE_KEY);
        const existing = existingRaw ? (JSON.parse(existingRaw) as Partial<LocalPersistedState>) : {};
        window.localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify({ ...existing, ...next }));
      } catch {
        // Ignore localStorage quota errors; IndexedDB remains authoritative
      }

      void (async () => {
        if (next.reports) await idbSaveCollection('field_reports', next.reports);
        if (next.collisions) await idbSaveCollection('collision_links', next.collisions);
        if (next.events) await idbSaveCollection('peace_map_events', next.events);
        if (next.forums) await idbSaveCollection('inclusive_forums', next.forums);
        if (next.collaborationTasks) {
          await idbSaveCollection('collaboration_tasks', next.collaborationTasks);
        }
        await refreshSyncStats();
      })();
    },
    [refreshSyncStats]
  );

  const persistOutbox = useCallback(
    (items: OfflineQueueItem[]) => {
      saveQueueToStorage(items);
      void idbSaveOutbox(items).then(() => refreshSyncStats());
    },
    [refreshSyncStats]
  );

  const recordAuditEvent = useCallback(
    (input: {
      action: AuditActionType;
      targetCollection: string;
      targetId: string;
      county?: string;
      severity?: AuditSeverity;
      summary: string;
      metadata?: Record<string, string | number | boolean>;
    }) => {
      const entry = createAuditEntry({
        actorId: user?.uid ?? `local_${role}`,
        actorRole: role,
        action: input.action,
        targetCollection: input.targetCollection,
        targetId: input.targetId,
        county: input.county,
        severity: input.severity,
        summary: input.summary,
        metadata: input.metadata,
      });
      setAuditLogs((prev) => {
        const next = appendAuditEntries(prev, entry);
        saveAuditEntriesToStorage(next);
        void idbSaveCollection('audit_logs', next).then(() => refreshSyncStats());
        return next;
      });

      if (isOnline && backendStatus === 'connected') {
        void apiFetch('/api/audit-logs', {
          method: 'POST',
          body: JSON.stringify(entry),
        }).catch(() => {
          // Local IndexedDB audit log already captured
        });
      }
    },
    [backendStatus, isOnline, refreshSyncStats, role, user?.uid]
  );

  // Role switching is permitted ONLY for unauthenticated demo exploration or Secretariat Admins previewing roles.
  // Signed-in non-admin users are strictly locked to their server-verified account role.
  const canSwitchWorkspaceRole = !user || user.role === 'admin';

  const handleRoleChange = useCallback(
    (nextRole: UserRole) => {
      if (user && user.role !== 'admin') {
        const lockedRole = mapAuthRoleToUiRole(user.role);
        setRole(lockedRole);
        if (nextRole !== lockedRole) {
          setLastNotice(
            language === 'sw'
              ? `Jukumu lako limefungwa kwa akaunti yako (${user.role.replace('_', ' ')}). Wasiliana na Msimamizi kubadilisha ruhusa.`
              : `Workspace role is locked to your signed-in account (${user.role.replace('_', ' ')}). Sign out to preview demo roles or contact an Admin.`
          );
        }
        return;
      }

      setRole((prevRole) => {
        if (prevRole !== nextRole) {
          const entry = createAuditEntry({
            actorId: user?.uid ?? `local_${nextRole}`,
            actorRole: nextRole,
            action: 'role_context_switched',
            targetCollection: 'rbac_sessions',
            targetId: nextRole,
            severity: 'info',
            summary: `Workspace role context switched from ${prevRole} to ${nextRole}.`,
          });
          setAuditLogs((prevLogs) => {
            const updated = appendAuditEntries(prevLogs, entry);
            saveAuditEntriesToStorage(updated);
            void idbSaveCollection('audit_logs', updated);
            return updated;
          });
        }
        return nextRole;
      });
    },
    [language, user]
  );

  // Hydrate full PeaceNet state from Express + MongoDB (/api/bootstrap)
  const hydrateFromBackend = useCallback(async () => {
    try {
      const data = await apiFetch<BootstrapResponse>('/api/bootstrap');
      setBackendStatus('connected');

      if (data.user) {
        setUser(data.user);
        setRole(mapAuthRoleToUiRole(data.user.role));
      } else {
        setUser(null);
      }

      if (data.organizations?.length) setOrganizations(data.organizations);
      if (data.reports?.length) {
        setReports((prev) => mergeById(prev.filter((r) => r.syncState === 'queued'), data.reports));
      }
      if (data.events?.length) setEvents(data.events);
      if (data.projects?.length) setProjects(data.projects);
      if (data.forums?.length) setForums(data.forums);
      if (data.metrics?.length) setMetrics(data.metrics);
      if (data.collisions?.length) setCollisions(data.collisions);
      if (data.collaborationTasks?.length) {
        setCollaborationTasks((prev) =>
          mergeById(prev.filter((t) => t.syncState === 'queued'), data.collaborationTasks)
        );
      }
      if (data.smsDispatches?.length) {
        setSmsDispatches((prev) =>
          mergeById(prev.filter((s) => s.syncState === 'queued'), data.smsDispatches)
        );
      }
      if (data.auditLogs?.length) {
        setAuditLogs((prev) =>
          mergeById(prev, data.auditLogs).sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        );
      }
    } catch {
      setBackendStatus('offline_fallback');
    } finally {
      setAuthReady(true);
    }
  }, []);

  // Hydrate IndexedDB cache first for instant offline-first boot, then pull live MongoDB data
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [
        idbQueue,
        idbReports,
        idbCollisions,
        idbEvents,
        idbForums,
        idbTasks,
        idbClips,
        idbSms,
        idbAudit,
      ] = await Promise.all([
        idbLoadOutbox(),
        idbLoadCollection<FieldReport>('field_reports'),
        idbLoadCollection<CollisionLink>('collision_links'),
        idbLoadCollection<PeaceMapEvent>('peace_map_events'),
        idbLoadCollection<InclusiveForum>('inclusive_forums'),
        idbLoadCollection<CollaborationTask>('collaboration_tasks'),
        idbListAudioClips(),
        idbLoadCollection<SmsDispatchRecord>('sms_dispatches'),
        idbLoadCollection<SecurityAuditEntry>('audit_logs'),
      ]);

      if (cancelled) return;

      if (idbClips.length > 0) setAudioClips(idbClips);

      const lsAudit = loadAuditEntriesFromStorage();
      const hydratedAudit = mergeById(mergeById(SEED_AUDIT_ENTRIES, lsAudit), idbAudit).sort((a, b) =>
        b.timestamp.localeCompare(a.timestamp)
      );
      if (hydratedAudit.length > 0) setAuditLogs(hydratedAudit);

      const hydratedSms = mergeById(SEED_SMS_DISPATCH_HISTORY, idbSms).sort((a, b) =>
        b.dispatchedAt.localeCompare(a.dispatchedAt)
      );
      if (hydratedSms.length > 0) setSmsDispatches(hydratedSms);

      const lsQueue = loadQueueFromStorage();
      const mergedQueue = mergeById(lsQueue, idbQueue);
      if (mergedQueue.length > 0) setOfflineQueue(mergedQueue);

      let lsParsed: Partial<LocalPersistedState> = {};
      try {
        const raw = window.localStorage.getItem(LOCAL_STATE_KEY);
        if (raw) lsParsed = JSON.parse(raw) as Partial<LocalPersistedState>;
      } catch {
        // Ignore malformed local storage
      }

      const hydratedReports = mergeById(lsParsed.reports ?? [], idbReports);
      const hydratedCollisions = mergeById(lsParsed.collisions ?? [], idbCollisions);
      const hydratedEvents = mergeById(lsParsed.events ?? [], idbEvents);
      const hydratedForums = mergeById(lsParsed.forums ?? [], idbForums);
      const hydratedTasks = mergeById(lsParsed.collaborationTasks ?? [], idbTasks);

      if (hydratedReports.length > 0) setReports((prev) => mergeById(prev, hydratedReports));
      if (hydratedCollisions.length > 0) setCollisions((prev) => mergeById(prev, hydratedCollisions));
      if (hydratedEvents.length > 0) setEvents((prev) => mergeById(prev, hydratedEvents));
      if (hydratedForums.length > 0) setForums((prev) => mergeById(prev, hydratedForums));
      if (hydratedTasks.length > 0) setCollaborationTasks((prev) => mergeById(prev, hydratedTasks));

      await Promise.all([
        idbSaveCollection('organizations', SEED_ORGANIZATIONS),
        idbSaveCollection('coalition_projects', SEED_COALITION_PROJECTS),
        idbSaveCollection('field_reports', mergeById(SEED_FIELD_REPORTS, hydratedReports)),
        idbSaveCollection('peace_map_events', mergeById(SEED_PEACE_EVENTS, hydratedEvents)),
        idbSaveCollection('collision_links', mergeById(SEED_COLLISION_LINKS, hydratedCollisions)),
        idbSaveCollection('collaboration_tasks', mergeById(SEED_COLLABORATION_TASKS, hydratedTasks)),
        idbSaveCollection('civic_education_modules', CIVIC_EDUCATION_MODULES),
        idbSaveCollection('sms_dispatches', hydratedSms),
        idbSaveCollection('audit_logs', hydratedAudit),
      ]);

      if (!cancelled) {
        const stats = await idbGetSyncStats();
        setSyncStats(stats);
        await hydrateFromBackend();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrateFromBackend]);

  // Real-Time Socket.io Sync with Express + MongoDB Server
  useEffect(() => {
    const socket = getPeaceNetSocket();
    if (!socket) return;

    if (!isOnline) {
      if (socket.connected) {
        socket.disconnect();
      }
      return;
    }

    const onConnect = () => setBackendStatus('connected');
    const onDisconnect = () => {
      if (!isOnline) setBackendStatus('offline_fallback');
    };
    const onSessionRevoked = (payload: SocketRevocationPayload) => {
      socket.auth = {};
      setUser(null);
      setRole('public_visitor');
      setAuditLogs([]);
      setSmsDispatches([]);
      purgeClientSensitiveCaches();
      const reason =
        payload?.reason || 'Your session was ended on another device or by an administrator.';
      broadcastSessionEvent('SESSION_REVOKED', reason);
      setLastNotice(reason);
    };
    const onConnectError = (err: Error & { data?: { code?: string } }) => {
      const code = err?.data?.code;
      if (
        code &&
        ['SESSION_REVOKED', 'SESSION_IDLE_EXPIRED', 'SESSION_ABSOLUTE_EXPIRED'].includes(code)
      ) {
        socket.auth = {};
        setUser(null);
        setRole('public_visitor');
        setAuditLogs([]);
        setSmsDispatches([]);
        purgeClientSensitiveCaches();
        const reason = err.message || 'Your session expired. Please sign in again.';
        broadcastSessionEvent(
          code === 'SESSION_REVOKED' ? 'SESSION_REVOKED' : 'SESSION_EXPIRED',
          reason
        );
        setLastNotice(reason);
      }
    };
    const onReportCreated = (report: FieldReport) => {
      setReports((prev) => mergeById([report], prev));
    };
    const onReportUpdated = (report: FieldReport) => {
      setReports((prev) => prev.map((r) => (r.id === report.id ? report : r)));
    };
    const onCollisionActivated = (payload: { collision: CollisionLink; event: PeaceMapEvent }) => {
      if (payload.collision) setCollisions((prev) => mergeById([payload.collision], prev));
      if (payload.event) setEvents((prev) => mergeById([payload.event], prev));
    };
    const onTaskUpdated = (task: CollaborationTask) => {
      setCollaborationTasks((prev) => mergeById(prev, [task]));
    };
    const onTasksGenerated = (tasks: CollaborationTask[]) => {
      if (Array.isArray(tasks) && tasks.length > 0) {
        setCollaborationTasks((prev) => mergeById(prev, tasks));
      }
    };
    const onForumUpdated = (forum: InclusiveForum) => {
      setForums((prev) => prev.map((f) => (f.id === forum.id ? forum : f)));
    };
    const onSmsDispatched = (dispatch: SmsDispatchRecord) => {
      setSmsDispatches((prev) => mergeById([dispatch], prev));
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('session:revoked', onSessionRevoked);
    socket.on('connect_error', onConnectError);
    socket.on('report:created', onReportCreated);
    socket.on('report:updated', onReportUpdated);
    socket.on('collision:activated', onCollisionActivated);
    socket.on('task:updated', onTaskUpdated);
    socket.on('tasks:generated', onTasksGenerated);
    socket.on('forum:updated', onForumUpdated);
    socket.on('sms:dispatched', onSmsDispatched);

    void syncPeaceNetSocketAuth(Boolean(user?.id), { connectWhenAnonymous: true });

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('session:revoked', onSessionRevoked);
      socket.off('connect_error', onConnectError);
      socket.off('report:created', onReportCreated);
      socket.off('report:updated', onReportUpdated);
      socket.off('collision:activated', onCollisionActivated);
      socket.off('task:updated', onTaskUpdated);
      socket.off('tasks:generated', onTasksGenerated);
      socket.off('forum:updated', onForumUpdated);
      socket.off('sms:dispatched', onSmsDispatched);
    };
  }, [isOnline, user?.id]);

  // Sync High Contrast & Language attributes on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const syncOfflineQueue = useCallback(async () => {
    if (!isOnline) {
      setLastNotice(
        language === 'sw'
          ? 'Bado uko nje ya mtandao. Foleni ya IndexedDB itasawazishwa mtandao ukirejea.'
          : 'Device is offline. Queued IndexedDB records will sync automatically when connectivity returns.'
      );
      return;
    }

    const pending = offlineQueue.filter((item) => item.status === 'queued' || item.status === 'error');
    if (pending.length === 0) {
      await idbSetLastSynced(new Date().toISOString());
      await refreshSyncStats();
      setLastNotice(
        language === 'sw'
          ? 'Hifadhidata ya IndexedDB tayari imesawazishwa.'
          : 'IndexedDB offline cache is fully synchronized.'
      );
      return;
    }

    let workingQueue = offlineQueue.map((entry) =>
      entry.status === 'queued' || entry.status === 'error'
        ? { ...entry, status: 'syncing' as const }
        : entry
    );
    setOfflineQueue(workingQueue);

    let syncedCount = 0;

    try {
      const response = await apiFetch<{
        syncedCount: number;
        results: Array<{ id: string; status: 'synced' | 'error'; error?: string }>;
      }>('/api/sync/batch', {
        method: 'POST',
        body: JSON.stringify({ items: pending }),
      });

      setBackendStatus('connected');
      const resultMap = new Map(response.results.map((r) => [r.id, r]));

      workingQueue = workingQueue.map((entry) => {
        const res = resultMap.get(entry.id);
        if (!res) return entry;
        if (res.status === 'synced') {
          syncedCount += 1;
          return { ...entry, status: 'synced' as const };
        }
        return {
          ...entry,
          status: 'error' as const,
          retryCount: (entry.retryCount ?? 0) + 1,
          lastAttemptAt: new Date().toISOString(),
          errorMessage: res.error || 'Sync failed',
        };
      });
    } catch {
      // Backend unreachable: mark items queued so they retry when server returns
      workingQueue = workingQueue.map((entry) =>
        entry.status === 'syncing' ? updateQueueItemStatus([entry], entry.id, 'queued')[0] : entry
      );
      setOfflineQueue(workingQueue);
      persistOutbox(workingQueue);
      setBackendStatus('offline_fallback');
      setLastNotice(
        'Express/MongoDB server is currently unreachable — queued records remain safely stored in IndexedDB.'
      );
      return;
    }

    const cleaned = pruneSyncedItems(workingQueue);
    setOfflineQueue(cleaned);
    persistOutbox(cleaned);

    const syncedAt = new Date().toISOString();
    await idbSetLastSynced(syncedAt);

    setReports((prev) => {
      const updated = prev.map((r) => (r.syncState === 'queued' ? { ...r, syncState: 'synced' as const } : r));
      persistLocalSnapshot({ reports: updated });
      return updated;
    });

    setCollaborationTasks((prev) => {
      const updated = prev.map((task) =>
        task.syncState === 'queued' ? { ...task, syncState: 'synced' as const } : task
      );
      persistLocalSnapshot({ collaborationTasks: updated });
      return updated;
    });

    setSmsDispatches((prev) => {
      const updated = prev.map((sms) =>
        sms.syncState === 'queued'
          ? {
              ...sms,
              syncState: 'synced' as const,
              receipts: sms.receipts.map((r) =>
                r.status === 'Queued_Offline' ? { ...r, status: 'Sent' as const, statusCode: 100 } : r
              ),
            }
          : sms
      );
      void idbSaveCollection('sms_dispatches', updated);
      return updated;
    });

    await refreshSyncStats();
    setLastNotice(
      language === 'sw'
        ? `Rekodi ${syncedCount} za IndexedDB zimesawazishwa na MongoDB.`
        : `Synchronized ${syncedCount} queued IndexedDB record${syncedCount === 1 ? '' : 's'} into MongoDB.`
    );
  }, [isOnline, language, offlineQueue, persistLocalSnapshot, persistOutbox, refreshSyncStats]);

  // Listen for Service Worker Background Sync messages and auto-sync when connectivity returns
  const syncRef = useRef(syncOfflineQueue);
  useEffect(() => {
    syncRef.current = syncOfflineQueue;
  }, [syncOfflineQueue]);

  const wasOnlineRef = useRef(isOnline);
  const pendingOutboxCount = getPendingCount(offlineQueue);
  useEffect(() => {
    if (!wasOnlineRef.current && isOnline && pendingOutboxCount > 0) {
      void syncRef.current();
    }
    wasOnlineRef.current = isOnline;
  }, [isOnline, pendingOutboxCount]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'PEACENET_TRIGGER_SYNC') {
        void syncRef.current();
      }
    };
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleMessage);
    };
  }, []);

  const cacheAllOfflineRecords = useCallback(async () => {
    await Promise.all([
      idbSaveCollection('organizations', organizations),
      idbSaveCollection('coalition_projects', projects),
      idbSaveCollection('field_reports', reports),
      idbSaveCollection('peace_map_events', events),
      idbSaveCollection('inclusive_forums', forums),
      idbSaveCollection('collision_links', collisions),
      idbSaveCollection('collaboration_tasks', collaborationTasks),
      idbSaveCollection('civic_education_modules', CIVIC_EDUCATION_MODULES),
      idbSaveCollection('sms_dispatches', smsDispatches),
      idbSaveCollection('audit_logs', auditLogs),
    ]);
    await idbSetLastSynced(new Date().toISOString());
    await refreshSyncStats();
    setLastNotice(
      language === 'sw'
        ? 'Kumbukumbu zote za kaunti na miongozo ya elimu ya uraia zimehifadhiwa kwenye IndexedDB.'
        : 'All county observatory records and civic education guides refreshed in IndexedDB for offline rural use.'
    );
  }, [
    auditLogs,
    collaborationTasks,
    collisions,
    events,
    forums,
    language,
    organizations,
    projects,
    refreshSyncStats,
    reports,
    smsDispatches,
  ]);

  const runBackendCollisionAnalysis = useCallback(
    async (report: FieldReport): Promise<BackendCollisionAnalysisResult> => {
      let result: BackendCollisionAnalysisResult;

      if (isOnline) {
        try {
          result = await apiFetch<BackendCollisionAnalysisResult>('/api/collisions/analyze', {
            method: 'POST',
            body: JSON.stringify({ report }),
          });
        } catch {
          result = analyzeFieldReportBackend(report, organizations, projects, forums, {
            source: 'offline_engine',
          });
        }
      } else {
        result = analyzeFieldReportBackend(report, organizations, projects, forums, {
          source: 'offline_engine',
        });
      }

      setLastAnalysisResult(result);

      if (result.collaborationTasks.length > 0) {
        setCollaborationTasks((prev) => {
          const merged = mergeById(prev, result.collaborationTasks).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt)
          );
          persistLocalSnapshot({ collaborationTasks: merged });
          return merged;
        });

        setLastNotice(
          language === 'sw'
            ? `Operesheni za Huduma za Amani zimeunda kazi ${result.collaborationTasks.length} za ushirikiano kwa kaunti ya ${result.county}.`
            : `Peace Service Operations (${result.source === 'backend_api' ? 'MongoDB Engine' : 'Offline Engine'}) generated ${result.collaborationTasks.length} collaboration tasks for ${result.county} County.`
        );
      }

      return result;
    },
    [forums, isOnline, language, organizations, persistLocalSnapshot, projects]
  );

  const submitFieldReport = useCallback(
    async (input: {
      title: string;
      summary: string;
      county: string;
      subCounty: string;
      lat: number;
      lng: number;
      category: ReportCategory;
      priority: ReportPriority;
      channel: ReportChannel;
      forceOfflineQueue?: boolean;
      photoDataUrl?: string;
      photoExifStripped?: boolean;
      photoStrippedSummary?: string;
    }): Promise<FieldReport> => {
      const nowIso = new Date().toISOString();
      const reportId = `rep_${Date.now().toString(36)}`;
      const authorId = user?.uid ?? 'field_monitor_local';
      const tryOnline = !input.forceOfflineQueue && isOnline;

      let uploadedPhotoUrl: string | undefined;
      if (tryOnline && input.photoDataUrl) {
        const uploaded = await uploadMediaDataUrl(input.photoDataUrl, `${reportId}_photo.jpg`);
        if (uploaded) uploadedPhotoUrl = uploaded.url;
      }

      const payload = {
        id: reportId,
        title: input.title.trim().slice(0, 160),
        summary: input.summary.trim().slice(0, 1200),
        county: input.county.trim().slice(0, 64),
        subCounty: input.subCounty.trim().slice(0, 64),
        lat: input.lat,
        lng: input.lng,
        category: input.category,
        priority: input.priority,
        channel: input.channel,
        status: 'new' as const,
        authorId,
        authorName: user?.displayName ?? 'Field Monitor (Local PWA)',
        visibility: 'public' as const,
        photoUrl: uploadedPhotoUrl,
        photoExifStripped: input.photoExifStripped,
        photoStrippedSummary: input.photoStrippedSummary,
      };

      let finalReport: FieldReport = {
        ...payload,
        createdAt: nowIso,
        updatedAt: nowIso,
        syncState: tryOnline ? 'synced' : 'queued',
        photoDataUrl: uploadedPhotoUrl || input.photoDataUrl,
      };

      let serverAnalysis: BackendCollisionAnalysisResult | null = null;

      if (tryOnline) {
        try {
          const res = await apiFetch<{
            report: FieldReport;
            analysis?: BackendCollisionAnalysisResult;
          }>('/api/reports', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          setBackendStatus('connected');
          finalReport = {
            ...res.report,
            photoDataUrl: res.report.photoDataUrl || input.photoDataUrl,
            syncState: 'synced',
          };
          serverAnalysis = res.analysis ?? null;
        } catch {
          finalReport = { ...finalReport, syncState: 'queued' };
          setOfflineQueue((prev) => {
            const next = enqueueMutation(
              prev,
              buildOutboxEntry('field_reports', reportId, 'create', payload, 'merge')
            );
            persistOutbox(next);
            return next;
          });
          void requestBackgroundSync('peacenet-field-sync');
        }
      } else {
        setOfflineQueue((prev) => {
          const next = enqueueMutation(
            prev,
            buildOutboxEntry('field_reports', reportId, 'create', payload, 'merge')
          );
          persistOutbox(next);
          return next;
        });
        void requestBackgroundSync('peacenet-field-sync');
      }

      setReports((prev) => {
        const next = mergeById([finalReport], prev);
        persistLocalSnapshot({ reports: next });
        void idbSaveCollection('field_reports', next);
        return next;
      });

      if (input.photoExifStripped) {
        recordAuditEvent({
          action: 'photo_exif_stripped',
          targetCollection: 'field_reports',
          targetId: finalReport.id,
          county: finalReport.county,
          severity: 'safeguard',
          summary:
            input.photoStrippedSummary ||
            'Stripped EXIF/GPS camera metadata from uploaded field photo prior to queuing.',
        });
      }

      if (serverAnalysis) {
        setLastAnalysisResult(serverAnalysis);
        if (serverAnalysis.collaborationTasks.length > 0) {
          setCollaborationTasks((prev) => {
            const merged = mergeById(prev, serverAnalysis!.collaborationTasks).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
            persistLocalSnapshot({ collaborationTasks: merged });
            return merged;
          });
        }
        setLastNotice(
          `Saved signal to MongoDB — Peace Service Operations generated ${serverAnalysis.collaborationTasks.length} collaboration tasks for ${finalReport.county} County.`
        );
      } else {
        const analysis = await runBackendCollisionAnalysis(finalReport);
        if (!isOnline || input.forceOfflineQueue || finalReport.syncState === 'queued') {
          setLastNotice(
            language === 'sw'
              ? `Foleni ya nje ya mtandao (IndexedDB): Ripoti imehifadhiwa na Operesheni za Huduma za Amani zimeunda kazi ${analysis.collaborationTasks.length}.`
              : `Queued directly in IndexedDB offline outbox — Peace Service Operations generated ${analysis.collaborationTasks.length} local collaboration tasks.`
          );
        }
      }

      return finalReport;
    },
    [
      isOnline,
      language,
      persistLocalSnapshot,
      persistOutbox,
      recordAuditEvent,
      runBackendCollisionAnalysis,
      user,
    ]
  );

  const submitVoiceIncidentLog = useCallback(
    async (input: {
      title: string;
      summary: string;
      county: string;
      subCounty: string;
      lat: number;
      lng: number;
      category: ReportCategory;
      priority: ReportPriority;
      forceOfflineQueue?: boolean;
      audio?: {
        mimeType: string;
        dataUrl: string;
        durationSec: number;
        transcript: string;
        transcribedBy: OfflineAudioClip['transcribedBy'];
      };
    }): Promise<FieldReport> => {
      const created = await submitFieldReport({
        title: input.title,
        summary: input.summary,
        county: input.county,
        subCounty: input.subCounty,
        lat: input.lat,
        lng: input.lng,
        category: input.category,
        priority: input.priority,
        channel: 'voice_desk',
        forceOfflineQueue: input.forceOfflineQueue ?? false,
      });

      if (input.audio) {
        const clipId = `aud_${created.id}`;
        if (isOnline && !input.forceOfflineQueue) {
          void uploadMediaDataUrl(input.audio.dataUrl, `${clipId}.webm`);
        }

        const clip: OfflineAudioClip = {
          id: clipId,
          reportId: created.id,
          county: created.county,
          subCounty: created.subCounty,
          mimeType: input.audio.mimeType,
          dataUrl: input.audio.dataUrl,
          durationSec: input.audio.durationSec,
          transcript: input.audio.transcript,
          transcribedBy: input.audio.transcribedBy,
          createdAt: created.createdAt,
        };

        await idbSaveAudioClip(clip);
        setAudioClips((prev) => [clip, ...prev]);

        setReports((prev) => {
          const updated = prev.map((r) =>
            r.id === created.id
              ? { ...r, audioClipId: clipId, audioDurationSec: clip.durationSec }
              : r
          );
          persistLocalSnapshot({ reports: updated });
          return updated;
        });

        await refreshSyncStats();
      }

      return created;
    },
    [isOnline, persistLocalSnapshot, refreshSyncStats, submitFieldReport]
  );

  const dispatchEmergencySms = useCallback(
    async (input: {
      county: string;
      constituency: string;
      urgency: ReportPriority;
      message: string;
      recipientsInput: string;
      taskforcePresetId?: string;
      forceOfflineQueue?: boolean;
    }): Promise<{
      ok: boolean;
      dispatch?: SmsDispatchRecord;
      gatewayNote?: string;
      error?: string;
    }> => {
      const validation = validateSmsDispatchRequest({
        role,
        county: input.county,
        constituency: input.constituency,
        urgency: input.urgency,
        message: input.message,
        recipientsInput: input.recipientsInput,
        taskforcePresetId: input.taskforcePresetId,
      });

      if (!validation.ok) {
        if (validation.errors.some((err) => err.startsWith('RBAC Denial:'))) {
          recordAuditEvent({
            action: 'rbac_access_denied',
            targetCollection: 'sms_dispatches',
            targetId: 'outbound_sms',
            county: input.county,
            severity: 'warning',
            summary: validation.errors[0],
          });
        }
        return { ok: false, error: validation.errors[0] };
      }

      const nowIso = new Date().toISOString();
      const preset = input.taskforcePresetId
        ? KENYA_TASKFORCE_PRESETS.find((p) => p.id === input.taskforcePresetId)
        : undefined;
      const taskforceLabel = preset?.label ?? `${input.county} Peace Taskforce`;

      if (isOnline && !input.forceOfflineQueue) {
        try {
          const data = await apiFetch<{
            dispatch?: SmsDispatchRecord;
            gatewayNote?: string;
            error?: string;
          }>('/api/sms/dispatch', {
            method: 'POST',
            body: JSON.stringify({
              role,
              county: input.county,
              constituency: input.constituency,
              urgency: input.urgency,
              message: input.message,
              recipientsInput: input.recipientsInput,
              taskforcePresetId: input.taskforcePresetId,
              taskforceLabel,
              senderId: user?.uid ?? role,
            }),
          });

          if (!data.dispatch) {
            return { ok: false, error: data.error ?? 'Failed to dispatch SMS through gateway.' };
          }
          const createdDispatch = data.dispatch;
          setSmsDispatches((prev) => {
            const next = mergeById([createdDispatch], prev);
            void idbSaveCollection('sms_dispatches', next);
            return next;
          });
          setLastNotice(
            `Emergency SMS dispatched & saved to MongoDB for ${createdDispatch.recipientCount} recipients in ${createdDispatch.county} County.`
          );
          return { ok: true, dispatch: createdDispatch, gatewayNote: data.gatewayNote };
        } catch (err) {
          if (err instanceof ApiError && (err.status === 400 || err.status === 403)) {
            return { ok: false, error: err.message };
          }
          // Network unreachable: fall through cleanly to IndexedDB offline outbox
        }
      }

      const offlineId = `sms_${Date.now().toString(36)}`;
      const offlineDispatch: SmsDispatchRecord = {
        id: offlineId,
        county: input.county,
        constituency: input.constituency || input.county,
        urgency: input.urgency,
        taskforceLabel,
        messageBody: validation.sanitizedMessage,
        piiStripped: true,
        senderRole: role,
        senderAlias: maskSenderAlias(user?.uid ?? role),
        channel: 'offline_pwa_outbox',
        segmentCount: validation.segmentCount,
        estimatedCostKes: Number(
          (validation.recipients.length * validation.segmentCount * 0.8).toFixed(2)
        ),
        recipientCount: validation.recipients.length,
        receipts: buildSandboxSmsReceipts(
          validation.recipients,
          validation.segmentCount,
          nowIso,
          true
        ),
        dispatchedAt: nowIso,
        updatedAt: nowIso,
        syncState: 'queued',
      };

      setSmsDispatches((prev) => {
        const next = [offlineDispatch, ...prev];
        void idbSaveCollection('sms_dispatches', next);
        return next;
      });

      const outboxPayload = {
        county: offlineDispatch.county,
        constituency: offlineDispatch.constituency,
        urgency: offlineDispatch.urgency,
        taskforceLabel: offlineDispatch.taskforceLabel,
        messageBody: offlineDispatch.messageBody,
        piiStripped: true,
        senderRole: role,
        senderAlias: offlineDispatch.senderAlias,
        recipientCount: offlineDispatch.recipientCount,
        authorId: user?.uid ?? 'field_monitor_local',
      };

      setOfflineQueue((prev) => {
        const next = enqueueMutation(
          prev,
          buildOutboxEntry('sms_dispatches', offlineId, 'create', outboxPayload, 'merge')
        );
        persistOutbox(next);
        return next;
      });
      void requestBackgroundSync('peacenet-field-sync');

      recordAuditEvent({
        action: 'sms_queued_offline',
        targetCollection: 'sms_dispatches',
        targetId: offlineId,
        county: offlineDispatch.county,
        severity: 'safeguard',
        summary: `Queued offline SMS alert for ${offlineDispatch.county} (${offlineDispatch.recipientCount} recipients) in IndexedDB outbox.`,
      });

      const offlineNote =
        'Device offline — SMS broadcast queued safely in IndexedDB and will transmit automatically on reconnect.';
      setLastNotice(offlineNote);
      return { ok: true, dispatch: offlineDispatch, gatewayNote: offlineNote };
    },
    [isOnline, persistOutbox, recordAuditEvent, role, user?.uid]
  );

  const updateReportStatus = useCallback(
    async (reportId: string, nextStatus: ReportStatus) => {
      const nowIso = new Date().toISOString();
      let targetCounty = 'Kenya';
      setReports((prev) => {
        const next = prev.map((r) => {
          if (r.id === reportId) {
            targetCounty = r.county;
            return {
              ...r,
              status: nextStatus,
              updatedAt: nowIso,
              syncState: isOnline ? ('synced' as const) : ('queued' as const),
            };
          }
          return r;
        });
        persistLocalSnapshot({ reports: next });
        return next;
      });

      let persistedOnline = false;
      if (isOnline) {
        try {
          await apiFetch(`/api/reports/${encodeURIComponent(reportId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus }),
          });
          persistedOnline = true;
        } catch {
          // Fall back to offline queue
        }
      }

      if (!persistedOnline) {
        setOfflineQueue((prev) => {
          const next = enqueueMutation(
            prev,
            buildOutboxEntry(
              'field_reports',
              reportId,
              'update',
              { status: nextStatus, updatedAt: nowIso },
              'merge'
            )
          );
          persistOutbox(next);
          return next;
        });
        void requestBackgroundSync('peacenet-field-sync');
      }

      recordAuditEvent({
        action: 'field_report_status_updated',
        targetCollection: 'field_reports',
        targetId: reportId,
        county: targetCounty,
        severity: 'info',
        summary: `Field signal ${reportId} transitioned to status "${nextStatus}".`,
      });
    },
    [isOnline, persistLocalSnapshot, persistOutbox, recordAuditEvent]
  );

  const activateCollision = useCallback(
    async (rec: CollisionRecommendation): Promise<CollisionLink> => {
      const nowIso = new Date().toISOString();
      const linkId = `col_${Date.now().toString(36)}`;
      const primaryOrg = rec.matchedOrganizations[0].org;
      const authorId = user?.uid ?? 'peacenet_partner_local';

      const payload = {
        id: linkId,
        sourceType: 'field_report' as const,
        sourceId: rec.sourceReport.id,
        targetType: 'organization' as const,
        targetId: primaryOrg.id,
        emergentTitle: rec.emergentTitle.slice(0, 180),
        emergentType: rec.emergentType,
        county: rec.sourceReport.county,
        lat: rec.sourceReport.lat,
        lng: rec.sourceReport.lng,
        synergyScore: rec.synergyScore,
        rationale: rec.rationaleEn.slice(0, 600),
        status: 'activated' as const,
        createdBy: authorId,
        visibility: 'public' as const,
      };

      let newLink: CollisionLink = {
        ...payload,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      let newEvent: PeaceMapEvent = {
        id: `evt_${Date.now().toString(36)}`,
        title: rec.emergentTitle.slice(0, 160),
        eventType:
          rec.emergentType === 'shared_resource_corridor'
            ? 'resource_sharing'
            : 'dialogue_session',
        county: rec.sourceReport.county,
        lat: rec.sourceReport.lat,
        lng: rec.sourceReport.lng,
        status: 'active',
        linkedReportId: rec.sourceReport.id,
        participantsCount: 45,
        emergentOutcome: rec.rationaleEn.slice(0, 500),
        authorId,
        visibility: 'public',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      let persistedOnline = false;
      if (isOnline) {
        try {
          const res = await apiFetch<{ collision: CollisionLink; event: PeaceMapEvent }>(
            '/api/collisions/activate',
            {
              method: 'POST',
              body: JSON.stringify(payload),
            }
          );
          newLink = res.collision;
          newEvent = res.event;
          persistedOnline = true;
        } catch {
          // Fall back to IndexedDB outbox
        }
      }

      if (!persistedOnline) {
        setOfflineQueue((prev) => {
          const next = enqueueMutation(
            prev,
            buildOutboxEntry('collision_links', linkId, 'create', payload, 'merge')
          );
          persistOutbox(next);
          return next;
        });
        void requestBackgroundSync('peacenet-field-sync');
      }

      setCollisions((prev) => {
        const next = mergeById([newLink], prev);
        persistLocalSnapshot({ collisions: next });
        return next;
      });

      setEvents((prev) => {
        const next = mergeById([newEvent], prev);
        persistLocalSnapshot({ events: next });
        return next;
      });

      setReports((prev) => {
        const next = prev.map((r) =>
          r.id === rec.sourceReport.id
            ? { ...r, status: 'linked_taskforce' as const, updatedAt: nowIso }
            : r
        );
        persistLocalSnapshot({ reports: next });
        return next;
      });

      setLastNotice(
        language === 'sw'
          ? `Operesheni ya Huduma za Amani imeanzishwa: ${rec.emergentTitleSw}`
          : `Peace Service Operation Activated: ${rec.emergentTitle}`
      );
      return newLink;
    },
    [isOnline, language, persistLocalSnapshot, persistOutbox, user?.uid]
  );

  const advanceTaskStatus = useCallback(
    async (taskId: string, nextStatus: CollaborationTaskStatus) => {
      const nowIso = new Date().toISOString();
      let taskCounty = 'Kenya';
      setCollaborationTasks((prev) => {
        const next = prev.map((task) => {
          if (task.id === taskId) {
            taskCounty = task.county;
            return {
              ...task,
              status: nextStatus,
              updatedAt: nowIso,
              syncState: isOnline ? ('synced' as const) : ('queued' as const),
            };
          }
          return task;
        });
        persistLocalSnapshot({ collaborationTasks: next });
        return next;
      });

      let persistedOnline = false;
      if (isOnline) {
        try {
          await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus }),
          });
          persistedOnline = true;
        } catch {
          // Fall back to offline queue
        }
      }

      if (!persistedOnline) {
        setOfflineQueue((prev) => {
          const next = enqueueMutation(
            prev,
            buildOutboxEntry(
              'collaboration_tasks',
              taskId,
              'update',
              { status: nextStatus, updatedAt: nowIso },
              'merge'
            )
          );
          persistOutbox(next);
          return next;
        });
      }

      recordAuditEvent({
        action: 'coalition_task_updated',
        targetCollection: 'collaboration_tasks',
        targetId: taskId,
        county: taskCounty,
        severity: 'info',
        summary: `Coalition task ${taskId} updated to "${nextStatus}".`,
      });

      setLastNotice(
        language === 'sw'
          ? `Hali ya kazi ya ushirikiano imesasishwa hadi "${nextStatus.replace('_', ' ')}".`
          : `Collaboration task status updated to "${nextStatus.replace('_', ' ')}".`
      );
    },
    [isOnline, language, persistLocalSnapshot, persistOutbox, recordAuditEvent]
  );

  const toggleTaskChecklistItem = useCallback(
    async (taskId: string, checklistId: string) => {
      const nowIso = new Date().toISOString();
      setCollaborationTasks((prev) => {
        const next = prev.map((task) =>
          task.id === taskId
            ? {
                ...task,
                checklist: task.checklist.map((item) =>
                  item.id === checklistId ? { ...item, done: !item.done } : item
                ),
                updatedAt: nowIso,
                syncState: isOnline ? ('synced' as const) : ('queued' as const),
              }
            : task
        );
        persistLocalSnapshot({ collaborationTasks: next });
        return next;
      });

      let persistedOnline = false;
      if (isOnline) {
        try {
          await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ toggledChecklistId: checklistId }),
          });
          persistedOnline = true;
        } catch {
          // Queue offline
        }
      }

      if (!persistedOnline) {
        setOfflineQueue((prev) => {
          const next = enqueueMutation(
            prev,
            buildOutboxEntry(
              'collaboration_tasks',
              taskId,
              'update',
              { toggledChecklistId: checklistId, updatedAt: nowIso },
              'merge'
            )
          );
          persistOutbox(next);
          return next;
        });
      }
    },
    [isOnline, persistLocalSnapshot, persistOutbox]
  );

  const addForumVoice = useCallback(
    async (forumId: string, voiceNote: string, speakerGroup: string) => {
      const cleaned = voiceNote.trim().slice(0, 280);
      if (cleaned.length < 6) return;
      const nowIso = new Date().toISOString();

      setForums((prev) => {
        const next = prev.map((f) =>
          f.id === forumId
            ? {
                ...f,
                replyCount: f.replyCount + 1,
                consensusSummary: `${f.consensusSummary} Latest (${speakerGroup}): "${cleaned}"`.slice(0, 600),
                updatedAt: nowIso,
              }
            : f
        );
        persistLocalSnapshot({ forums: next });
        return next;
      });

      let persistedOnline = false;
      if (isOnline) {
        try {
          const res = await apiFetch<{ forum: InclusiveForum }>(
            `/api/forums/${encodeURIComponent(forumId)}/voices`,
            {
              method: 'POST',
              body: JSON.stringify({ voiceNote: cleaned, speakerGroup }),
            }
          );
          if (res.forum) {
            setForums((prev) => prev.map((f) => (f.id === forumId ? res.forum : f)));
          }
          persistedOnline = true;
        } catch {
          // Queue offline
        }
      }

      if (!persistedOnline) {
        setOfflineQueue((prev) => {
          const next = enqueueMutation(
            prev,
            buildOutboxEntry(
              'inclusive_forums',
              forumId,
              'update',
              { speakerGroup, latestVoiceExcerpt: cleaned.slice(0, 120), updatedAt: nowIso },
              'merge'
            )
          );
          persistOutbox(next);
          return next;
        });
      }

      setLastNotice(
        language === 'sw'
          ? 'Sauti ya jamii imerekodiwa kwenye baraza jumuishi.'
          : 'Community voice recorded in the inclusive forum consensus.'
      );
    },
    [isOnline, language, persistLocalSnapshot, persistOutbox]
  );

  const appendPolicyMessage = useCallback((message: PolicyAssistantMessage) => {
    setPolicyMessages((prev) => [...prev, message]);
  }, []);

  const clearPolicyMessages = useCallback(() => {
    setPolicyMessages([]);
  }, []);

  const handleEmailSignIn = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiFetch<{ user: AuthUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setUser(res.user);
        setRole(mapAuthRoleToUiRole(res.user.role));
        setBackendStatus('connected');
        broadcastSessionEvent('LOGIN');
        void hydrateFromBackend();
        setLastNotice(
          language === 'sw'
            ? `Karibu ${res.user.displayName} — umeunganishwa na PeaceNet MongoDB.`
            : `Signed in as ${res.user.displayName} (${res.user.role.replace('_', ' ')}).`
        );
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to sign in. Ensure the Express server is running on port 5000.';
        return { ok: false, error: msg };
      }
    },
    [hydrateFromBackend, language]
  );

  const handleRegister = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
      county: string;
      languagePref: LanguageCode;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiFetch<{ user: AuthUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        setUser(res.user);
        setRole(mapAuthRoleToUiRole(res.user.role));
        setBackendStatus('connected');
        broadcastSessionEvent('LOGIN');
        void hydrateFromBackend();
        setLastNotice(`Account created and signed in as ${res.user.displayName}.`);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to register account.';
        return { ok: false, error: msg };
      }
    },
    [hydrateFromBackend]
  );

  const handleGoogleSignIn = useCallback(async () => {
    setAuthModalOpen(true);
  }, []);

  const clearAuthenticatedClientState = useCallback(() => {
    setUser(null);
    setRole('public_visitor');
    setAuditLogs([]);
    setSmsDispatches([]);
    purgeClientSensitiveCaches();
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local state regardless
    }
    clearAuthenticatedClientState();
    broadcastSessionEvent('LOGOUT', 'Signed out in another tab.');
    setLastNotice(
      language === 'sw'
        ? 'Umetoka kwenye akaunti kwa usalama (rasimu za nje ya mtandao zimehifadhiwa).'
        : 'Signed out cleanly. Staff caches cleared; unsynced field drafts remain safe.'
    );
  }, [clearAuthenticatedClientState, language]);

  // Synchronize sign-out, revocation, and sign-in across open browser tabs
  useEffect(() => {
    return subscribeSessionEvents((evt) => {
      if (
        evt.type === 'LOGOUT' ||
        evt.type === 'SESSION_REVOKED' ||
        evt.type === 'SESSION_EXPIRED'
      ) {
        clearAuthenticatedClientState();
        setLastNotice(evt.reason || 'Signed out in another tab.');
      } else if (evt.type === 'LOGIN' || evt.type === 'ROLE_UPDATED') {
        void hydrateFromBackend();
      }
    });
  }, [clearAuthenticatedClientState, hydrateFromBackend]);

  const pendingSyncCount = useMemo(() => getPendingCount(offlineQueue), [offlineQueue]);

  const value = useMemo<PeaceNetContextValue>(
    () => ({
      user,
      authReady,
      authModalOpen,
      setAuthModalOpen,
      backendStatus,
      role,
      canSwitchWorkspaceRole,
      setRole: handleRoleChange,
      language,
      setLanguage,
      highContrast,
      setHighContrast,
      lowBandwidth,
      setLowBandwidth,
      simulatedOffline,
      setSimulatedOffline,
      isOnline,
      selectedRegion,
      setSelectedRegion,
      selectedCounty,
      setSelectedCounty,
      organizations,
      reports,
      events,
      projects,
      forums,
      metrics,
      collisions,
      collaborationTasks,
      lastAnalysisResult,
      policyMessages,
      appendPolicyMessage,
      clearPolicyMessages,
      offlineQueue,
      audioClips,
      auditLogs,
      smsDispatches,
      pendingSyncCount,
      syncStats,
      refreshSyncStats,
      lastNotice,
      notifyUser: (msg: string) => setLastNotice(msg),
      clearNotice: () => setLastNotice(null),
      recordAuditEvent,
      handleEmailSignIn,
      handleRegister,
      handleGoogleSignIn,
      handleSignOut,
      submitFieldReport,
      submitVoiceIncidentLog,
      dispatchEmergencySms,
      updateReportStatus,
      runBackendCollisionAnalysis,
      activateCollision,
      advanceTaskStatus,
      toggleTaskChecklistItem,
      addForumVoice,
      syncOfflineQueue,
      cacheAllOfflineRecords,
    }),
    [
      activateCollision,
      addForumVoice,
      advanceTaskStatus,
      appendPolicyMessage,
      audioClips,
      auditLogs,
      authModalOpen,
      authReady,
      backendStatus,
      cacheAllOfflineRecords,
      canSwitchWorkspaceRole,
      clearPolicyMessages,
      collaborationTasks,
      collisions,
      dispatchEmergencySms,
      events,
      forums,
      handleEmailSignIn,
      handleGoogleSignIn,
      handleRegister,
      handleRoleChange,
      handleSignOut,
      highContrast,
      isOnline,
      language,
      lastAnalysisResult,
      lastNotice,
      lowBandwidth,
      metrics,
      offlineQueue,
      organizations,
      pendingSyncCount,
      policyMessages,
      projects,
      recordAuditEvent,
      refreshSyncStats,
      reports,
      role,
      runBackendCollisionAnalysis,
      selectedCounty,
      selectedRegion,
      simulatedOffline,
      smsDispatches,
      submitFieldReport,
      submitVoiceIncidentLog,
      syncOfflineQueue,
      syncStats,
      toggleTaskChecklistItem,
      updateReportStatus,
      user,
    ]
  );

  return <PeaceNetContext.Provider value={value}>{children}</PeaceNetContext.Provider>;
}

export function usePeaceNet() {
  const ctx = useContext(PeaceNetContext);
  if (!ctx) {
    throw new Error('usePeaceNet must be used within PeaceNetProvider');
  }
  return ctx;
}
