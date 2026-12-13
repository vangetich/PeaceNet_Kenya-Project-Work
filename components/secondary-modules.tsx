'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { TRANSLATIONS } from '@/lib/i18n';
import { computeCountyIndicators, filterCountyIndicators } from '@/lib/kenya-regions';
import {
  buildPeaceSummaryCsv,
  buildPeaceSummaryFilename,
  buildPeaceSummaryPdfBytes,
  triggerBrowserDownload,
} from '@/lib/report-export';
import { formatNumber } from '@/lib/utils';
import { canPerformAction } from '@/lib/rbac';
import type {
  CoalitionProject,
  CollisionLink,
  FieldReport,
  InclusiveForum,
  KenyaRegion,
  LanguageCode,
  OfflineQueueItem,
  Organization,
  PeaceMapEvent,
  SustainabilityMetric,
  UserRole,
} from '@/lib/types';
import { Button, SectionHeader, Surface } from './ui/primitives';
import { OrganizationsStrip } from './collision-engine-panel';

export function CoalitionsPanel({
  projects,
  organizations,
  language,
  lowBandwidth,
}: {
  projects: CoalitionProject[];
  organizations: Organization[];
  language: LanguageCode;
  lowBandwidth: boolean;
}) {
  const t = TRANSLATIONS[language];
  const orgById = new Map(organizations.map((o) => [o.id, o]));

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.sections.coalitionsTitle}
        description={t.sections.coalitionsDesc}
      />

      {!lowBandwidth && (
        <Surface className="overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[220px] bg-[var(--surface-muted)]">
            <Image
              src="/images/peace-builders-coalition.jpg"
              alt="Kenyan inter-faith leaders and civil society partners reviewing a regional peace map together"
              fill
              sizes="(max-width: 1024px) 100vw, 42vw"
              className="object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="lg:col-span-7 p-6 flex flex-col justify-center gap-3">
            <span className="text-xs font-medium text-[var(--accent)]">
              Peace and Development Network Trust · 1992 – 2026
            </span>
            <h3 className="text-xl font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Ushirikiano wa Mashirika ya Kiraia, CBO na Viongozi wa Dini'
                : 'Shared Stewardship Across CSOs, CBOs & Inter-Faith Councils'}
            </h3>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              {language === 'sw'
                ? 'Kila mradi wa muungano huunganisha viongozi wa kijamii wa karibu na uwezo wa kitaifa wa PeaceNet ili matokeo ya mazungumzo yadumu vizazi vingi.'
                : 'Each coalition pairs grassroots legitimacy with regional coordination—turning individual dialogues into co-funded water compacts, youth cooperatives, and uninterrupted school calendars.'}
            </p>
          </div>
        </Surface>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {projects.map((project) => {
          const lead = orgById.get(project.leadOrgId);
          return (
            <Surface key={project.id} as="article" className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-x-2">
                  <span className="font-medium text-[var(--accent)] capitalize">{project.status}</span>
                  <span aria-hidden="true">·</span>
                  <span>{project.county} County</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatNumber(project.beneficiaries)}{' '}
                    {language === 'sw' ? 'wanufaika' : 'residents reached'}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-[var(--ink)]">{project.title}</h3>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                  {project.description}
                </p>
              </div>
              <div className="pt-3 border-t border-[var(--border)] flex flex-col gap-1 text-xs text-[var(--ink-muted)]">
                <div>
                  <span className="font-medium text-[var(--ink)]">
                    {language === 'sw' ? 'Mratibu Mkuu: ' : 'Lead Partner: '}
                  </span>
                  {lead?.name ?? project.leadOrgId}
                </div>
                <div>{project.sdgTags.join(' · ')}</div>
              </div>
            </Surface>
          );
        })}
      </div>

      <OrganizationsStrip organizations={organizations} language={language} />
    </div>
  );
}

