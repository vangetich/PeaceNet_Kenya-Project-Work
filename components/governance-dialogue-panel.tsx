'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Eye,
  EyeOff,
  FileText,
  GitMerge,
  Globe,
  Headphones,
  HeartHandshake,
  Link2,
  Lock,
  MessageSquarePlus,
  PhoneCall,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ALL_47_KENYA_COUNTIES } from '@/lib/kenya-counties-47';
import { apiFetch } from '@/lib/api-client';
import {
  buildAnonymizedNerveTrends,
  CIVIC_EDUCATION_MODULES,
  composeTraceablePolicyBrief,
  filterConsultationForums,
  filterResearchRepository,
  sealGbvVaultEntry,
  SEED_RESEARCH_REPOSITORY,
  unsealGbvVaultEntry,
  VERIFIED_KENYA_GBV_DIRECTORY,
  type CivicEducationModule,
  type ConsultationFilterId,
  type GbvSafetyReportDraft,
  type ResearchDocType,
  type SealedGbvVaultRecord,
} from '@/lib/governance-research';
import { SEED_NERVE_CENTRE_ALERTS, type NerveCentreAlert } from '@/lib/nerve-centre';
import { triggerBrowserDownload } from '@/lib/report-export';
import type { AuditActionType, AuditSeverity } from '@/lib/audit-log';
import type { FieldReport, InclusiveForum, LanguageCode } from '@/lib/types';
import { formatEastAfricaTime } from '@/lib/utils';
import { Button, MetricCell, Surface } from './ui/primitives';

type GovernanceSubTab = 'civic_dialogues' | 'gbv_security' | 'research_collision';

const GBV_VAULT_STORAGE_KEY = 'peacenet_gbv_encrypted_vault_v1';

const CONSULTATION_FILTERS: Array<{ id: ConsultationFilterId; labelEn: string; labelSw: string }> = [
  { id: 'all', labelEn: 'All Consultations', labelSw: 'Mabaraza Yote' },
  { id: 'disability_inclusion', labelEn: 'Disability Inclusion (PWDs)', labelSw: 'Walemavu (PWDs)' },
  { id: 'youth_dialogue', labelEn: 'Youth Dialogues', labelSw: 'Mazungumzo ya Vijana' },
  { id: 'interfaith_dialogue', labelEn: 'Inter-Faith Dialogues', labelSw: 'Dini Mbalimbali' },
  { id: 'women_security', labelEn: 'Women & Security', labelSw: 'Wanawake na Usalama' },
];

