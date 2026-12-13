'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Database,
  GitCompare,
  HardDrive,
  Mic,
  RefreshCw,
  Shield,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { TRANSLATIONS } from '@/lib/i18n';
import {
  computeRetryDelayMs,
  idbLoadConflicts,
  idbSaveConflicts,
  resolveSyncConflict,
} from '@/lib/indexeddb-sync';
import { formatEastAfricaTime } from '@/lib/utils';
import type {
  IndexedDBSyncStats,
  LanguageCode,
  OfflineAudioClip,
  OfflineQueueItem,
  SyncConflictPolicy,
  SyncConflictRecord,
} from '@/lib/types';
import { Button, MetricCell, SectionHeader, Surface } from './ui/primitives';

export function OfflineSyncManager({
  isOnline,
  simulatedOffline,
  onToggleSimulatedOffline,
  offlineQueue,
  audioClips = [],
  syncStats,
  language,
  onSyncNow,
  onRefreshCache,
}: {
  isOnline: boolean;
  simulatedOffline: boolean;
  onToggleSimulatedOffline: () => void;
  offlineQueue: OfflineQueueItem[];
  audioClips?: OfflineAudioClip[];
  syncStats: IndexedDBSyncStats;
  language: LanguageCode;
  onSyncNow: () => Promise<void>;
  onRefreshCache: () => Promise<void>;
}) {
  const t = TRANSLATIONS[language];
  const [syncing, setSyncing] = useState(false);
  const [caching, setCaching] = useState(false);
  const [defaultPolicy, setDefaultPolicy] = useState<SyncConflictPolicy>('merge');
  const [conflicts, setConflicts] = useState<SyncConflictRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    void idbLoadConflicts().then((loaded) => {
      if (!cancelled) setConflicts(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSimulateConflict = () => {
    const now = Date.now();
    const simulated: SyncConflictRecord = {
      id: `conf_${now.toString(36)}`,
      collection: 'field_reports',
      docId: 'rep_baringo_borehole_sync',
      county: 'Baringo',
      fieldSummary: 'Chemolingot borehole timetable edited offline by rural monitor while Nairobi desk updated verification status.',
      localUpdatedAt: new Date(now - 60_000).toISOString(),
      remoteUpdatedAt: new Date(now - 15_000).toISOString(),
      localPayload: {
        status: 'triaged',
        priority: 'urgent',
        summary: 'Local offline update: Elders requested dusk mediation at Chemolingot borehole.',
        updatedAt: new Date(now - 60_000).toISOString(),
      },
      remotePayload: {
        status: 'linked_taskforce',
        priority: 'elevated',
        summary: 'Secretariat cloud update: Kerio Valley CBO notified and PII verified clean.',
        updatedAt: new Date(now - 15_000).toISOString(),
      },
      status: 'unresolved',
    };
    const next = [simulated, ...conflicts];
    setConflicts(next);
    void idbSaveConflicts(next);
  };

  const handleResolveConflict = (conflictId: string, policy: SyncConflictPolicy) => {
    const next = conflicts.map((c) => {
      if (c.id !== conflictId) return c;
      resolveSyncConflict(
        { ...c.localPayload, updatedAt: c.localUpdatedAt },
        { ...c.remotePayload, updatedAt: c.remoteUpdatedAt },
        policy
      );
      return {
        ...c,
        status: 'resolved' as const,
        appliedPolicy: policy,
        resolvedAt: new Date().toISOString(),
      };
    });
    setConflicts(next);
    void idbSaveConflicts(next);
  };

  const unresolvedConflictsCount = conflicts.filter((c) => c.status === 'unresolved').length;

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setSyncing(false);
    }
  };

  const handleCache = async () => {
    setCaching(true);
    try {
      await onRefreshCache();
    } finally {
      setCaching(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.sections.offlineSyncTitle}
        description={t.sections.offlineSyncDesc}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" disabled={caching} onClick={() => void handleCache()}>
              <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {caching
                  ? language === 'sw'
                    ? 'Inahifadhi...'
                    : 'Caching...'
                  : language === 'sw'
                    ? 'Hifadhi Kumbukumbu Zote'
                    : 'Refresh Local Cache'}
              </span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!isOnline || syncing}
              onClick={() => void handleSync()}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {syncing
                  ? language === 'sw'
                    ? 'Inasawazisha...'
                    : 'Syncing...'
                  : t.accessibility.syncNow}
              </span>
            </Button>
          </div>
        }
      />

      {/* IndexedDB & PWA Telemetry Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCell
          label={language === 'sw' ? 'Hifadhidata ya Ndani' : 'Local Database Engine'}
          value={syncStats.engine === 'indexeddb' ? 'IndexedDB' : 'Memory Fallback'}
          subtext={syncStats.dbName}
          emphasis="forest"
        />
        <MetricCell
          label={language === 'sw' ? 'Rekodi Zilizohifadhiwa' : 'Cached County Records'}
          value={syncStats.cachedRecordsCount}
          subtext={
            language === 'sw'
              ? `${syncStats.cachedAudioClipsCount} klipu za sauti za IndexedDB`
              : `${syncStats.cachedAudioClipsCount} voice audio clips cached locally`
          }
          emphasis="forest"
        />
        <MetricCell
          label={language === 'sw' ? 'Foleni ya Usawazishaji' : 'Pending Outbox Mutations'}
          value={offlineQueue.length}
          subtext={
            offlineQueue.length === 0
              ? t.accessibility.allSynced
              : language === 'sw'
                ? 'Zitasawazishwa mtandao ukirejea'
                : 'Write-ahead queue awaiting push'
          }
          emphasis={offlineQueue.length > 0 ? 'ochre' : 'default'}
        />
        <MetricCell
          label={language === 'sw' ? 'Huduma ya PWA (SW)' : 'PWA Service Worker'}
          value={syncStats.swStatus === 'active' ? 'Active (v3)' : syncStats.swStatus}
          subtext={
            syncStats.backgroundSyncSupported
              ? 'Background Sync API Ready'
              : 'Foreground & Reconnect Sync Ready'
          }
        />
      </div>

      {/* Connectivity & Rural Field Drill Control */}
      <Surface className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          {isOnline ? (
            <Wifi className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <WifiOff className="w-5 h-5 text-[var(--ochre)] shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              {isOnline
                ? language === 'sw'
                  ? 'Mtandao Umeunganishwa — Usawazishaji Hai'
                  : 'Connected — Live IndexedDB & Cloud Sync Ready'
                : language === 'sw'
                  ? 'Hali ya Nje ya Mtandao — Foleni ya IndexedDB Imewashwa'
                  : 'Offline Mode Active — Local IndexedDB Outbox Capturing Field Signals'}
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-1 leading-relaxed">
              {syncStats.lastSyncedAt
                ? `${language === 'sw' ? 'Usawazishaji wa mwisho:' : 'Last synchronized:'} ${formatEastAfricaTime(syncStats.lastSyncedAt)}`
                : language === 'sw'
                  ? 'Washia jaribio la nje ya mtandao kupima utendaji wa mashinani (2G/3G).'
                  : 'Toggle Rural Offline Drill to test logging field signals with zero network connectivity and syncing them afterward.'}
            </p>
          </div>
        </div>
        <Button
          variant={simulatedOffline ? 'ochre' : 'secondary'}
          size="sm"
          onClick={onToggleSimulatedOffline}
        >
          {simulatedOffline ? (
            <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {simulatedOffline
              ? language === 'sw'
                ? 'Rejesha Mtandao'
                : 'Reconnect Network'
              : language === 'sw'
                ? 'Jaribu Nje ya Mtandao'
                : 'Simulate Rural Offline Drill'}
          </span>
        </Button>
      </Surface>

      {/* Durable Sync Outbox Table */}
      <Surface className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              {language === 'sw' ? 'Foleni ya Mabadiliko ya IndexedDB (sync_outbox)' : 'IndexedDB Write-Ahead Outbox (sync_outbox)'}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="sync-conflict-policy" className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Conflict Strategy:</span>
            </label>
            <select
              id="sync-conflict-policy"
              value={defaultPolicy}
              onChange={(e) => setDefaultPolicy(e.target.value as SyncConflictPolicy)}
              className="text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] px-2.5 py-1 text-[var(--ink)] font-medium"
            >
              <option value="merge">Field-Level Smart Merge (Recommended)</option>
              <option value="client_wins">Field Monitor Local Priority (Client Wins)</option>
              <option value="server_wins">Nairobi Secretariat Authority (Server Wins)</option>
            </select>
          </div>
        </div>

        {offlineQueue.length === 0 ? (
          <div className="py-6 flex items-center gap-3 text-sm text-[var(--ink-muted)]">
            <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0" aria-hidden="true" />
            <span>
              {language === 'sw'
                ? 'Hakuna rekodi zinazosubiri kwenye foleni ya IndexedDB. Mabadiliko yote yamesawazishwa.'
                : 'No pending mutations in the IndexedDB outbox. All rural field records and Peace Service Operations updates are synchronized.'}
            </span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--ink-muted)]">
                  <th className="py-2 pr-4 font-medium">Collection / Doc ID</th>
                  <th className="py-2 pr-4 font-medium">Operation</th>
                  <th className="py-2 pr-4 font-medium">Policy</th>
                  <th className="py-2 pr-4 font-medium">Retries & Backoff</th>
                  <th className="py-2 pr-4 font-medium">Queued At (EAT)</th>
                  <th className="py-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {offlineQueue.map((item) => {
                  const retries = item.retryCount ?? 0;
                  const nextBackoffSec = Math.round(computeRetryDelayMs(retries) / 1000);
                  return (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-4 font-mono text-[var(--ink)]">
                        {item.collection}/{item.docId}
                      </td>
                      <td className="py-2.5 pr-4 capitalize text-[var(--ink-muted)]">
                        {item.operation}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[var(--ink-muted)]">
                        {item.conflictPolicy ?? 'merge'}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[var(--ink-muted)]">
                        {retries} ({nextBackoffSec}s backoff)
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[var(--ink-muted)]">
                        {formatEastAfricaTime(item.createdAt)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-[var(--ochre)]">
                        {item.status}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      {/* Conflict Resolution & Reconciliation Desk (IndexedDB sync_conflicts) */}
      <Surface className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                {language === 'sw'
                  ? 'Utatuzi wa Migongano ya Usawazishaji (IndexedDB sync_conflicts)'
                  : 'Offline/Online Sync Conflict Resolution Desk'}
              </h3>
              <p className="text-xs text-[var(--ink-muted)]">
                Reconcile diverging rural offline edits with Nairobi Secretariat updates when connectivity returns.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
              {unresolvedConflictsCount} unresolved
            </span>
            <Button variant="secondary" size="sm" onClick={handleSimulateConflict}>
              <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Test Sync Conflict</span>
            </Button>
          </div>
        </div>

        {conflicts.length === 0 ? (
          <div className="py-3 flex items-center gap-3 text-xs text-[var(--ink-muted)]">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
            <span>
              Zero unresolved sync conflicts. Active policy ({defaultPolicy.replace('_', ' ')}) automatically reconciles timestamped edits on reconnect.
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            {conflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="p-4 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[var(--ink)]">
                    {conflict.county} · <span className="font-mono font-normal">{conflict.docId}</span>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-semibold ${
                      conflict.status === 'resolved' ? 'text-[var(--accent)]' : 'text-[var(--ochre)]'
                    }`}
                  >
                    {conflict.status === 'resolved'
                      ? `Resolved (${conflict.appliedPolicy})`
                      : 'Awaiting Resolution'}
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-muted)]">{conflict.fieldSummary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded border border-[var(--border)] bg-[var(--surface)] space-y-1">
                    <div className="font-semibold text-[var(--ink)]">Local Rural Device Edit</div>
                    <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                      {formatEastAfricaTime(conflict.localUpdatedAt)} · Priority: {String(conflict.localPayload.priority)}
                    </div>
                    <p className="text-[var(--ink-muted)]">{String(conflict.localPayload.summary)}</p>
                  </div>
                  <div className="p-3 rounded border border-[var(--border)] bg-[var(--surface)] space-y-1">
                    <div className="font-semibold text-[var(--ink)]">Remote Secretariat Record</div>
                    <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                      {formatEastAfricaTime(conflict.remoteUpdatedAt)} · Priority: {String(conflict.remotePayload.priority)}
                    </div>
                    <p className="text-[var(--ink-muted)]">{String(conflict.remotePayload.summary)}</p>
                  </div>
                </div>

                {conflict.status === 'unresolved' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleResolveConflict(conflict.id, 'merge')}
                    >
                      Apply Smart Merge
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleResolveConflict(conflict.id, 'client_wins')}
                    >
                      Keep Local Monitor Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleResolveConflict(conflict.id, 'server_wins')}
                    >
                      Accept Secretariat Version
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Surface>

      {/* Locally Stored Offline Voice Recordings (IndexedDB audio_clips) */}
      <Surface className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Rekodi za Sauti za Nje ya Mtandao (IndexedDB audio_clips)'
                : 'Offline Dictated Voice Clips (IndexedDB audio_clips)'}
            </h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
            {audioClips.length} {language === 'sw' ? 'klipu' : 'clips'}
          </span>
        </div>

        {audioClips.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)] py-2 leading-relaxed">
            {language === 'sw'
              ? 'Hakuna rekodi za sauti zilizohifadhiwa kwenye kifaa bado. Tumia kirekodi sauti kwenye Ishara za Nyanjani kurekodi ripoti haraka hata bila mtandao.'
              : 'No local voice incident clips stored yet. Use the Voice Incident Dictation recorder in Field Signals to capture quick microphone logs directly into IndexedDB.'}
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {audioClips.map((clip) => (
              <div
                key={clip.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-medium text-[var(--ink)]">
                    {clip.county} / {clip.subCounty}{' '}
                    <span className="font-mono text-[var(--ink-muted)] font-normal">
                      · {clip.durationSec}s · {clip.transcribedBy.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] line-clamp-2 max-w-2xl">
                    {clip.transcript}
                  </p>
                  <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                    {formatEastAfricaTime(clip.createdAt)} · Report {clip.reportId}
                  </div>
                </div>
                <audio controls src={clip.dataUrl} className="h-8 max-w-xs shrink-0" />
              </div>
            ))}
          </div>
        )}
      </Surface>
    </div>
  );
}