export function InclusiveForumsPanel({
  forums,
  language,
  onAddVoice,
}: {
  forums: InclusiveForum[];
  language: LanguageCode;
  onAddVoice: (forumId: string, voiceNote: string, speakerGroup: string) => Promise<void>;
}) {
  const t = TRANSLATIONS[language];
  const [activeForumId, setActiveForumId] = useState<string | null>(null);
  const [voiceNote, setVoiceNote] = useState('');
  const [speakerGroup, setSpeakerGroup] = useState('Women Peacebuilders');
  const [validationMsg, setValidationMsg] = useState<string | null>(null);

  const handleVoiceSubmit = async (e: React.FormEvent, forumId: string) => {
    e.preventDefault();
    if (voiceNote.trim().length < 6) {
      setValidationMsg(
        language === 'sw'
          ? 'Tafadhali andika angalau herufi 6 za mchango wako.'
          : 'Please enter at least 6 characters for your community contribution.'
      );
      return;
    }
    setValidationMsg(null);
    await onAddVoice(forumId, voiceNote, speakerGroup);
    setVoiceNote('');
    setActiveForumId(null);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.sections.forumsTitle}
        description={t.sections.forumsDesc}
      />

      <div className="space-y-4">
        {forums.map((forum) => {
          const isReplying = activeForumId === forum.id;
          return (
            <Surface key={forum.id} as="article" className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-x-2">
                    <span className="font-medium text-[var(--accent)]">
                      {forum.status.replace('_', ' ')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{forum.county} County</span>
                    <span aria-hidden="true">·</span>
                    <span>{forum.language.toUpperCase()}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {forum.replyCount} {language === 'sw' ? 'sauti za jamii' : 'community voices'}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--ink)]">{forum.title}</h3>
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed max-w-3xl">
                    {forum.prompt}
                  </p>
                </div>

                {forum.status !== 'accord_adopted' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setActiveForumId(isReplying ? null : forum.id)}
                  >
                    <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                    <span>{t.actions.addReply}</span>
                  </Button>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
                <div className="md:col-span-4 text-[var(--ink-muted)]">
                  <span className="font-semibold text-[var(--ink)] block mb-1">
                    {language === 'sw' ? 'Makundi Yaliyowakilishwa' : 'Represented Groups'}
                  </span>
                  {forum.participantGroups.join(' · ')}
                </div>
                <div className="md:col-span-8 text-[var(--ink)] leading-relaxed">
                  <span className="font-semibold text-[var(--accent)] block mb-1">
                    {language === 'sw' ? 'Muhtasari wa Makubaliano' : 'Emerging Consensus Summary'}
                  </span>
                  {forum.consensusSummary}
                </div>
              </div>

              {isReplying && (
                <form
                  onSubmit={(e) => void handleVoiceSubmit(e, forum.id)}
                  className="pt-4 border-t border-[var(--border)] space-y-3"
                >
                  {validationMsg && (
                    <p role="alert" className="text-xs font-medium text-[var(--ochre)]">
                      {validationMsg}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor={`group-${forum.id}`}
                        className="block text-xs font-medium text-[var(--ink)] mb-1"
                      >
                        {language === 'sw' ? 'Kundi la Msemaji' : 'Delegation Group'}
                      </label>
                      <select
                        id={`group-${forum.id}`}
                        value={speakerGroup}
                        onChange={(e) => setSpeakerGroup(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                      >
                        <option value="Women Peacebuilders">Women Peacebuilders</option>
                        <option value="Council of Elders">Council of Elders</option>
                        <option value="Youth Representatives">Youth Representatives</option>
                        <option value="Inter-Faith Leaders">Inter-Faith Leaders</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`voice-${forum.id}`}
                        className="block text-xs font-medium text-[var(--ink)] mb-1"
                      >
                        {language === 'sw' ? 'Pendekezo la Amani' : 'Community Proposal or Observation'}
                      </label>
                      <input
                        id={`voice-${forum.id}`}
                        type="text"
                        maxLength={280}
                        value={voiceNote}
                        onChange={(e) => setVoiceNote(e.target.value)}
                        placeholder={
                          language === 'sw'
                            ? 'Andika wazo la pamoja (Kiswahili au Kiingereza)...'
                            : 'Share a grounded proposal in English or Kiswahili...'
                        }
                        className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setActiveForumId(null)}>
                      {t.actions.cancel}
                    </Button>
                    <Button type="submit" variant="primary" size="sm">
                      {language === 'sw' ? 'Hifadhi Sauti' : 'Save Contribution'}
                    </Button>
                  </div>
                </form>
              )}
            </Surface>
          );
        })}
      </div>
    </div>
  );
}

