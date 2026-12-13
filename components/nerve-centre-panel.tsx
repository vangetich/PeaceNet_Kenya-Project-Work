'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  EyeOff,
  GitMerge,
  Handshake,
  Layers,
  MapPin,
  MessageSquareText,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import { ALL_47_KENYA_COUNTIES, findKenyaCounty47 } from '@/lib/kenya-counties-47';
import { KENYA_REGIONS } from '@/lib/kenya-regions';
import {
  buildNerveCollisionPackage,
  computeKenya47Snapshots,
  NERVE_CATEGORY_META,
  parseAfricasTalkingWebhook,
  SEED_NERVE_CENTRE_ALERTS,
  stripMonitorPii,
  type NerveCentreAlert,
  type NerveCentreCategory,
  type NerveCollisionPackage,
  type NerveMapLayer,
} from '@/lib/nerve-centre';
import { idbLoadCollection, idbSaveCollection } from '@/lib/indexeddb-sync';
import { apiFetch, getPeaceNetSocket } from '@/lib/api-client';
import { formatEastAfricaTime } from '@/lib/utils';
import type {
  CoalitionProject,
  InclusiveForum,
  KenyaRegion,
  LanguageCode,
  Organization,
  ReportPriority,
  FieldReport,
} from '@/lib/types';
import { usePeaceNet } from './peacenet-provider';
import { SmsDispatchPanel } from './sms-dispatch-panel';
import { Button, MetricCell, SectionHeader, Surface } from './ui/primitives';

function projectKenya47(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - 33.7) / (42.1 - 33.7)) * 392 + 34;
  const y = ((5.0 - lat) / (5.0 - -4.8)) * 432 + 34;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

const KENYA_NATIONAL_OUTLINE =
  'M 94 58 L 150 36 L 222 76 L 314 92 L 386 102 L 414 144 L 388 202 L 386 306 L 404 360 L 358 416 L 308 466 L 250 434 L 192 394 L 116 346 L 68 294 L 58 240 L 80 188 L 74 126 Z';

type NerveSubTab = 'map_collision' | 'verification_queue' | 'sms_simulator' | 'sms_dispatch';

const SMS_SIMULATOR_PRESETS: Array<{
  label: string;
  county: string;
  constituency: string;
  urgency: ReportPriority;
  category: NerveCentreCategory;
  from: string;
  text: string;
}> = [
  {
    label: '2007-Style Rumour Alert (Nakuru)',
    county: 'Nakuru',
    constituency: 'Molo',
    urgency: 'urgent',
    category: 'rumour',
    from: '+254722104882',
    text: 'Urgent rumour spreading on boda stage in Molo claiming evening roadblock near Turi. Contact James Njoroge 0722104882 to verify with elders.',
  },
  {
    label: 'Pastoralist Water Tension (Turkana)',
    county: 'Turkana',
    constituency: 'Turkana South',
    urgency: 'elevated',
    category: 'tension',
    from: '+254710993412',
    text: 'Rising grazing tension near Kainuk river crossing after dry week; youth herders requesting elders mediation circle before weekend market.',
  },
  {
    label: 'Community Peace Milestone (Lamu)',
    county: 'Lamu',
    constituency: 'Lamu West',
    urgency: 'observe',
    category: 'peace_milestone',
    from: '+254733801220',
    text: 'Peace Milestone: Inter-faith clerics, fishermen, and farmers in Lamu West signed a 12-month joint land and market harmony accord today.',
  },
  {
    label: 'GBV / Safe Route Alert (Migori)',
    county: 'Migori',
    constituency: 'Kuria West',
    urgency: 'urgent',
    category: 'gbv_security',
    from: '+254701552319',
    text: 'Confidential GBV and evening footpath security concern near Kehancha market; witness ID 34120987 requested women peace council referral.',
  },
];

const ALL_LAYERS: Array<{
  id: NerveMapLayer;
  labelEn: string;
  labelSw: string;
  swatchClass: string;
}> = [
  {
    id: 'early_warnings',
    labelEn: 'Active Early Warnings',
    labelSw: 'Tahadhari Hai za Mapema',
    swatchClass: 'bg-[var(--ochre)]',
  },
  {
    id: 'peace_initiatives',
    labelEn: 'Verified Peace Initiatives',
    labelSw: 'Miradi ya Amani Iliyothibitishwa',
    swatchClass: 'bg-[var(--accent)]',
  },
  {
    id: 'cso_presence',
    labelEn: 'Active CSO Presence',
    labelSw: 'Uwepo wa Mashirika (CSO)',
    swatchClass: 'bg-[var(--slate-accent)]',
  },
  {
    id: 'resolved_deescalations',
    labelEn: 'Resolved De-escalations',
    labelSw: 'Migogoro Iliyotatuliwa',
    swatchClass: 'bg-emerald-700',
  },
];