export function GovernanceDialoguePanel({
  language,
  reports,
  forums,
  nerveAlerts = SEED_NERVE_CENTRE_ALERTS,
  onAddForumVoice,
  onNotify,
  onQuickExitCover,
  onRecordAudit,
}: {
  language: LanguageCode;
  reports: FieldReport[];
  forums: InclusiveForum[];
  nerveAlerts?: NerveCentreAlert[];
  onAddForumVoice: (forumId: string, voiceNote: string, speakerGroup: string) => Promise<void>;
  onNotify?: (message: string) => void;
  onQuickExitCover?: () => void;
  onRecordAudit?: (input: {
    action: AuditActionType;
    targetCollection: string;
    targetId: string;
    county?: string;
    severity?: AuditSeverity;
    summary: string;
    metadata?: Record<string, string | number | boolean>;
  }) => void;
}) {
  const [subTab, setSubTab] = useState<GovernanceSubTab>('civic_dialogues');
  const [localLangOverride, setLocalLangOverride] = useState<LanguageCode | null>(null);
  const moduleLang: LanguageCode = localLangOverride ?? language;

  // --- Sub-tab 1: Accessibility-First Civic Education & Thematic Consultations ---
  const [speakingModuleId, setSpeakingModuleId] = useState<string | null>(null);
  const [expandedTranscriptId, setExpandedTranscriptId] = useState<string | null>(
    CIVIC_EDUCATION_MODULES[0].id
  );
  const [consultationFilter, setConsultationFilter] = useState<ConsultationFilterId>('all');
  const [replyForumId, setReplyForumId] = useState<string | null>(null);
  const [replyGroup, setReplyGroup] = useState('Persons with Disabilities (OPD)');
  const [replyText, setReplyText] = useState('');

  // --- Sub-tab 2: Trauma-Informed GBV & Quick Exit ---
  const [quickExitActive, setQuickExitActive] = useState(false);
  const [gbvDraft, setGbvDraft] = useState<GbvSafetyReportDraft>({
    incidentType: 'safe_route_harassment',
    county: 'Kisumu',
    assistanceNeeded: 'Safe market corridor escort & 1195 referral contact',
    confidentialNotes: '',
    anonymous: true,
    optionalAlias: '',
  });
  const [vaultPassphrase, setVaultPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [vaultRecords, setVaultRecords] = useState<SealedGbvVaultRecord[]>([]);
  const [vaultHydrated, setVaultHydrated] = useState(false);
  const [decryptedById, setDecryptedById] = useState<Record<string, GbvSafetyReportDraft & { recordedAt: string }>>({});
  const [vaultError, setVaultError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled || typeof window === 'undefined') return;
      try {
        const raw = window.localStorage.getItem(GBV_VAULT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setVaultRecords(parsed as SealedGbvVaultRecord[]);
        }
      } catch {
        // Ignore malformed local vault
      }
      setVaultHydrated(true);

      // Hydrate owner-scoped encrypted GBV vault ciphertexts from MongoDB when signed in
      void apiFetch<{ records: SealedGbvVaultRecord[] }>('/api/gbv-vault')
        .then((res) => {
          if (cancelled || !Array.isArray(res.records) || res.records.length === 0) return;
          setVaultRecords((prev) => {
            const byId = new Map<string, SealedGbvVaultRecord>();
            for (const p of prev) byId.set(p.id, p);
            for (const r of res.records) byId.set(r.id, r);
            return Array.from(byId.values()).sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
          });
        })
        .catch(() => {
          // Local AES-GCM vault works cleanly even without signing in
        });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!vaultHydrated || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(GBV_VAULT_STORAGE_KEY, JSON.stringify(vaultRecords));
    } catch {
      // Ignore quota errors
    }
  }, [vaultRecords, vaultHydrated]);

  const handleTriggerQuickExit = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingModuleId(null);
    setDecryptedById({});
    setVaultPassphrase('');
    setGbvDraft({
      incidentType: 'safe_route_harassment',
      county: 'Kisumu',
      assistanceNeeded: '',
      confidentialNotes: '',
      anonymous: true,
      optionalAlias: '',
    });
    setQuickExitActive(true);
    onRecordAudit?.({
      action: 'gbv_quick_exit_triggered',
      targetCollection: 'gbv_vault_records',
      targetId: 'quick_exit_cover',
      severity: 'safeguard',
      summary: 'Activated Trauma-Informed Quick Exit cover screen and cleared sensitive draft memory.',
      metadata: { shortcut: 'Shift+Esc/Button' },
    });
    onQuickExitCover?.();
  }, [onQuickExitCover, onRecordAudit]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        handleTriggerQuickExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTriggerQuickExit]);

  // --- Sub-tab 3: Policy & Action Research Repository + 1+1=3 Collision ---
  const [resSearch, setResSearch] = useState('');
  const [resType, setResType] = useState<ResearchDocType | 'all'>('all');
  const [resCounty, setResCounty] = useState('all');

  const anonymizedTrends = useMemo(
    () => buildAnonymizedNerveTrends(nerveAlerts, reports),
    [nerveAlerts, reports]
  );

  const [selectedTrendIds, setSelectedTrendIds] = useState<string[]>(() =>
    anonymizedTrends.slice(0, 2).map((t) => t.id)
  );
  const [selectedForumIds, setSelectedForumIds] = useState<string[]>(() =>
    forums.slice(0, 2).map((f) => f.id)
  );
  const [briefTitle, setBriefTitle] = useState(
    'County Peace, Disability Inclusion & Gender-Safe Corridors Policy Brief'
  );
  const [briefLevel, setBriefLevel] = useState<
    'County Assembly / Executive' | 'National Parliament / NCIC / Ministry'
  >('County Assembly / Executive');
  const [briefCounty, setBriefCounty] = useState('Kisumu');
  const [briefAuthorOrg, setBriefAuthorOrg] = useState('PeaceNet Kenya Policy & Action Research Desk');

  const filteredForums = useMemo(
    () => filterConsultationForums(forums, consultationFilter),
    [forums, consultationFilter]
  );

  const filteredResearch = useMemo(
    () =>
      filterResearchRepository(SEED_RESEARCH_REPOSITORY, {
        search: resSearch,
        docType: resType,
        county: resCounty,
      }),
    [resSearch, resType, resCounty]
  );

  const attachedTrends = useMemo(
    () => anonymizedTrends.filter((t) => selectedTrendIds.includes(t.id)),
    [anonymizedTrends, selectedTrendIds]
  );

  const attachedForums = useMemo(
    () => forums.filter((f) => selectedForumIds.includes(f.id)),
    [forums, selectedForumIds]
  );

  const generatedBrief = useMemo(
    () =>
      composeTraceablePolicyBrief({
        title: briefTitle,
        targetLevel: briefLevel,
        targetCounty: briefCounty,
        researcherOrg: briefAuthorOrg,
        attachedTrends,
        attachedForums,
        language: moduleLang,
      }),
    [briefTitle, briefLevel, briefCounty, briefAuthorOrg, attachedTrends, attachedForums, moduleLang]
  );

  // Audio Narration Control
  const handleToggleAudio = (mod: CivicEducationModule) => {
    const isCurrentlyPlaying = speakingModuleId === mod.id;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (isCurrentlyPlaying) {
      setSpeakingModuleId(null);
      return;
    }
    setSpeakingModuleId(mod.id);
    setExpandedTranscriptId(mod.id);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const text = moduleLang === 'sw' ? mod.audioScriptSw : mod.audioScriptEn;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = moduleLang === 'sw' ? 'sw-KE' : 'en-KE';
        utter.rate = 0.94;
        utter.onend = () => setSpeakingModuleId((cur) => (cur === mod.id ? null : cur));
        utter.onerror = () => setSpeakingModuleId((cur) => (cur === mod.id ? null : cur));
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback visual transcript mode stays active
      }
    }
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleSubmitConsultationVoice = async (e: React.FormEvent, forumId: string) => {
    e.preventDefault();
    if (replyText.trim().length < 6) {
      onNotify?.('Please enter at least 6 characters for your dialogue contribution.');
      return;
    }
    await onAddForumVoice(forumId, replyText, replyGroup);
    setReplyText('');
    setReplyForumId(null);
  };

  const handleSaveGbvVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gbvDraft.confidentialNotes.trim().length < 8) {
      setVaultError('Please enter at least 8 characters describing the safety concern or support request.');
      return;
    }
    setVaultError(null);
    const sealed = await sealGbvVaultEntry(gbvDraft, vaultPassphrase.trim() || undefined);
    setVaultRecords((prev) => [sealed, ...prev]);
    void apiFetch('/api/gbv-vault', {
      method: 'POST',
      body: JSON.stringify(sealed),
    }).catch(() => {
      // Remains safely encrypted in localStorage if offline or unauthenticated
    });
    setGbvDraft((prev) => ({
      ...prev,
      confidentialNotes: '',
      optionalAlias: '',
    }));
    onRecordAudit?.({
      action: 'gbv_vault_saved',
      targetCollection: 'gbv_vault_records',
      targetId: sealed.id,
      county: sealed.county,
      severity: 'safeguard',
      summary: `Sealed private GBV/gender-security record into local AES-GCM 256 vault (${sealed.county}).`,
      metadata: { anonymousMode: gbvDraft.anonymous, cryptoMode: sealed.cryptoMode },
    });
    onNotify?.(
      `Encrypted private report saved to local AES-GCM vault (${sealed.county}). Names & contacts stripped where anonymous.`
    );
  };

  const handleUnlockVaultRecord = async (rec: SealedGbvVaultRecord) => {
    if (decryptedById[rec.id]) {
      setDecryptedById((prev) => {
        const copy = { ...prev };
        delete copy[rec.id];
        return copy;
      });
      return;
    }
    const res = await unsealGbvVaultEntry(rec, vaultPassphrase.trim() || undefined);
    if (!res.ok) {
      setVaultError(res.error);
      return;
    }
    setVaultError(null);
    setDecryptedById((prev) => ({ ...prev, [rec.id]: res.data }));
  };

  const handleDeleteVaultRecord = (id: string) => {
    setVaultRecords((prev) => prev.filter((r) => r.id !== id));
    setDecryptedById((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    onNotify?.('Permanently wiped record from local encrypted vault.');
  };

  const toggleId = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  // =========================================================================
  // QUICK EXIT SAFE COVER SCREEN (Zeroes Sensitive Context Safely in Same Frame)
  // =========================================================================
  if (quickExitActive) {
    return (
      <Surface
        data-testid="quick-exit-safe-cover"
        className="p-6 sm:p-10 max-w-2xl mx-auto space-y-5 border border-[var(--border)]"
      >
        <div className="space-y-2">
          <p className="text-xs font-mono text-[var(--ink-muted)] uppercase tracking-wider">
            Kenya Weather &amp; Seasonal Agriculture Outlook
          </p>
          <h1 className="text-2xl font-semibold text-[var(--ink)]">
            Regional Rainfall &amp; Public Holiday Schedule (2026–2027)
          </h1>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            Short rains continue across Highlands East, Lake Victoria Basin, and Coastal counties. Standard soil moisture preparation advisories remain active for county farmers and market cooperatives.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
            <div className="font-semibold text-[var(--ink)]">Nairobi &amp; Central Highlands</div>
            <p className="text-[var(--ink-muted)] mt-1">Morning cloudiness, mild afternoon showers (14°C – 24°C).</p>
          </div>
          <div className="p-3.5 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
            <div className="font-semibold text-[var(--ink)]">Lake Basin &amp; Rift Valley</div>
            <p className="text-[var(--ink-muted)] mt-1">Scattered evening rain across Kisumu, Eldoret, and Nakuru.</p>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--ink-muted)]">
            Safe screen active · Sensitive draft inputs cleared from memory.
          </span>
          <Button
            variant="secondary"
            size="sm"
            data-testid="quick-exit-return-btn"
            onClick={() => setQuickExitActive(false)}
          >
            Return to PeaceNet Workspace
          </Button>
        </div>
      </Surface>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Emergency Quick Exit Safety Bar */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)]">
            {moduleLang === 'sw'
              ? 'Utawala Shirikishi, Mazungumzo na Utafiti wa Sera'
              : 'Governance, Inclusive Dialogue & Action Research'}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] max-w-3xl leading-relaxed">
            {moduleLang === 'sw'
              ? 'Elimu ya uraia inayozingatia watu wenye ulemavu, ripoti salama za GBV, na utafiti unaounganisha sauti za mashinani na mageuzi ya sera za kitaifa.'
              : 'Accessibility-first civic education, trauma-informed gender-responsive security support, and evidence-backed policy reform rooted in Kenya’s 2010 Constitution.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLocalLangOverride(moduleLang === 'en' ? 'sw' : 'en')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap min-h-[38px]"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{moduleLang === 'en' ? 'Kiswahili Plain Guide' : 'English Plain Guide'}</span>
          </button>

          <button
            type="button"
            data-testid="gbv-quick-exit-btn"
            onClick={handleTriggerQuickExit}
            title="Immediately clear draft form and open a neutral cover screen (Shift+Esc)"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[var(--ochre)] text-white hover:opacity-95 cursor-pointer whitespace-nowrap min-h-[38px]"
          >
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            <span>Quick Exit (Shift+Esc)</span>
          </button>
        </div>
      </div>

      {/* Explicit 1+1=3 Collision Formula Banner */}
      <Surface className="p-4 sm:p-5 bg-[var(--surface)] border-[var(--accent)]/35">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent)] font-semibold">
              1+1=3 Collision Architecture · Civic Governance &amp; Policy Reform
            </div>
            <p className="mt-1 text-sm font-medium text-[var(--ink)]">
              [Inclusive Community Dialogue Forums] + [Structured Policy &amp; Action Research] ={' '}
              <span className="text-[var(--accent)] font-semibold">
                [Evidence-Backed, People-Centred Governance Reform]
              </span>
            </p>
          </div>
          <div className="text-xs font-mono text-[var(--ink-muted)] shrink-0">
            Art. 10 &amp; 54 · PWD Access · Trauma-Safe GBV
          </div>
        </div>
      </Surface>

      {/* Sub-module Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: 'civic_dialogues',
              label:
                moduleLang === 'sw'
                  ? 'Elimu ya Uraia & Mabaraza (PWDs)'
                  : 'Civic Education & Accessible Forums',
              icon: Headphones,
            },
            {
              id: 'gbv_security',
              label:
                moduleLang === 'sw'
                  ? 'Usalama wa Kijinsia & GBV (Siri)'
                  : 'Safe GBV & Gender Security Intake',
              icon: HeartHandshake,
            },
            {
              id: 'research_collision',
              label:
                moduleLang === 'sw'
                  ? 'Utafiti wa Sera & Muunganiko 1+1=3'
                  : 'Policy Research & 1+1=3 Brief Builder',
              icon: Scale,
            },
          ] as Array<{ id: GovernanceSubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`gov-tab-${tab.id}`}
              aria-pressed={active}
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer min-h-[40px] whitespace-nowrap ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                  : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCell
          label="Accessible Civic Modules"
          value={String(CIVIC_EDUCATION_MODULES.length)}
          subtext="EN / Kiswahili + Audio Transcripts"
          emphasis="forest"
        />
        <MetricCell
          label="PWD & Thematic Forums"
          value={String(forums.length)}
          subtext="KSL, youth & inter-faith deliberations"
          emphasis="forest"
        />
        <MetricCell
          label="Anonymized Nerve Trends"
          value={String(anonymizedTrends.length)}
          subtext="Zero-PII evidence streams linkable"
        />
        <MetricCell
          label="Encrypted GBV Vault"
          value={String(vaultRecords.length)}
          subtext="AES-GCM 256 private browser vault"
          emphasis="ochre"
        />
      </div>

      {/* =================================================================
          TAB 1: ACCESSIBILITY-FIRST CIVIC EDUCATION & CONSULTATION FORUMS
         ================================================================= */}
      {subTab === 'civic_dialogues' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4">
            {CIVIC_EDUCATION_MODULES.map((mod) => {
              const isPlaying = speakingModuleId === mod.id;
              const showTranscript = expandedTranscriptId === mod.id;
              const title = moduleLang === 'sw' ? mod.titleSw : mod.titleEn;
              const summary = moduleLang === 'sw' ? mod.plainSummarySw : mod.plainSummaryEn;
              const points = moduleLang === 'sw' ? mod.keyRightsSw : mod.keyRightsEn;

              return (
                <Surface key={mod.id} as="article" className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-mono text-[var(--accent)]">
                        {mod.constitutionalAnchor}
                      </div>
                      <h2 className="text-xl font-semibold text-[var(--ink)]">{title}</h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant={isPlaying ? 'ochre' : 'primary'}
                        size="sm"
                        data-testid={`civic-audio-btn-${mod.id}`}
                        onClick={() => handleToggleAudio(mod)}
                      >
                        {isPlaying ? (
                          <VolumeX className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {isPlaying
                            ? moduleLang === 'sw'
                              ? 'Simamisha Sauti'
                              : 'Stop Narration'
                            : moduleLang === 'sw'
                              ? 'Sikiliza Muhtasari'
                              : 'Listen (Audio Summary)'}
                        </span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setExpandedTranscriptId((cur) => (cur === mod.id ? null : mod.id))
                        }
                      >
                        <FileText className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {showTranscript
                            ? moduleLang === 'sw'
                              ? 'Ficha Nakala'
                              : 'Hide Transcript'
                            : moduleLang === 'sw'
                              ? 'Soma Nakala (PWDs)'
                              : 'Read Full Transcript'}
                        </span>
                      </Button>
                    </div>
                  </div>

                  <p className="text-sm sm:text-base text-[var(--ink)] leading-relaxed bg-[var(--canvas)] p-4 rounded-md border border-[var(--border)]">
                    {summary}
                  </p>

                  <ul className="space-y-1.5 text-sm text-[var(--ink-muted)] list-disc pl-5">
                    {points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>

                  <div className="text-xs text-[var(--accent)] font-medium">
                    Accessibility: {mod.accessibilityFeatures.join(' · ')}
                  </div>

                  {showTranscript && (
                    <div
                      data-testid={`civic-transcript-${mod.id}`}
                      className="p-4 rounded-md bg-[var(--sage-soft)] border border-[var(--accent)]/30 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--accent)]">
                        <span>
                          {isPlaying
                            ? 'Audio Narration Active — Synchronized Easy-Read Transcript'
                            : 'Accessible Audio Transcript (Plain Language & KSL Reference)'}
                        </span>
                        <span className="font-mono">{moduleLang.toUpperCase()}</span>
                      </div>
                      <div className="space-y-2">
                        {mod.transcriptLines.map((line) => (
                          <div key={line.step} className="text-xs sm:text-sm text-[var(--ink)]">
                            <span className="font-mono font-semibold text-[var(--accent)]">
                              Step {line.step} ({line.speaker}):
                            </span>{' '}
                            {moduleLang === 'sw' ? line.sw : line.en}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Surface>
              );
            })}
          </div>

          {/* Moderated Thematic Consultation Spaces (PWDs, Youth & Inter-Faith) */}
          <Surface className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div>
                <h2 className="text-xl font-semibold text-[var(--ink)]">
                  Moderated Thematic Consultations — PWDs, Youth &amp; Inter-Faith Dialogues
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Accessible deliberation spaces where Organizations of Persons with Disabilities (OPDs), youth networks, women peacebuilders, and faith councils shape county reforms.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CONSULTATION_FILTERS.map((f) => {
                  const active = consultationFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setConsultationFilter(f.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                          : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                      }`}
                    >
                      {moduleLang === 'sw' ? f.labelSw : f.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              {filteredForums.map((forum) => {
                const isReplying = replyForumId === forum.id;
                return (
                  <div
                    key={forum.id}
                    className="p-4 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div>
                        <div className="text-xs text-[var(--accent)] font-semibold">
                          {forum.county} County · {forum.replyCount} voices recorded ·{' '}
                          {forum.status.replace(/_/g, ' ')}
                        </div>
                        <h3 className="text-base font-semibold text-[var(--ink)] mt-0.5">
                          {forum.title}
                        </h3>
                        <p className="text-sm text-[var(--ink-muted)] mt-1">{forum.prompt}</p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setReplyForumId(isReplying ? null : forum.id)}
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add Consultation Voice</span>
                      </Button>
                    </div>

                    <div className="text-xs text-[var(--ink)] pt-2 border-t border-[var(--border)]">
                      <strong>Participants:</strong> {forum.participantGroups.join(' · ')}
                      <p className="mt-1 text-[var(--ink-muted)]">
                        <strong className="text-[var(--accent)]">Emerging Consensus:</strong>{' '}
                        {forum.consensusSummary}
                      </p>
                    </div>

                    {isReplying && (
                      <form
                        onSubmit={(e) => void handleSubmitConsultationVoice(e, forum.id)}
                        className="pt-3 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-12 gap-2"
                      >
                        <select
                          aria-label="Consultation delegation group"
                          value={replyGroup}
                          onChange={(e) => setReplyGroup(e.target.value)}
                          className="sm:col-span-4 px-3 py-2 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                        >
                          <option value="Persons with Disabilities (OPD)">
                            Persons with Disabilities (OPD)
                          </option>
                          <option value="Youth Dialogue Stewards">Youth Dialogue Stewards</option>
                          <option value="Inter-Faith Council">Inter-Faith Council</option>
                          <option value="Women & Market Peace Committee">
                            Women &amp; Market Peace Committee
                          </option>
                        </select>
                        <input
                          type="text"
                          required
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Contribute accessible observation or recommendation..."
                          aria-label="Dialogue consultation contribution"
                          className="sm:col-span-6 px-3 py-2 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                        />
                        <Button type="submit" variant="primary" size="sm" className="sm:col-span-2">
                          Submit
                        </Button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </Surface>
        </div>
      )}

      {/* =================================================================
          TAB 2: SAFE, TRAUMA-INFORMED GBV & GENDER-RESPONSIVE SECURITY
         ================================================================= */}
      {subTab === 'gbv_security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Private Encrypted Intake Form */}
          <Surface className="lg:col-span-7 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border)]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Trauma-Informed · Encrypted Private Storage (AES-GCM 256)</span>
                </div>
                <h2 className="text-xl font-semibold text-[var(--ink)]">
                  Confidential GBV &amp; Gender-Responsive Security Intake
                </h2>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  Share a safety barrier or request support anonymously. All phone numbers and personal names are scrubbed when Anonymous Mode is enabled, and records are encrypted before saving. Use <strong>Quick Exit</strong> above at any time.
                </p>
              </div>
            </div>

            {vaultError && (
              <p role="alert" className="text-xs font-medium text-[var(--ochre)]">
                {vaultError}
              </p>
            )}

            <form onSubmit={(e) => void handleSaveGbvVault(e)} className="space-y-4">
              <label className="flex items-center gap-2.5 p-3 rounded-md bg-[var(--sage-soft)] border border-[var(--accent)]/30 cursor-pointer text-xs text-[var(--ink)]">
                <input
                  type="checkbox"
                  checked={gbvDraft.anonymous}
                  onChange={(e) =>
                    setGbvDraft((d) => ({ ...d, anonymous: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                <span>
                  <strong>Anonymous Mode Enabled (Recommended):</strong> Automatically strip identifying phone numbers/IDs and omit personal identity from encrypted log.
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="gbv-type" className="block text-xs font-medium text-[var(--ink)] mb-1">
                    Security or Safeguarding Issue Type
                  </label>
                  <select
                    id="gbv-type"
                    value={gbvDraft.incidentType}
                    onChange={(e) =>
                      setGbvDraft((d) => ({
                        ...d,
                        incidentType: e.target.value as GbvSafetyReportDraft['incidentType'],
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    <option value="safe_route_harassment">Safe Market Route / Evening Lighting</option>
                    <option value="conflict_related_gbv">Conflict-Related GBV / Displacement Risk</option>
                    <option value="domestic_threat">Urgent Survivor Protection / Shelter Referral</option>
                    <option value="pwd_access_barrier">PWD Safety or Accessibility Exclusion</option>
                    <option value="civic_intimidation">Women / Youth Civic Intimidation</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="gbv-county" className="block text-xs font-medium text-[var(--ink)] mb-1">
                    County (All 47)
                  </label>
                  <select
                    id="gbv-county"
                    value={gbvDraft.county}
                    onChange={(e) => setGbvDraft((d) => ({ ...d, county: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_47_KENYA_COUNTIES.map((c) => (
                      <option key={c.code} value={c.county}>
                        {c.code} · {c.county}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="gbv-assist" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Support / Referral Needed
                </label>
                <input
                  id="gbv-assist"
                  type="text"
                  value={gbvDraft.assistanceNeeded}
                  onChange={(e) =>
                    setGbvDraft((d) => ({ ...d, assistanceNeeded: e.target.value }))
                  }
                  placeholder="e.g., 1195 psychosocial counsel, FIDA legal aid, or street light action"
                  className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <div>
                <label htmlFor="gbv-notes" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Confidential Safety Account (Encrypted Locally Before Save)
                </label>
                <textarea
                  id="gbv-notes"
                  rows={3}
                  required
                  data-testid="gbv-notes-input"
                  value={gbvDraft.confidentialNotes}
                  onChange={(e) =>
                    setGbvDraft((d) => ({ ...d, confidentialNotes: e.target.value }))
                  }
                  placeholder="Share safe-location details or barriers calmly without putting yourself at risk..."
                  className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <div>
                <label htmlFor="gbv-pass" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Optional Personal Vault Passphrase (Leave blank for automatic device key)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="gbv-pass"
                    type={showPassphrase ? 'text' : 'password'}
                    value={vaultPassphrase}
                    onChange={(e) => setVaultPassphrase(e.target.value)}
                    placeholder="Optional private passphrase to lock/unlock your encrypted entries"
                    className="flex-1 px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassphrase((v) => !v)}
                    aria-label={showPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                    className="p-2 rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] cursor-pointer"
                  >
                    {showPassphrase ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="md" data-testid="gbv-save-vault-btn">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Seal &amp; Save to Encrypted Vault</span>
                </Button>
              </div>
            </form>

            {/* Encrypted Local Vault List */}
            <div className="pt-4 border-t border-[var(--border)] space-y-3">
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Your Encrypted Safety Vault ({vaultRecords.length})
              </h3>
              {vaultRecords.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">
                  No sealed safety records stored on this device.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {vaultRecords.map((rec) => {
                    const unlocked = decryptedById[rec.id];
                    return (
                      <div
                        key={rec.id}
                        className="p-3.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-semibold text-[var(--accent)]">
                              {rec.county} · {rec.incidentType.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[var(--ink-muted)] ml-2">
                              ({rec.cryptoMode.toUpperCase()} · {formatEastAfricaTime(rec.createdAt)})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleUnlockVaultRecord(rec)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] cursor-pointer"
                            >
                              {unlocked ? (
                                <>
                                  <Lock className="w-3 h-3" /> Lock
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3 h-3" /> Decrypt
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              aria-label="Delete encrypted record"
                              onClick={() => handleDeleteVaultRecord(rec.id)}
                              className="p-1.5 rounded border border-[var(--border)] text-[var(--ochre)] hover:bg-[var(--ochre-soft)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {unlocked ? (
                          <div className="p-2.5 rounded bg-[var(--surface)] border border-[var(--accent)]/30 text-xs space-y-1">
                            <p className="text-[var(--ink)]">{unlocked.confidentialNotes}</p>
                            <p className="text-[var(--accent)] font-medium">
                              Referral Need: {unlocked.assistanceNeeded}
                            </p>
                          </div>
                        ) : (
                          <p className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                            Ciphertext: {rec.ciphertextBase64.slice(0, 64)}…
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Surface>

          {/* Verified Kenyan Support Directory */}
          <Surface className="lg:col-span-5 p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ochre)]">
                <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Verified Kenyan Referral Partners</span>
              </div>
              <h2 className="text-lg font-semibold text-[var(--ink)]">
                National Helplines, Legal Aid &amp; PWD Support
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Free, confidential survivor-centered Kenyan emergency and legal contacts.
              </p>
            </div>

            <div className="space-y-3">
              {VERIFIED_KENYA_GBV_DIRECTORY.map((ref) => (
                <div
                  key={ref.id}
                  className="p-3.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-1.5"
                >
                  <div className="text-xs font-semibold text-[var(--accent)]">{ref.category}</div>
                  <div className="text-sm font-semibold text-[var(--ink)]">{ref.name}</div>
                  <p className="text-xs text-[var(--ink-muted)]">{ref.services}</p>
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    {ref.hours} · {ref.countiesCovered}
                  </div>
                  <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                    <a
                      href={ref.telHref}
                      className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--accent)] hover:underline"
                    >
                      <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                      {ref.phoneDisplay}
                    </a>
                    {ref.websiteUrl && (
                      <a
                        href={ref.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--ink-muted)] hover:text-[var(--ink)] underline underline-offset-2"
                      >
                        Official Website
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Surface>
        </div>
      )}

      {/* =================================================================
          TAB 3: POLICY & ACTION RESEARCH REPOSITORY + 1+1=3 COLLISION
         ================================================================= */}
      {subTab === 'research_collision' && (
        <div className="space-y-6">
          {/* 1+1=3 Collision Feature: Grassroots Voice + Nerve Centre Trend -> Draft Policy Brief */}
          <Surface className="p-5 sm:p-6 space-y-5 border-[var(--ochre)]/35">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>1+1=3 Collision Workspace · Evidence-to-Policy Traceability</span>
                </div>
                <h2 className="text-xl font-semibold text-[var(--ink)]">
                  Link Nerve Centre Trends &amp; Community Dialogues into Draft Policy Briefs
                </h2>
                <p className="text-xs text-[var(--ink-muted)] max-w-3xl">
                  Attach anonymized Nerve Centre trends (100% zero PII) alongside grassroots community dialogue insights to generate an actionable policy brief with a verifiable evidence line from village baraza to national advocacy.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                data-testid="export-policy-brief-md-btn"
                onClick={() => {
                  triggerBrowserDownload(
                    generatedBrief.markdownDocument,
                    `peacenet-policy-brief-${briefCounty.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`,
                    'text/markdown;charset=utf-8'
                  );
                  onNotify?.(`Exported traceable policy brief "${generatedBrief.title}".`);
                }}
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Export Policy Brief (.md)</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Pickers: Trends + Forums */}
              <div className="lg:col-span-5 space-y-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[var(--ink)]">
                    1. Anonymized Nerve Centre Trends ({attachedTrends.length} attached)
                  </h3>
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {anonymizedTrends.map((trend) => {
                      const attached = selectedTrendIds.includes(trend.id);
                      return (
                        <button
                          key={trend.id}
                          type="button"
                          data-testid={`attach-trend-${trend.id}`}
                          aria-pressed={attached}
                          onClick={() => setSelectedTrendIds((prev) => toggleId(prev, trend.id))}
                          className={`w-full text-left p-3 rounded-md border text-xs transition-colors cursor-pointer ${
                            attached
                              ? 'bg-[var(--sage-soft)] border-[var(--accent)] text-[var(--ink)]'
                              : 'bg-[var(--canvas)] border-[var(--border)] text-[var(--ink-muted)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ink)]">
                            <span>
                              {trend.county} · {trend.category.replace(/_/g, ' ')}
                            </span>
                            <span className="font-mono text-[var(--accent)]">
                              {attached ? 'Attached' : '+ Attach'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] font-mono text-[var(--accent)]">
                            {trend.signalCount} signals · {trend.urgentSharePercent}% urgent · {trend.piiRedactionStatus}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[var(--ink)]">
                    2. Community Dialogue Insights ({attachedForums.length} attached)
                  </h3>
                  <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                    {forums.map((forum) => {
                      const attached = selectedForumIds.includes(forum.id);
                      return (
                        <button
                          key={forum.id}
                          type="button"
                          aria-pressed={attached}
                          onClick={() => setSelectedForumIds((prev) => toggleId(prev, forum.id))}
                          className={`w-full text-left p-3 rounded-md border text-xs transition-colors cursor-pointer ${
                            attached
                              ? 'bg-[var(--ochre-soft)] border-[var(--ochre)] text-[var(--ink)]'
                              : 'bg-[var(--canvas)] border-[var(--border)] text-[var(--ink-muted)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ink)]">
                            <span className="truncate">{forum.title}</span>
                            <span className="font-mono shrink-0 text-[var(--ochre)]">
                              {attached ? 'Attached' : '+ Attach'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                            {forum.county} · {forum.replyCount} voices
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Live Draft Policy Brief + Traceable Line */}
              <div className="lg:col-span-7 space-y-4 p-4 rounded-md border border-[var(--border)] bg-[var(--canvas)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="brief-title" className="block text-xs font-medium text-[var(--ink)] mb-1">
                      Draft Policy Brief Title
                    </label>
                    <input
                      id="brief-title"
                      type="text"
                      value={briefTitle}
                      onChange={(e) => setBriefTitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="brief-level" className="block text-xs font-medium text-[var(--ink)] mb-1">
                      Target Advocacy Authority
                    </label>
                    <select
                      id="brief-level"
                      value={briefLevel}
                      onChange={(e) =>
                        setBriefLevel(
                          e.target.value as
                            | 'County Assembly / Executive'
                            | 'National Parliament / NCIC / Ministry'
                        )
                      }
                      className="w-full px-3 py-1.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    >
                      <option value="County Assembly / Executive">County Assembly / Executive</option>
                      <option value="National Parliament / NCIC / Ministry">
                        National Parliament / NCIC / Ministry
                      </option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="brief-county" className="block text-xs font-medium text-[var(--ink)] mb-1">
                      Lead Focus County
                    </label>
                    <select
                      id="brief-county"
                      value={briefCounty}
                      onChange={(e) => setBriefCounty(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    >
                      {ALL_47_KENYA_COUNTIES.map((c) => (
                        <option key={c.code} value={c.county}>
                          {c.county} County
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="brief-org" className="block text-xs font-medium text-[var(--ink)] mb-1">
                    Lead Research Partner
                  </label>
                  <input
                    id="brief-org"
                    type="text"
                    value={briefAuthorOrg}
                    onChange={(e) => setBriefAuthorOrg(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                  />
                </div>

                <div className="space-y-3 pt-2 border-t border-[var(--border)]" data-testid="traceable-brief-preview">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Traceable Line: Grassroots Voice -&gt; Anonymized Nerve Centre Trend -&gt; Policy Reform
                    </span>
                  </div>

                  {generatedBrief.traceableChains.map((chain, idx) => (
                    <div
                      key={chain.chainId}
                      className="p-3 rounded-md bg-[var(--surface)] border border-[var(--border)] space-y-1.5 text-xs"
                    >
                      <div className="font-mono font-semibold text-[var(--ink-muted)]">
                        Evidence Thread #{idx + 1}
                      </div>
                      <p className="text-[var(--ink)]">
                        <strong className="text-[var(--ochre)]">1. Grassroots Voice:</strong>{' '}
                        {chain.grassrootsVoice}
                      </p>
                      <p className="text-[var(--ink)]">
                        <strong className="text-[var(--accent)]">2. Nerve Centre Signal:</strong>{' '}
                        {chain.nerveCentreTrend}
                      </p>
                      <p className="text-[var(--ink)] font-medium">
                        <strong className="text-[var(--ink)]">3. Policy Reform Ask:</strong>{' '}
                        {chain.policyReform}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Surface>

          {/* Searchable Conflict Mapping & Policy Research Library */}
          <Surface className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="text-xl font-semibold text-[var(--ink)]">
                  Policy &amp; Action Research Repository ({filteredResearch.length})
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search research repository"
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                  placeholder="Search conflict maps, Art. 54, GBV, water..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <select
                aria-label="Filter by document type"
                value={resType}
                onChange={(e) => setResType(e.target.value as ResearchDocType | 'all')}
                className="px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="all">All Research Categories</option>
                <option value="conflict_mapping">Conflict Mapping Reports</option>
                <option value="policy_brief">Policy Briefs</option>
                <option value="field_research">Field Research Studies</option>
              </select>

              <select
                aria-label="Filter research by county"
                value={resCounty}
                onChange={(e) => setResCounty(e.target.value)}
                className="px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="all">All Research Counties</option>
                {Array.from(new Set(SEED_RESEARCH_REPOSITORY.map((r) => r.county))).map((c) => (
                  <option key={c} value={c}>
                    {c} County
                  </option>
                ))}
              </select>
            </div>
          </Surface>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredResearch.map((item) => (
              <Surface key={item.id} as="article" className="p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--accent)] uppercase tracking-wide">
                      {item.docType.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono text-[var(--ink-muted)]">
                      {item.county} ({item.region}) · {item.publishedPeriod}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--ink)]">{item.title}</h3>
                  <p className="text-xs text-[var(--ink-muted)]">{item.leadAuthors}</p>
                  <p className="text-sm text-[var(--ink)] leading-relaxed">{item.executiveSummary}</p>
                  <div className="text-xs text-[var(--ink-muted)] pt-2 border-t border-[var(--border)]">
                    <strong className="text-[var(--ink)]">Policy Recommendations:</strong>
                    <ul className="list-disc pl-5 mt-1 space-y-0.5">
                      {item.policyRecommendations.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--accent)] font-medium">
                    {item.thematicFocus.join(' · ')}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const md = `# ${item.title}\n\n${item.leadAuthors}\n${item.county} (${item.region}) · ${item.publishedPeriod}\n\n## Summary\n${item.executiveSummary}\n\n## Recommendations\n${item.policyRecommendations.map((r) => `- ${r}`).join('\n')}\n`;
                      triggerBrowserDownload(
                        md,
                        `peacenet-${item.id}.md`,
                        'text/markdown;charset=utf-8'
                      );
                    }}
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download Brief</span>
                  </Button>
                </div>
              </Surface>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