export function SustainabilityMetricsPanel({
  metrics,
  reports = [],
  events = [],
  organizations = [],
  projects = [],
  collisions = [],
  selectedRegion = 'all',
  selectedCounty = 'all',
  role,
  language,
  onNotify,
  titleOverride,
  descriptionOverride,
}: {
  metrics: SustainabilityMetric[];
  reports?: FieldReport[];
  events?: PeaceMapEvent[];
  organizations?: Organization[];
  projects?: CoalitionProject[];
  collisions?: CollisionLink[];
  selectedRegion?: KenyaRegion | 'all';
  selectedCounty?: string;
  role: UserRole;
  language: LanguageCode;
  onNotify?: (message: string) => void;
  titleOverride?: string;
  descriptionOverride?: string;
}) {
  const t = TRANSLATIONS[language];
  const canExportJson = canPerformAction(role, 'export_research_data');
  const [themeFilter, setThemeFilter] = useState<'all' | SustainabilityMetric['category']>('all');

  const allIndicators = computeCountyIndicators(
    reports,
    events,
    organizations,
    projects,
    collisions
  );
  const filteredIndicators = filterCountyIndicators(allIndicators, selectedRegion, 'all');

  const visibleMetrics = metrics.filter((m) => {
    if (themeFilter !== 'all' && m.category !== themeFilter) return false;
    if (selectedCounty !== 'all' && m.county.toLowerCase() !== selectedCounty.toLowerCase()) {
      return false;
    }
    return true;
  });

  const exportMetrics = visibleMetrics.length > 0 ? visibleMetrics : metrics;

  const handleExportCsv = () => {
    const csv = buildPeaceSummaryCsv({
      region: selectedRegion,
      selectedCounty,
      indicatorLayer: 'all',
      indicators: filteredIndicators,
      metrics: exportMetrics,
    });
    const filename = buildPeaceSummaryFilename(selectedRegion, selectedCounty, 'csv');
    triggerBrowserDownload(csv, filename, 'text/csv;charset=utf-8');
    onNotify?.(
      language === 'sw'
        ? `Ripoti ya CSV (${filename}) imepakuliwa.`
        : `Exported formatted CSV summary (${filename}) with county heatmaps and ${exportMetrics.length} peace metrics.`
    );
  };

  const handleExportPdf = () => {
    const pdfBytes = buildPeaceSummaryPdfBytes({
      region: selectedRegion,
      selectedCounty,
      indicatorLayer: 'all',
      indicators: filteredIndicators,
      metrics: exportMetrics,
    });
    const filename = buildPeaceSummaryFilename(selectedRegion, selectedCounty, 'pdf');
    triggerBrowserDownload(pdfBytes, filename, 'application/pdf');
    onNotify?.(
      language === 'sw'
        ? `Ripoti ya PDF (${filename}) imepakuliwa.`
        : `Exported formatted PDF summary report (${filename}) with county heatmaps and ${exportMetrics.length} peace metrics.`
    );
  };

  const handleExportJson = () => {
    triggerBrowserDownload(
      JSON.stringify(
        {
          organization: 'PeaceNet Kenya',
          scope: { region: selectedRegion, county: selectedCounty, themeFilter },
          exportedAt: new Date().toISOString(),
          countyIndicators: filteredIndicators,
          metrics: exportMetrics,
        },
        null,
        2
      ),
      'peacenet-kenya-sustainability-metrics.json',
      'application/json'
    );
    onNotify?.('Exported open JSON research dataset (peacenet-kenya-sustainability-metrics.json).');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={titleOverride ?? t.sections.metricsTitle}
        description={descriptionOverride ?? t.sections.metricsDesc}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" onClick={handleExportPdf}>
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'sw' ? 'Hamisha PDF' : 'Export PDF Report'}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportCsv}>
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.actions.exportCsv}</span>
            </Button>
            {canExportJson && (
              <Button variant="secondary" size="sm" onClick={handleExportJson}>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.actions.exportJson}</span>
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter sustainability metrics by theme">
          {(
            [
              { id: 'all', label: language === 'sw' ? 'Mada Zote' : 'All Themes' },
              { id: 'cohesion', label: language === 'sw' ? 'Mshikamano' : 'Social Cohesion' },
              { id: 'climate_peace', label: language === 'sw' ? 'Hali ya Hewa' : 'Climate & Water' },
              { id: 'livelihood', label: language === 'sw' ? 'Maisha na Biashara' : 'Livelihood' },
              { id: 'inclusion', label: language === 'sw' ? 'Ushirikishwaji' : 'Inclusion' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setThemeFilter(opt.id)}
              aria-pressed={themeFilter === opt.id}
              className={`px-2.5 py-1.5 rounded border cursor-pointer transition-colors ${
                themeFilter === opt.id
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-medium'
                  : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)] hover:text-[var(--ink)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="text-[var(--ink-muted)] font-mono">
          {selectedRegion === 'all' ? 'All 8 Regions' : `${selectedRegion} Region`} ·{' '}
          {exportMetrics.length} metrics
        </span>
      </div>

      <Surface className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-xs text-[var(--ink-muted)]">
              <th className="py-3 px-4 font-medium">County</th>
              <th className="py-3 px-4 font-medium">Indicator</th>
              <th className="py-3 px-4 font-medium">Theme</th>
              <th className="py-3 px-4 text-right font-medium">Baseline</th>
              <th className="py-3 px-4 text-right font-medium">Current</th>
              <th className="py-3 px-4 text-right font-medium">Target</th>
              <th className="py-3 px-4 font-medium w-44">Progress</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {exportMetrics.map((m) => {
              const span = m.target - m.baseline;
              const pct = span === 0 ? 100 : Math.max(0, Math.min(100, Math.round(((m.value - m.baseline) / span) * 100)));
              return (
                <tr key={m.id} className="hover:bg-[var(--surface-muted)]/60 transition-colors">
                  <td className="py-3.5 px-4 font-medium text-[var(--ink)] whitespace-nowrap">
                    {m.county}
                    <div className="text-xs font-mono text-[var(--ink-muted)]">{m.period}</div>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--ink)] max-w-md">{m.indicator}</td>
                  <td className="py-3.5 px-4 text-xs text-[var(--ink-muted)] capitalize whitespace-nowrap">
                    {m.category.replace('_', ' ')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[var(--ink-muted)]">
                    {formatNumber(m.baseline)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[var(--accent)]">
                    {formatNumber(m.value)} <span className="text-xs font-normal text-[var(--ink-muted)]">{m.unit}</span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[var(--ink-muted)]">
                    {formatNumber(m.target)}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent)] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[var(--ink)] w-9 text-right">
                        {pct}%
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Surface>
    </div>
  );
}

const SCHEMA_ENTITIES = [
  {
    name: 'users (+ users/{uid}/private/info)',
    purpose: '4-role RBAC profiles with strict PII split collection isolation (email/phone owner-only).',
    links: 'Linked to Organization via organizationId; authorId across reports & forums.',
  },
  {
    name: 'organizations',
    purpose: 'NGOs, CBOs, Inter-Faith Councils, Youth & Women Peace Networks with Kenyan lat/lng coordinates across 8 regions.',
    links: 'Spatial match target for Peace Service Operations; leadOrgId / partnerOrgIds in Coalition Projects.',
  },
  {
    name: 'field_reports',
    purpose: 'SMS, USSD, Voice Desk & Offline PWA early warnings with blueprint-synced length & geo bounds.',
    links: 'Primary trigger for Peace Service Operations (sourceId); linkedReportId on Peace Map Events.',
  },
  {
    name: 'peace_map_events',
    purpose: 'Geolocated dialogues, resource-sharing compacts, and verified peace accords across 47 counties.',
    links: 'References linkedReportId; materialized automatically when a Peace Service Operation activates.',
  },
  {
    name: 'coalition_projects',
    purpose: 'Multi-organization peacebuilding initiatives tracking SDG alignment and beneficiaries.',
    links: 'Connects leadOrgId + partnerOrgIds + matched county Field Reports & Metrics.',
  },
  {
    name: 'inclusive_forums',
    purpose: 'Bilingual (EN/SW) deliberative circles uniting elders, women peacebuilders, youth & clerics.',
    links: 'Consensus summaries feed directly into Coalition Projects and Peace Accords.',
  },
  {
    name: 'sustainability_metrics',
    purpose: 'Longitudinal Peace Dividend indicators (school days, water corridors, trade continuity).',
    links: 'Measures measurable third-order outcomes of activated coalitions by county & quarter.',
  },
  {
    name: 'collision_links',
    purpose: 'First-class Peace Service Operations ledger recording synergy score, rationale & emergent action.',
    links: 'Bridges sourceType/sourceId + targetType/targetId into verified emergent taskforces.',
  },
  {
    name: 'collaboration_tasks',
    purpose: 'Emergent cross-module collaboration tasks generated by the backend TypeScript Peace Service Operations API.',
    links: 'Links sourceReportId + assignedOrgId + linkedProjectId with checklist tracking and IndexedDB offline sync.',
  },
];

export function ArchitectureSchemaPanel({
  offlineQueue,
  isOnline,
  language,
  onSyncNow,
}: {
  offlineQueue: OfflineQueueItem[];
  isOnline: boolean;
  language: LanguageCode;
  onSyncNow: () => void;
}) {
  const t = TRANSLATIONS[language];

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.sections.schemaTitle}
        description={t.sections.schemaDesc}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Connected Entity Relational Schema */}
        <Surface className="lg:col-span-8 p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
            <Database className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[var(--ink)]">
              Connected MongoDB Atlas & Express MERN Data Model
            </h3>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {SCHEMA_ENTITIES.map((ent) => (
              <div key={ent.name} className="py-3 first:pt-0 last:pb-0">
                <div className="font-mono text-xs font-semibold text-[var(--accent)]">
                  /{ent.name}
                </div>
                <p className="mt-1 text-sm text-[var(--ink)]">{ent.purpose}</p>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{ent.links}</p>
              </div>
            ))}
          </div>
        </Surface>

        {/* RBAC & Live Offline Sync Queue */}
        <div className="lg:col-span-4 space-y-5">
          <Surface className="p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--border)]">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Role-Based Access Control (4 Roles)
              </h3>
            </div>
            <ul className="space-y-2.5 text-xs text-[var(--ink-muted)]">
              <li>
                <span className="font-semibold text-[var(--ink)]">Field Monitor:</span> Submit SMS/PWA signals, triage alerts, activate Peace Service Operations, IndexedDB offline sync.
              </li>
              <li>
                <span className="font-semibold text-[var(--ink)]">CSO / Inter-Faith Partner:</span> Dispatch rapid taskforces, coordinate coalition projects, host forums, AI policy briefs.
              </li>
              <li>
                <span className="font-semibold text-[var(--ink)]">Policy Researcher:</span> Longitudinal metrics analysis, Gemini AI Policy Assistant, CSV/JSON open data exports, schema audit.
              </li>
              <li>
                <span className="font-semibold text-[var(--ink)]">Public Visitor:</span> Transparent national peace observatory, county heatmaps, verified accords, public forum voices.
              </li>
            </ul>
          </Surface>

          <Surface className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--ochre)]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  IndexedDB Offline Sync Outbox
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                {offlineQueue.length} items
              </span>
            </div>

            {offlineQueue.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                {t.accessibility.allSynced}. Toggle &ldquo;{t.accessibility.simulateOffline}&rdquo; in the sidebar to test offline rural queueing.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border)] text-xs">
                {offlineQueue.map((item) => (
                  <li key={item.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[var(--ink)] truncate">
                      {item.collection}/{item.docId}
                    </span>
                    <span className="font-mono text-[var(--ochre)] shrink-0">{item.status}</span>
                  </li>
                ))}
              </ul>
            )}

            {offlineQueue.length > 0 && isOnline && (
              <Button variant="ochre" size="sm" className="w-full" onClick={onSyncNow}>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.accessibility.syncNow}</span>
              </Button>
            )}
          </Surface>
        </div>
      </div>
    </div>
  );
}