export function NerveCentrePanel({
  language,
  isOnline,
  organizations,
  projects,
  forums,
  fieldReports,
  onMobilizeCollision,
  onNotify,
}: {
  language: LanguageCode;
  isOnline: boolean;
  organizations: Organization[];
  projects: CoalitionProject[];
  forums: InclusiveForum[];
  fieldReports: FieldReport[];
  onMobilizeCollision: (pkg: NerveCollisionPackage) => Promise<void>;
  onNotify: (message: string) => void;
}) {
  const {
    role,
    smsDispatches,
    auditLogs,
    dispatchEmergencySms,
    recordAuditEvent,
  } = usePeaceNet();
  const [subTab, setSubTab] = useState<NerveSubTab>('map_collision');
  const [alerts, setAlerts] = useState<NerveCentreAlert[]>(SEED_NERVE_CENTRE_ALERTS);
  const [activeLayers, setActiveLayers] = useState<Record<NerveMapLayer, boolean>>({
    early_warnings: true,
    peace_initiatives: true,
    cso_presence: true,
    resolved_deescalations: true,
  });
  const [regionFilter, setRegionFilter] = useState<KenyaRegion | 'all'>('all');
  const [selectedCountyName, setSelectedCountyName] = useState<string>('Baringo');
  const [selectedAlertId, setSelectedAlertId] = useState<string>('nc_baringo_tiaty_02');
  const [mobilizedAlertIds, setMobilizedAlertIds] = useState<Record<string, boolean>>({});
  const [mobilizingId, setMobilizingId] = useState<string | null>(null);

  const [simChannel, setSimChannel] = useState<'sms_simulator' | 'ussd_gateway' | 'offline_pwa'>(
    'sms_simulator'
  );
  const [simCounty, setSimCounty] = useState<string>('Nakuru');
  const [simConstituency, setSimConstituency] = useState<string>('Molo');
  const [simUrgency, setSimUrgency] = useState<ReportPriority>('urgent');
  const [simCategory, setSimCategory] = useState<NerveCentreCategory>('rumour');
  const [simSenderPhone, setSimSenderPhone] = useState<string>('+254722104882');
  const [simMessage, setSimMessage] = useState<string>(SMS_SIMULATOR_PRESETS[0].text);
  const [simSubmitting, setSimSubmitting] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [lastWebhookAck, setLastWebhookAck] = useState<string | null>(null);
  const [crossCheckDrafts, setCrossCheckDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    void idbLoadCollection<NerveCentreAlert>('nerve_centre_alerts').then((cached) => {
      if (cancelled) return;
      const byId = new Map<string, NerveCentreAlert>();
      for (const seed of SEED_NERVE_CENTRE_ALERTS) byId.set(seed.id, seed);
      for (const item of cached) byId.set(item.id, item);
      if (cached.length > 0) {
        setAlerts(
          Array.from(byId.values()).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
        );
      }

      if (isOnline) {
        void apiFetch<{ alerts: NerveCentreAlert[] }>('/api/nerve-centre/alerts')
          .then((data) => {
            if (cancelled || !Array.isArray(data.alerts) || data.alerts.length === 0) return;
            setAlerts((prev) => {
              const map = new Map<string, NerveCentreAlert>();
              for (const p of prev) map.set(p.id, p);
              for (const remote of data.alerts) map.set(remote.id, remote);
              const merged = Array.from(map.values()).sort((a, b) =>
                b.receivedAt.localeCompare(a.receivedAt)
              );
              void idbSaveCollection('nerve_centre_alerts', merged);
              return merged;
            });
          })
          .catch(() => {
            // Keep IndexedDB / seed alerts when offline
          });
      }
    });

    const socket = isOnline ? getPeaceNetSocket() : null;
    const onLiveAlert = (incoming: NerveCentreAlert) => {
      if (cancelled) return;
      setAlerts((prev) => {
        const map = new Map<string, NerveCentreAlert>();
        map.set(incoming.id, incoming);
        for (const p of prev) if (!map.has(p.id)) map.set(p.id, p);
        const merged = Array.from(map.values());
        void idbSaveCollection('nerve_centre_alerts', merged);
        return merged;
      });
    };
    if (socket) {
      socket.on('nerve:alert', onLiveAlert);
      socket.on('nerve:alert_updated', onLiveAlert);
    }

    return () => {
      cancelled = true;
      if (socket) {
        socket.off('nerve:alert', onLiveAlert);
        socket.off('nerve:alert_updated', onLiveAlert);
      }
    };
  }, [isOnline]);

  const persistAlerts = (next: NerveCentreAlert[]) => {
    setAlerts(next);
    void idbSaveCollection('nerve_centre_alerts', next);
  };

  const county47Snapshots = useMemo(
    () => computeKenya47Snapshots(alerts, organizations, fieldReports),
    [alerts, fieldReports, organizations]
  );

  const visibleCounties = useMemo(
    () =>
      county47Snapshots.filter(
        (snap) => regionFilter === 'all' || snap.countyDef.region === regionFilter
      ),
    [county47Snapshots, regionFilter]
  );

  const peaceFirstTotals = useMemo(() => {
    const activeWarnings = county47Snapshots.reduce((s, c) => s + c.activeEarlyWarnings, 0);
    const peaceInitiatives = county47Snapshots.reduce((s, c) => s + c.verifiedPeaceInitiatives, 0);
    const resolved = county47Snapshots.reduce((s, c) => s + c.resolvedDeescalations, 0);
    const avgMomentum = Math.round(
      county47Snapshots.reduce((s, c) => s + c.peaceMomentumScore, 0) / county47Snapshots.length
    );
    const harmonyCounties = county47Snapshots.filter((c) => c.activeEarlyWarnings === 0).length;
    return { activeWarnings, peaceInitiatives, resolved, avgMomentum, harmonyCounties };
  }, [county47Snapshots]);

  const pendingQueue = useMemo(
    () =>
      alerts.filter(
        (a) =>
          a.verificationStatus === 'pending_verification' ||
          a.verificationStatus === 'cross_checked'
      ),
    [alerts]
  );

  const verifiedAlerts = useMemo(
    () =>
      alerts.filter(
        (a) =>
          a.verificationStatus === 'verified' || a.verificationStatus === 'resolved_deescalation'
      ),
    [alerts]
  );

  const selectedAlert = useMemo(() => {
    return (
      verifiedAlerts.find((a) => a.id === selectedAlertId) ??
      verifiedAlerts.find((a) => a.county === selectedCountyName) ??
      verifiedAlerts[0] ??
      alerts[0]
    );
  }, [alerts, selectedAlertId, selectedCountyName, verifiedAlerts]);

  const selectedCountySnap = useMemo(
    () =>
      county47Snapshots.find((s) => s.countyDef.county === selectedCountyName) ??
      county47Snapshots[0],
    [county47Snapshots, selectedCountyName]
  );

  const collisionPackage = useMemo(() => {
    if (!selectedAlert) return null;
    return buildNerveCollisionPackage(selectedAlert, organizations, projects, forums);
  }, [forums, organizations, projects, selectedAlert]);

  const selectedSimCountyDef = useMemo(
    () => findKenyaCounty47(simCounty) ?? ALL_47_KENYA_COUNTIES[31],
    [simCounty]
  );

  const toggleLayer = (layer: NerveMapLayer) => {
    setActiveLayers((prev) => ({ ...prev, [layer]: !prev[layer] }));
  };

  const handleSelectCountyOnMap = (countyName: string) => {
    setSelectedCountyName(countyName);
    const matchingVerified = verifiedAlerts.find((a) => a.county === countyName);
    if (matchingVerified) {
      setSelectedAlertId(matchingVerified.id);
    }
  };

  const handleStripPii = (alertId: string) => {
    let targetCounty = 'Kenya';
    const next = alerts.map((a) => {
      if (a.id !== alertId) return a;
      targetCounty = a.county;
      const result = stripMonitorPii(a.rawText);
      return {
        ...a,
        rawText: result.sanitizedText,
        sanitizedText: result.sanitizedText,
        piiStripped: true,
        piiDetectedTypes: [],
        updatedAt: new Date().toISOString(),
      };
    });
    persistAlerts(next);
    recordAuditEvent({
      action: 'nerve_pii_redacted',
      targetCollection: 'nerve_centre_alerts',
      targetId: alertId,
      county: targetCounty,
      severity: 'safeguard',
      summary: `Stripped personal phone numbers/IDs from Nerve Centre alert ${alertId}.`,
    });
    onNotify('Monitor PII stripped irreversibly — safe for county verification and map publication.');
  };

  const handleCrossCheck = (alertId: string) => {
    const customNote = (crossCheckDrafts[alertId] ?? '').trim();
    const noteText =
      customNote.length >= 6
        ? customNote
        : 'Neighboring ward monitor independently corroborated ground conditions via calm callback.';
    const next = alerts.map((a) => {
      if (a.id !== alertId) return a;
      return {
        ...a,
        verificationStatus:
          a.verificationStatus === 'pending_verification'
            ? ('cross_checked' as const)
            : a.verificationStatus,
        crossChecksCount: a.crossChecksCount + 1,
        crossCheckNotes: [...a.crossCheckNotes, noteText],
        updatedAt: new Date().toISOString(),
      };
    });
    persistAlerts(next);
    if (isOnline) {
      void apiFetch(`/api/nerve-centre/alerts/${encodeURIComponent(alertId)}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          verificationStatus: 'cross_checked',
          verificationNotes: noteText,
        }),
      }).catch(() => {});
    }
    setCrossCheckDrafts((prev) => ({ ...prev, [alertId]: '' }));
    onNotify('Cross-check logged with neighboring field monitor.');
  };

  const handleVerifyAlert = (alertId: string) => {
    const target = alerts.find((a) => a.id === alertId);
    if (!target) return;
    const safeResult = stripMonitorPii(target.rawText);
    const next = alerts.map((a) =>
      a.id === alertId
        ? {
            ...a,
            rawText: safeResult.sanitizedText,
            sanitizedText: safeResult.sanitizedText,
            piiStripped: true,
            piiDetectedTypes: [],
            verificationStatus: 'verified' as const,
            crossChecksCount: Math.max(1, a.crossChecksCount),
            updatedAt: new Date().toISOString(),
          }
        : a
    );
    persistAlerts(next);
    if (isOnline) {
      void apiFetch(`/api/nerve-centre/alerts/${encodeURIComponent(alertId)}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus: 'verified' }),
      }).catch(() => {});
    }
    recordAuditEvent({
      action: 'nerve_pii_redacted',
      targetCollection: 'nerve_centre_alerts',
      targetId: alertId,
      county: target.county,
      severity: 'safeguard',
      summary: `Verified ${target.county} (${target.constituency}) alert and ensured zero PII before 47-county map publication.`,
    });
    setSelectedCountyName(target.county);
    setSelectedAlertId(alertId);
    setSubTab('map_collision');
    onNotify(
      `Verified ${target.county} (${target.constituency}) alert and triggered 1+1=3 Collision Panel on the 47-County Map.`
    );
  };

  const handleMarkResolved = (alertId: string) => {
    const target = alerts.find((a) => a.id === alertId);
    if (!target) return;
    const next = alerts.map((a) =>
      a.id === alertId
        ? {
            ...a,
            verificationStatus: 'resolved_deescalation' as const,
            isPeaceFirstPositive: true,
            updatedAt: new Date().toISOString(),
          }
        : a
    );
    persistAlerts(next);
    if (isOnline) {
      void apiFetch(`/api/nerve-centre/alerts/${encodeURIComponent(alertId)}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus: 'resolved_deescalation' }),
      }).catch(() => {});
    }
    onNotify(
      `Marked ${target.county} (${target.constituency}) as Resolved De-escalation — Peace-First indicator updated.`
    );
  };

  const handleMobilize = async (pkg: NerveCollisionPackage) => {
    setMobilizingId(pkg.alert.id);
    try {
      await onMobilizeCollision(pkg);
      setMobilizedAlertIds((prev) => ({ ...prev, [pkg.alert.id]: true }));
    } finally {
      setMobilizingId(null);
    }
  };

  const handleApplyPreset = (preset: (typeof SMS_SIMULATOR_PRESETS)[number]) => {
    setSimCounty(preset.county);
    setSimConstituency(preset.constituency);
    setSimUrgency(preset.urgency);
    setSimCategory(preset.category);
    setSimSenderPhone(preset.from);
    setSimMessage(preset.text);
    setSimError(null);
  };

  const handleSimulateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimError(null);

    if (simMessage.trim().length < 8) {
      setSimError('Please enter at least 8 characters describing the ground observation.');
      return;
    }

    setSimSubmitting(true);
    try {
      const payload = {
        from: simSenderPhone.trim() || '+254700000000',
        to: '21092',
        text: simMessage.trim(),
        county: simCounty,
        constituency: simConstituency,
        urgency: simUrgency,
        category: simCategory,
        channel: isOnline ? simChannel : 'offline_pwa',
      };

      if (isOnline && simChannel !== 'offline_pwa') {
        const res = await fetch('/api/webhooks/sms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          error?: string;
          details?: string[];
          ack?: string;
          alert?: NerveCentreAlert;
        };
        if (!res.ok || !data.alert) {
          setSimError(data.details?.[0] ?? data.error ?? 'Failed to ingest simulated SMS.');
          return;
        }
        persistAlerts([data.alert, ...alerts]);
        setLastWebhookAck(data.ack ?? 'Webhook ingested (200 OK).');
        setSubTab('verification_queue');
        onNotify(
          `Ingested ${data.alert.county} (${data.alert.constituency}) signal into the Human-Centered Verification Queue.`
        );
      } else {
        const parsed = parseAfricasTalkingWebhook({ ...payload, channel: 'offline_pwa' });
        if (!parsed.valid || !parsed.alert) {
          setSimError(parsed.errors[0] ?? 'Invalid offline field report.');
          return;
        }
        const queuedAlert: NerveCentreAlert = {
          ...parsed.alert,
          syncState: 'queued',
        };
        persistAlerts([queuedAlert, ...alerts]);
        setLastWebhookAck(
          `Offline PWA Cache: Stored locally in IndexedDB (${queuedAlert.id}). Will auto-sync when network reconnects.`
        );
        setSubTab('verification_queue');
        onNotify(
          `Saved ${queuedAlert.county} signal offline in IndexedDB for verification and background sync.`
        );
      }
    } catch {
      const parsed = parseAfricasTalkingWebhook({
        from: simSenderPhone,
        text: simMessage,
        county: simCounty,
        constituency: simConstituency,
        urgency: simUrgency,
        category: simCategory,
        channel: 'offline_pwa',
      });
      if (parsed.valid && parsed.alert) {
        persistAlerts([{ ...parsed.alert, syncState: 'queued' }, ...alerts]);
        setSubTab('verification_queue');
        onNotify('Network unreachable — stored signal in IndexedDB offline queue.');
      } else {
        setSimError('Unable to queue signal. Please verify message length and county.');
      }
    } finally {
      setSimSubmitting(false);
    }
  };

  const africasTalkingPreview = useMemo(() => {
    const params = new URLSearchParams({
      from: simSenderPhone || '+254722000000',
      to: '21092',
      text: `[${simCounty.toUpperCase()} ${simConstituency.toUpperCase()} ${simUrgency.toUpperCase()} ${simCategory.toUpperCase()}] ${simMessage}`,
      networkCode: '63902',
    });
    return params.toString();
  }, [simCategory, simConstituency, simCounty, simMessage, simSenderPhone, simUrgency]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={
          language === 'sw'
            ? 'Kituo cha Ufuatiliaji — PeaceNet Nerve Centre (Kaunti 47)'
            : 'PeaceNet Kenya Nerve Centre — 47-County Early Warning & Peace Hub'
        }
        description={
          language === 'sw'
            ? 'Kuendeleza urithi wa kituo cha SMS cha 2007 kwa uthibitishaji tulivu wa kibinadamu, ramani ya kaunti 47, na Mfumo wa 1+1=3 Collision.'
            : 'Modernizing PeaceNet Kenya’s 2007 SMS Nerve Centre: calm human verification, all 47 Kenyan counties, and the 1+1=3 Collision Engine turning ground signals into local de-escalation.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={subTab === 'map_collision' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSubTab('map_collision')}
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span>47-County Map & 1+1=3</span>
            </Button>
            <Button
              variant={subTab === 'verification_queue' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSubTab('verification_queue')}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Verification Queue ({pendingQueue.length})</span>
            </Button>
            <Button
              variant={subTab === 'sms_simulator' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSubTab('sms_simulator')}
            >
              <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>SMS Simulator &amp; Intake</span>
            </Button>
            <Button
              variant={subTab === 'sms_dispatch' ? 'primary' : 'secondary'}
              size="sm"
              data-testid="nerve-tab-sms-dispatch"
              onClick={() => setSubTab('sms_dispatch')}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Outbound Emergency SMS</span>
            </Button>
          </div>
        }
      />

      {/* 1+1=3 Collision Formula & 2007 Heritage Strip */}
      <Surface className="p-4 sm:p-5 bg-[var(--surface)] border border-[var(--border)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent)] font-semibold">
              1+1=3 Collision Architecture · 2007 SMS Nerve Centre Legacy
            </div>
            <p className="text-sm font-medium text-[var(--ink)]">
              [Ground-Level SMS/Offline Field Reports] + [Interactive Kenya County Conflict &amp; Peace Map] ={' '}
              <span className="text-[var(--accent)] font-semibold">
                [Coordinated Local De-escalation &amp; Early Response]
              </span>
            </p>
          </div>
          <div className="text-xs text-[var(--ink-muted)] font-mono shrink-0">
            Gateway: <span className="text-[var(--ink)]">/api/webhooks/sms</span> · Shortcode{' '}
            <span className="text-[var(--ink)]">21092</span>
          </div>
        </div>
      </Surface>

      {/* Peace-First Status Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCell
          label="Kenya Peace Momentum (47 Counties)"
          value={`${peaceFirstTotals.avgMomentum}/100`}
          subtext={`${peaceFirstTotals.harmonyCounties} of 47 counties in steady harmony`}
          emphasis="forest"
        />
        <MetricCell
          label="Verified Peace Initiatives"
          value={peaceFirstTotals.peaceInitiatives}
          subtext="Community-led accords & dialogue tables"
          emphasis="forest"
        />
        <MetricCell
          label="Resolved De-escalations"
          value={peaceFirstTotals.resolved}
          subtext="Peaceful community resolutions logged"
          emphasis="forest"
        />
        <MetricCell
          label="Active Early Warnings"
          value={peaceFirstTotals.activeWarnings}
          subtext={`${pendingQueue.length} awaiting calm human verification`}
          emphasis={peaceFirstTotals.activeWarnings > 0 ? 'ochre' : 'default'}
        />
      </div>

      {/* VIEW 1: INTERACTIVE 47-COUNTY GEOSPATIAL MAP + 1+1=3 COLLISION PANEL */}
      {subTab === 'map_collision' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <Surface className="xl:col-span-7 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div>
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  Interactive 47-County Kenya Geospatial Map
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Toggle peace-first and early-warning layers across all 47 Kenyan counties. Click any county or verified alert to open the 1+1=3 Collision Panel.
                </p>
              </div>
              <select
                aria-label="Filter 47 counties by Kenyan region"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value as KenyaRegion | 'all')}
                className="text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] px-2.5 py-1.5 text-[var(--ink)] font-medium"
              >
                <option value="all">All 47 Counties (8 Regions)</option>
                {KENYA_REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.labelEn}
                  </option>
                ))}
              </select>
            </div>

            {/* 4 Toggleable Layers */}
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Toggle geospatial map layers">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)] mr-1">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Layers:
              </span>
              {ALL_LAYERS.map((layer) => {
                const enabled = activeLayers[layer.id];
                return (
                  <button
                    key={layer.id}
                    type="button"
                    aria-pressed={enabled}
                    onClick={() => toggleLayer(layer.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      enabled
                        ? 'bg-[var(--surface-muted)] text-[var(--ink)] border-[var(--accent)]'
                        : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)] opacity-60'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${layer.swatchClass}`} aria-hidden="true" />
                    <span>{language === 'sw' ? layer.labelSw : layer.labelEn}</span>
                  </button>
                );
              })}
            </div>

            {/* SVG Map of All 47 Kenyan Counties */}
            <div className="relative rounded-md border border-[var(--border)] bg-[var(--canvas)] p-3 overflow-hidden">
              <svg
                viewBox="0 0 460 500"
                role="img"
                aria-label="Interactive geospatial map of all 47 Kenyan counties showing peace initiatives, CSO presence, resolved de-escalations, and early warnings"
                className="w-full h-auto max-h-[470px] mx-auto select-none"
                data-testid="kenya-47-county-map"
              >
                <g stroke="var(--border)" strokeWidth="0.5" strokeDasharray="3 4" opacity="0.55">
                  <line x1="34" y1="254" x2="426" y2="254" />
                  <line x1="230" y1="34" x2="230" y2="466" />
                </g>
                <text x="40" y="250" fontSize="8" fill="var(--ink-muted)" fontFamily="monospace">
                  EQUATOR 0°
                </text>

                <path
                  d={KENYA_NATIONAL_OUTLINE}
                  fill="var(--surface)"
                  stroke="var(--accent)"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />

                <ellipse cx="144" cy="108" rx="9" ry="26" fill="var(--slate-accent)" opacity="0.22" />
                <ellipse cx="64" cy="272" rx="18" ry="24" fill="var(--slate-accent)" opacity="0.22" />

                {visibleCounties.map((snap) => {
                  const pt = projectKenya47(snap.countyDef.lat, snap.countyDef.lng);
                  const isSelected = snap.countyDef.county === selectedCountyName;
                  const hasWarning = snap.activeEarlyWarnings > 0 && activeLayers.early_warnings;
                  const hasResolved =
                    snap.primaryStatus === 'resolved_deescalation' &&
                    activeLayers.resolved_deescalations;
                  const hasPeace =
                    snap.verifiedPeaceInitiatives > 0 && activeLayers.peace_initiatives;
                  const hasCso = snap.activeCsoCount > 0 && activeLayers.cso_presence;

                  let fill = '#6E8878';
                  let radius = 4.6;
                  if (hasWarning) {
                    fill = 'var(--ochre)';
                    radius = 7.2;
                  } else if (hasResolved) {
                    fill = '#047857';
                    radius = 6.5;
                  } else if (hasPeace) {
                    fill = 'var(--accent)';
                    radius = 5.4;
                  } else if (hasCso) {
                    fill = 'var(--slate-accent)';
                    radius = 4.4;
                  }

                  return (
                    <g
                      key={snap.countyDef.code}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      className="cursor-pointer"
                      onClick={() => handleSelectCountyOnMap(snap.countyDef.county)}
                    >
                      {hasCso && snap.activeCsoCount >= 10 && (
                        <circle
                          r={radius + 4}
                          fill="none"
                          stroke="var(--slate-accent)"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                          opacity="0.55"
                        />
                      )}
                      {hasResolved && (
                        <circle
                          r={radius + 3.5}
                          fill="none"
                          stroke="#047857"
                          strokeWidth="1.5"
                          opacity="0.7"
                        />
                      )}
                      {isSelected && (
                        <circle
                          r={radius + 5}
                          fill="none"
                          stroke="var(--ink)"
                          strokeWidth="1.8"
                        />
                      )}
                      <circle
                        r={radius}
                        fill={fill}
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                        data-county={snap.countyDef.county}
                      >
                        <title>
                          {`${snap.countyDef.code} ${snap.countyDef.county} (${snap.countyDef.region}) — Peace Momentum ${snap.peaceMomentumScore}/100 · ${snap.activeCsoCount} CSOs · ${snap.activeEarlyWarnings} Active Warnings`}
                        </title>
                      </circle>
                      {(isSelected || hasWarning || hasResolved || snap.countyDef.county === 'Nairobi' || snap.countyDef.county === 'Mombasa' || snap.countyDef.county === 'Kisumu' || snap.countyDef.county === 'Turkana') && (
                        <text
                          x={radius + 4}
                          y={3}
                          fontSize={isSelected ? '9.5' : '8'}
                          fontWeight={isSelected ? '700' : '500'}
                          fill="var(--ink)"
                        >
                          {snap.countyDef.county}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {selectedCountySnap && (
                <div className="mt-3 pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono text-[var(--ink-muted)] mr-1.5">
                      #{selectedCountySnap.countyDef.code}
                    </span>
                    <span className="font-semibold text-[var(--ink)]">
                      {selectedCountySnap.countyDef.county} County
                    </span>{' '}
                    <span className="text-[var(--ink-muted)]">
                      ({selectedCountySnap.countyDef.region} · Capital: {selectedCountySnap.countyDef.capital})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                    <span className="text-[var(--accent)] font-semibold">
                      Peace Momentum {selectedCountySnap.peaceMomentumScore}/100
                    </span>
                    <span className="text-[var(--ink-muted)]">
                      {selectedCountySnap.activeCsoCount} CSOs
                    </span>
                    <span className="text-[var(--ink-muted)]">
                      {selectedCountySnap.verifiedPeaceInitiatives} Peace Accords
                    </span>
                    <span className="text-emerald-800">
                      {selectedCountySnap.resolvedDeescalations} Resolved
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Verified Alerts Strip */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[var(--ink)] uppercase tracking-wide">
                  Verified County Signals &amp; Peace Milestones (Click to Open 1+1=3 Collision)
                </h3>
                <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                  {verifiedAlerts.length} verified on map
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {verifiedAlerts.map((alert) => {
                  const active = selectedAlert?.id === alert.id;
                  const meta = NERVE_CATEGORY_META[alert.category];
                  return (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setSelectedAlertId(alert.id);
                        setSelectedCountyName(alert.county);
                      }}
                      className={`text-left p-3 rounded-md border transition-colors cursor-pointer space-y-1 ${
                        active
                          ? 'bg-[var(--sage-soft)] border-[var(--accent)]'
                          : 'bg-[var(--canvas)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--ink)]">
                          {alert.county} · {alert.constituency}
                        </span>
                        <span
                          className={`text-[11px] font-mono font-medium ${
                            alert.verificationStatus === 'resolved_deescalation' ||
                            alert.isPeaceFirstPositive
                              ? 'text-[var(--accent)]'
                              : 'text-[var(--ochre)]'
                          }`}
                        >
                          {alert.verificationStatus === 'resolved_deescalation'
                            ? 'Resolved'
                            : meta.labelEn}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] line-clamp-2 leading-relaxed">
                        {alert.sanitizedText}
                      </p>
                      <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                        {alert.senderAlias} · {alert.crossChecksCount} monitor cross-checks · PII Protected
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <details className="pt-2 border-t border-[var(--border)]">
              <summary className="text-xs font-medium text-[var(--accent)] cursor-pointer select-none">
                Browse all {visibleCounties.length} mapped Kenyan counties (001 Mombasa – 047 Nairobi)
              </summary>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-52 overflow-y-auto pr-1">
                {visibleCounties.map((snap) => (
                  <button
                    key={snap.countyDef.code}
                    type="button"
                    onClick={() => handleSelectCountyOnMap(snap.countyDef.county)}
                    className={`px-2 py-1.5 rounded text-left text-[11px] border transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                      snap.countyDef.county === selectedCountyName
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                        : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <span className="truncate">
                      {snap.countyDef.code} {snap.countyDef.county}
                    </span>
                    <span className="font-mono opacity-80">{snap.peaceMomentumScore}</span>
                  </button>
                ))}
              </div>
            </details>
          </Surface>

          {/* Right 5 cols: 1+1=3 Collision Panel */}
          <Surface className="xl:col-span-5 p-5 space-y-5" data-testid="nerve-collision-panel">
            {collisionPackage ? (
              <>
                <div className="pb-3 border-b border-[var(--border)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                      <GitMerge className="w-4 h-4" aria-hidden="true" />
                      1+1=3 Collision Panel
                    </span>
                    <span className="text-xs font-mono font-semibold text-[var(--accent)]">
                      Synergy {collisionPackage.synergyScore}%
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--ink)]">
                    {collisionPackage.alert.county} — {collisionPackage.alert.constituency}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    {collisionPackage.emergentSummary}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                    <Users className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>Nearby Registered CBOs &amp; CSOs</span>
                  </div>
                  <ul className="space-y-2">
                    {collisionPackage.nearbyCbos.slice(0, 3).map((item) => (
                      <li
                        key={item.org.id}
                        className="p-2.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] text-xs space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--ink)]">{item.org.name}</span>
                          <span className="font-mono text-[11px] text-[var(--accent)] shrink-0">
                            {item.distanceKm} km
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {item.org.county} · {item.org.orgType.replace(/_/g, ' ')} ·{' '}
                          {item.overlapTerms.join(', ')}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                    <Handshake className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>Inter-Faith Leaders &amp; Peace Councils</span>
                  </div>
                  <ul className="space-y-2">
                    {collisionPackage.interFaithLeaders.slice(0, 2).map(({ actor, distanceKm }) => (
                      <li
                        key={actor.id}
                        className="p-2.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] text-xs space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--ink)]">{actor.name}</span>
                          <span className="font-mono text-[11px] text-[var(--ink-muted)] shrink-0">
                            {distanceKm} km · {actor.rapidDispatchWindow}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--accent)]">{actor.faithTradition}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">{actor.roleTitle}</div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                    <BookOpenCheck className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>Matched Mediation Playbooks</span>
                  </div>
                  {collisionPackage.mediationPlaybooks.slice(0, 1).map((pb) => (
                    <div
                      key={pb.id}
                      className="p-3 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ink)]">{pb.title}</span>
                        <span className="font-mono text-[11px] text-[var(--ink-muted)] shrink-0">
                          {pb.durationWindow}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--ink-muted)] italic">
                        {pb.historicalPrecedent}
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-[11px] text-[var(--ink)]">
                        {pb.steps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                      <div className="pt-1.5 border-t border-[var(--border)] text-[11px] text-[var(--accent)]">
                        Safeguarding: {pb.safeguardingNote}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex flex-col gap-2">
                  <Button
                    variant={mobilizedAlertIds[collisionPackage.alert.id] ? 'secondary' : 'primary'}
                    size="md"
                    disabled={
                      mobilizingId === collisionPackage.alert.id ||
                      Boolean(mobilizedAlertIds[collisionPackage.alert.id])
                    }
                    onClick={() => void handleMobilize(collisionPackage)}
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {mobilizedAlertIds[collisionPackage.alert.id]
                        ? `Mobilized · ${collisionPackage.emergentTasks.length} Collaborative Tasks Dispatched`
                        : mobilizingId === collisionPackage.alert.id
                          ? 'Mobilizing Local Response...'
                          : `Mobilize ${collisionPackage.emergentTasks.length} Emergent De-escalation Tasks`}
                    </span>
                  </Button>
                  {collisionPackage.alert.verificationStatus !== 'resolved_deescalation' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkResolved(collisionPackage.alert.id)}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mark Resolved De-escalation (Peace-First)</span>
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                Select any verified county alert on the map to launch the 1+1=3 Collision Panel.
              </p>
            )}
          </Surface>
        </div>
      )}

      {/* VIEW 2: HUMAN-CENTERED VERIFICATION QUEUE */}
      {subTab === 'verification_queue' && (
        <Surface className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
            <div>
              <h2 className="text-lg font-semibold text-[var(--ink)]">
                Human-Centered Verification &amp; Monitor Safeguarding Queue
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Calm triage workspace: cross-check incoming SMS/USSD/offline signals with neighboring monitors and strip personally identifiable information before publishing to the 47-county map.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setSubTab('sms_simulator')}>
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simulate Incoming SMS</span>
            </Button>
          </div>

          {pendingQueue.length === 0 ? (
            <div className="py-8 flex items-center gap-3 text-sm text-[var(--ink-muted)]">
              <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span>
                All incoming SMS and offline field signals have been verified and protected. Use the SMS Simulator to test a new incoming report.
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingQueue.map((alert) => {
                const catMeta = NERVE_CATEGORY_META[alert.category];
                const hasUnstrippedPii = !alert.piiStripped && alert.piiDetectedTypes.length > 0;
                return (
                  <article
                    key={alert.id}
                    className="p-4 sm:p-5 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[var(--ink)]">
                          {alert.county} · {alert.constituency}
                        </span>
                        <span className="font-mono text-[var(--ink-muted)]">
                          ({catMeta.labelEn} · {alert.urgency})
                        </span>
                        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                          · {alert.channel.replace(/_/g, ' ')} · {alert.senderAlias}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                        {formatEastAfricaTime(alert.receivedAt)}
                      </span>
                    </div>

                    {hasUnstrippedPii ? (
                      <div className="p-3 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2 text-xs text-[var(--ink)]">
                          <AlertTriangle
                            className="w-4 h-4 text-[var(--ochre)] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div>
                            <div className="font-semibold">
                              Monitor Safety Check: PII Detected ({alert.piiDetectedTypes.join(', ')})
                            </div>
                            <p className="text-[var(--ink-muted)] mt-0.5">
                              Strip phone numbers, ID numbers, and informant names before sharing or verifying.
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="ochre"
                          size="sm"
                          onClick={() => handleStripPii(alert.id)}
                        >
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Strip PII Now</span>
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-[var(--accent)] font-medium">
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        <span>PII Stripped · Field Monitor Identity Protected ({alert.senderAlias})</span>
                      </div>
                    )}

                    <p className="text-sm text-[var(--ink)] leading-relaxed bg-[var(--surface)] p-3.5 rounded border border-[var(--border)]">
                      {alert.piiStripped ? alert.sanitizedText : alert.rawText}
                    </p>

                    <p className="text-xs text-[var(--ink-muted)]">
                      Safeguarding guidance: {catMeta.safeguardNote}
                    </p>

                    <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                      <div className="text-xs font-medium text-[var(--ink)]">
                        Neighboring Monitor Cross-Checks ({alert.crossChecksCount})
                      </div>
                      {alert.crossCheckNotes.length > 0 && (
                        <ul className="space-y-1 text-xs text-[var(--ink-muted)]">
                          {alert.crossCheckNotes.map((note, idx) => (
                            <li key={idx}>· {note}</li>
                          ))}
                        </ul>
                      )}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={crossCheckDrafts[alert.id] ?? ''}
                          onChange={(e) =>
                            setCrossCheckDrafts((prev) => ({
                              ...prev,
                              [alert.id]: e.target.value,
                            }))
                          }
                          aria-label={`Cross-check note for ${alert.county} ${alert.constituency}`}
                          placeholder="Add neighboring monitor corroboration note (optional)..."
                          className="flex-1 px-3 py-1.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleCrossCheck(alert.id)}
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Log Cross-Check</span>
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleVerifyAlert(alert.id)}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Verify &amp; Launch 1+1=3 Map</span>
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Surface>
      )}

      {/* VIEW 3: MULTI-CHANNEL SMS/USSD SIMULATOR & OFFLINE FIELD INTAKE */}
      {subTab === 'sms_simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Surface className="lg:col-span-7 p-5 sm:p-6 space-y-5">
            <div className="pb-3 border-b border-[var(--border)] space-y-1">
              <h2 className="text-lg font-semibold text-[var(--ink)]">
                Africa&apos;s Talking SMS/USSD Simulator &amp; Offline Intake Form
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Test incoming Kenyan SMS/USSD reports by county, constituency, urgency, and category—or submit directly into the IndexedDB offline queue when disconnected.
              </p>
            </div>

            {!isOnline && (
              <div className="p-3 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/30 flex items-center gap-2 text-xs text-[var(--ink)]">
                <WifiOff className="w-4 h-4 text-[var(--ochre)] shrink-0" aria-hidden="true" />
                <span>
                  Offline mode detected: submissions will be cached locally in IndexedDB and synced automatically on reconnect.
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[var(--ink-muted)]">
                Load Kenyan Field Scenario Preset:
              </div>
              <div className="flex flex-wrap gap-2">
                {SMS_SIMULATOR_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="px-2.5 py-1.5 rounded-md text-xs border border-[var(--border)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)] text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={(e) => void handleSimulateSubmit(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor="sim-channel" className="block text-xs font-medium text-[var(--ink)]">
                    Ingestion Channel
                  </label>
                  <select
                    id="sim-channel"
                    value={simChannel}
                    onChange={(e) =>
                      setSimChannel(
                        e.target.value as 'sms_simulator' | 'ussd_gateway' | 'offline_pwa'
                      )
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    <option value="sms_simulator">Africa&apos;s Talking SMS Simulator</option>
                    <option value="ussd_gateway">Kenya USSD Gateway (*384*92#)</option>
                    <option value="offline_pwa">Offline PWA Field Intake</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="sim-county" className="block text-xs font-medium text-[var(--ink)]">
                    County (All 47)
                  </label>
                  <select
                    id="sim-county"
                    value={simCounty}
                    onChange={(e) => {
                      const nextCounty = e.target.value;
                      setSimCounty(nextCounty);
                      const def = findKenyaCounty47(nextCounty);
                      if (def?.constituencies[0]) setSimConstituency(def.constituencies[0]);
                    }}
                    className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_47_KENYA_COUNTIES.map((c) => (
                      <option key={c.code} value={c.county}>
                        {c.code} · {c.county} ({c.region})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="sim-constituency" className="block text-xs font-medium text-[var(--ink)]">
                    Constituency
                  </label>
                  <select
                    id="sim-constituency"
                    value={simConstituency}
                    onChange={(e) => setSimConstituency(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {selectedSimCountyDef.constituencies.map((constName) => (
                      <option key={constName} value={constName}>
                        {constName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor="sim-category" className="block text-xs font-medium text-[var(--ink)]">
                    Signal Category
                  </label>
                  <select
                    id="sim-category"
                    value={simCategory}
                    onChange={(e) => setSimCategory(e.target.value as NerveCentreCategory)}
                    className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    <option value="tension">Community Tension</option>
                    <option value="rumour">Rumour / Disinformation</option>
                    <option value="displacement">Displacement Watch</option>
                    <option value="peace_milestone">Peace Milestone (Positive)</option>
                    <option value="gbv_security">GBV / Security Concern</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="sim-urgency" className="block text-xs font-medium text-[var(--ink)]">
                    Urgency Level
                  </label>
                  <select
                    id="sim-urgency"
                    value={simUrgency}
                    onChange={(e) => setSimUrgency(e.target.value as ReportPriority)}
                    className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    <option value="observe">Observe (Community Watch)</option>
                    <option value="elevated">Elevated (Dialogue Needed)</option>
                    <option value="urgent">Urgent (Rapid Mediation)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="sim-phone" className="block text-xs font-medium text-[var(--ink)]">
                    Monitor Phone (Masked at Intake)
                  </label>
                  <input
                    id="sim-phone"
                    type="text"
                    value={simSenderPhone}
                    onChange={(e) => setSimSenderPhone(e.target.value)}
                    placeholder="+254722000000"
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="sim-message" className="block text-xs font-medium text-[var(--ink)]">
                  SMS / Field Monitor Observation Text
                </label>
                <textarea
                  id="sim-message"
                  rows={4}
                  value={simMessage}
                  onChange={(e) => setSimMessage(e.target.value)}
                  className="w-full p-3 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] leading-relaxed"
                  placeholder="Enter ground observation from county monitor..."
                />
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Try including a Kenyan phone number (+2547...) or informant name to test automatic PII detection in the Verification Queue.
                </p>
              </div>

              {simError && (
                <p role="alert" className="text-xs text-[var(--ochre)] font-medium">
                  {simError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="primary" size="md" disabled={simSubmitting}>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {simSubmitting
                      ? 'Sending to Nerve Centre...'
                      : 'Send Simulated SMS to Verification Queue'}
                  </span>
                </Button>
                {lastWebhookAck && (
                  <span className="text-xs font-mono text-[var(--accent)]">{lastWebhookAck}</span>
                )}
              </div>
            </form>
          </Surface>

          <Surface className="lg:col-span-5 p-5 space-y-4">
            <div className="pb-3 border-b border-[var(--border)]">
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Africa&apos;s Talking Webhook Contract
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Live preview of the <span className="font-mono">POST /api/webhooks/sms</span> payload compatible with Kenyan SMS/USSD gateways.
              </p>
            </div>
            <div className="space-y-2 text-xs">
              <div className="font-mono text-[11px] text-[var(--accent)]">
                POST /api/webhooks/sms · Content-Type: application/x-www-form-urlencoded
              </div>
              <pre className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[11px] font-mono text-[var(--ink)] whitespace-pre-wrap break-all">
                {africasTalkingPreview}
              </pre>
            </div>
            <div className="space-y-1.5 text-xs text-[var(--ink-muted)] pt-2 border-t border-[var(--border)]">
              <div className="font-semibold text-[var(--ink)]">Built-in Monitor Safety Protections</div>
              <ul className="space-y-1 list-disc list-inside">
                <li>Sender MSISDNs are hashed to non-reversible aliases (e.g., MON-4192).</li>
                <li>Kenyan phone numbers, National IDs, emails, and informant names are flagged for one-click stripping.</li>
                <li>Optional shared-secret header verification via <span className="font-mono">AFRICASTALKING_WEBHOOK_SECRET</span>.</li>
              </ul>
            </div>
          </Surface>
        </div>
      )}

      {/* VIEW 4: OUTBOUND AFRICA'S TALKING EMERGENCY SMS DISPATCH & AUDIT TRAIL */}
      {subTab === 'sms_dispatch' && (
        <SmsDispatchPanel
          role={role}
          language={language}
          isOnline={isOnline}
          smsDispatches={smsDispatches}
          auditLogs={auditLogs}
          onDispatchSms={dispatchEmergencySms}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
