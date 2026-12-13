'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  RefreshCw,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { usePWAInstall } from '@/hooks/use-pwa-install';
import { Button } from './ui/primitives';

export function PWAInstallButton({
  language,
}: {
  language: 'en' | 'sw';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <Button
        variant="secondary"
        size="sm"
        onClick={() => void install()}
        className="w-full justify-start"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{language === 'sw' ? 'Sakinisha Programu (PWA)' : 'Install Offline App'}</span>
      </Button>
    );
  }

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setShowGuide(true)}
        className="w-full justify-start"
      >
        <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          {isIOS
            ? language === 'sw'
              ? 'Sakinisha kwenye iOS'
              : 'Install on iOS'
            : language === 'sw'
              ? 'Hifadhi kwa Simu (PWA)'
              : 'Offline PWA Guide'}
        </span>
      </Button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/45 p-3 sm:p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-md my-auto max-h-[90dvh] overflow-y-auto rounded-lg bg-[var(--surface)] border border-[var(--border)] p-5 sm:p-6">
            <h3 id="pwa-guide-title" className="text-lg font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Sakinisha PeaceNet Kenya kwa Matumizi Nje ya Mtandao'
                : 'Install PeaceNet Kenya for Offline Field Use'}
            </h3>
            <p className="mt-2 text-sm text-[var(--ink-muted)] leading-relaxed">
              {isIOS
                ? language === 'sw'
                  ? '1. Bonyeza kitufe cha Shiriki (Share) kwenye Safari. 2. Chagua "Add to Home Screen" ili kutumia PeaceNet bila mtandao.'
                  : '1. Tap the Share button in Safari. 2. Choose "Add to Home Screen" to launch PeaceNet Kenya as an offline field app.'
                : language === 'sw'
                  ? 'Fungua menyu ya kivinjari chako na uchague "Install App" au "Add to Home Screen". Ripoti za nyanjani zitahifadhiwa na kusawazishwa mtandao ukirejea.'
                  : 'Open your browser menu and select "Install App" or "Add to Home Screen". Field reports stay queued on your device and sync automatically when connectivity returns.'}
            </p>
            <div className="mt-5 flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setShowGuide(false)}>
                {language === 'sw' ? 'Funga' : 'Close'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner({
  isOnline,
  pendingCount,
  language,
  onSyncNow,
}: {
  isOnline: boolean;
  pendingCount: number;
  language: 'en' | 'sw';
  onSyncNow: () => void;
}) {
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="px-4 sm:px-6 lg:px-8 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--ochre-soft)] text-[var(--ink)]"
    >
      <div className="flex items-center gap-2 min-w-0">
        <WifiOff className="w-4 h-4 text-[var(--ochre)] shrink-0" aria-hidden="true" />
        <span className="font-medium">
          {language === 'sw'
            ? `Hali ya Nje ya Mtandao — Ripoti zinahifadhiwa kwenye kifaa${pendingCount > 0 ? ` (${pendingCount} zinasubiri)` : ''}.`
            : `Offline Field Mode — Cached observatory active; entries queue locally${pendingCount > 0 ? ` (${pendingCount} queued)` : ''}.`}
        </span>
      </div>
      {pendingCount > 0 && (
        <Button variant="ochre" size="sm" onClick={onSyncNow}>
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{language === 'sw' ? 'Sawazisha' : 'Retry Sync'}</span>
        </Button>
      )}
    </div>
  );
}

export function FloatingNetworkSyncWidget({
  isOnline,
  simulatedOffline,
  pendingCount,
  language,
  onSyncNow,
  onOpenSyncQueue,
}: {
  isOnline: boolean;
  simulatedOffline: boolean;
  pendingCount: number;
  language: 'en' | 'sw';
  onSyncNow: () => void;
  onOpenSyncQueue: () => void;
}) {
  const [syncing, setSyncing] = useState(false);

  const handleManualSync = () => {
    if (!isOnline) return;
    setSyncing(true);
    onSyncNow();
    setTimeout(() => setSyncing(false), 600);
  };

  const statusText = !isOnline
    ? simulatedOffline
      ? language === 'sw'
        ? 'Jaribio la Nje ya Mtandao'
        : 'Simulated Offline'
      : language === 'sw'
        ? 'Nje ya Mtandao'
        : 'Offline Mode'
    : language === 'sw'
      ? 'Mtandaoni'
      : 'Online';

  const queueText =
    pendingCount > 0
      ? language === 'sw'
        ? `${pendingCount} zinasubiri`
        : `${pendingCount} queued`
      : language === 'sw'
        ? 'Imesawazishwa'
        : 'All synced';

  return (
    <aside
      aria-label={language === 'sw' ? 'Hali ya mtandao na usawazishaji' : 'Network status and offline sync'}
      data-testid="floating-network-sync-widget"
      className="fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)]"
    >
      <div
        role="status"
        aria-live="polite"
        className={`flex flex-wrap items-center gap-2.5 px-3.5 py-2.5 rounded-lg border shadow-md bg-[var(--surface)] text-xs ${
          !isOnline
            ? 'border-[var(--ochre)]/60'
            : pendingCount > 0
              ? 'border-[var(--accent)]/60'
              : 'border-[var(--border)]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isOnline ? (
            <Wifi className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
          ) : (
            <WifiOff className="w-4 h-4 text-[var(--ochre)] shrink-0" aria-hidden="true" />
          )}
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-semibold text-[var(--ink)]">{statusText}</span>
            <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>
            <span
              data-testid="floating-sync-queue-count"
              className={`font-mono font-semibold tabular-nums inline-flex items-center gap-1 ${
                pendingCount > 0 ? 'text-[var(--ochre)]' : 'text-[var(--accent)]'
              }`}
            >
              {pendingCount === 0 && (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              {queueText}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="floating-sync-now-btn"
            disabled={!isOnline || syncing}
            onClick={handleManualSync}
            title={
              !isOnline
                ? 'Reconnect to network to flush queued IndexedDB mutations'
                : 'Flush queued IndexedDB mutations to cloud & SMS gateway'
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-h-[32px] ${
              pendingCount > 0 && isOnline
                ? 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
                : 'bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{language === 'sw' ? 'Sawazisha' : 'Sync Now'}</span>
          </button>

          <button
            type="button"
            data-testid="floating-view-queue-btn"
            onClick={onOpenSyncQueue}
            aria-label={language === 'sw' ? 'Fungua foleni ya usawazishaji' : 'Open offline sync queue'}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer min-h-[32px]"
          >
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{language === 'sw' ? 'Foleni' : 'Queue'}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

