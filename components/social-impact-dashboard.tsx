'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Award,
  BookOpen,
  FileSpreadsheet,
  FileText,
  Handshake,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  buildImpactBriefCsv,
  buildImpactBriefFilename,
  buildImpactBriefPdfBytes,
  triggerBrowserDownload,
  type ImpactBriefAudience,
} from '@/lib/report-export';
import { ALL_47_KENYA_COUNTIES } from '@/lib/kenya-counties-47';
import { computeCountyIndicators } from '@/lib/kenya-regions';
import {
  computeSocialImpactOverview,
  SEED_SUSTAINABILITY_LOOPS,
  type SustainabilityLoopRecord,
} from '@/lib/social-impact';
import { formatNumber } from '@/lib/utils';
import type {
  CoalitionProject,
  CollaborationTask,
  CollisionLink,
  FieldReport,
  InclusiveForum,
  KenyaRegion,
  LanguageCode,
  Organization,
  PeaceMapEvent,
  SustainabilityMetric,
  UserRole,
} from '@/lib/types';
import { SustainabilityMetricsPanel } from './secondary-modules';
import { Button, MetricCell, Surface } from './ui/primitives';

const PeaceVolatilityChart = dynamic(
  () => import('./peace-volatility-chart').then((m) => m.PeaceVolatilityChart),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-xs text-[var(--ink-muted)]">
        Loading 12-month Recharts volatility timeline…
      </div>
    ),
  }
);

const RegionalComparisonPanel = dynamic(
  () => import('./regional-comparison-panel').then((m) => m.RegionalComparisonPanel),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-xs text-[var(--ink-muted)]">
        Loading side-by-side regional comparison…
      </div>
    ),
  }
);

const AUDIENCE_OPTIONS: ImpactBriefAudience[] = [
  'Community Accountability Baraza',
  'County Assembly / CIDP Hearing',
  'Development Partner / Consortium Brief',
];

export function SocialImpactDashboard({
  metrics,
  reports,
  events,
  organizations,
  projects,
  forums,
  collisions,
  collaborationTasks,
  selectedRegion,
  selectedCounty: initialCounty,
  role,
  language,
  onNotify,
}: {
  metrics: SustainabilityMetric[];
  reports: FieldReport[];
  events: PeaceMapEvent[];
  organizations: Organization[];
  projects: CoalitionProject[];
  forums: InclusiveForum[];
  collisions: CollisionLink[];
  collaborationTasks: CollaborationTask[];
  selectedRegion: KenyaRegion | 'all';
  selectedCounty: string;
  role: UserRole;
  language: LanguageCode;
  onNotify?: (message: string) => void;
}) {
  const [countyScope, setCountyScope] = useState<string>(initialCounty || 'all');
  const [projectScope, setProjectScope] = useState<string>('all');
  const [audience, setAudience] = useState<ImpactBriefAudience>('Community Accountability Baraza');
  const [loops, setLoops] = useState<SustainabilityLoopRecord[]>(SEED_SUSTAINABILITY_LOOPS);
  const [showBriefPreview, setShowBriefPreview] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Interactive toolkit reuse tracker form state (default to first county not yet listed on selected loop)
  const [selectedLoopId, setSelectedLoopId] = useState<string>(SEED_SUSTAINABILITY_LOOPS[0].id);
  const [adoptingCounty, setAdoptingCounty] = useState<string>('Nandi');

  const overview = useMemo(
    () =>
      computeSocialImpactOverview({
        reports,
        events,
        organizations,
        projects,
        forums,
        metrics,
        collisions,
        collaborationTasks,
        sustainabilityLoops: loops,
        countyFilter: countyScope,
        projectFilter: projectScope,
      }),
    [
      collaborationTasks,
      collisions,
      countyScope,
      events,
      forums,
      loops,
      metrics,
      organizations,
      projectScope,
      projects,
      reports,
    ]
  );

  const countyIndicators = useMemo(
    () => computeCountyIndicators(reports, events, organizations, projects, collisions),
    [collisions, events, organizations, projects, reports]
  );

  const selectedProjectObj = projects.find((p) => p.id === projectScope);

  const availableCounties = useMemo(() => {
    const names = new Set<string>([
      ...SEED_SUSTAINABILITY_LOOPS.map((l) => l.county),
      ...projects.map((p) => p.county),
      ...organizations.map((o) => o.county),
      ...reports.map((r) => r.county),
    ]);
    return Array.from(names).sort();
  }, [organizations, projects, reports]);

  const handleRecordToolkitAdaptation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adoptingCounty) return;

    const targetLoop = loops.find((l) => l.id === selectedLoopId);
    if (!targetLoop) return;

    const alreadyListed =
      targetLoop.reusedInCounties.includes(adoptingCounty) ||
      targetLoop.county.toLowerCase() === adoptingCounty.toLowerCase();

    if (alreadyListed) {
      onNotify?.(`${adoptingCounty} County is already recorded in this toolkit reuse loop.`);
      return;
    }

    const updatedReuses = [...targetLoop.reusedInCounties, adoptingCounty];
    setLoops((prev) =>
      prev.map((loop) =>
        loop.id === selectedLoopId
          ? {
              ...loop,
              reusedInCounties: updatedReuses,
              continuityScorePercent: Math.min(99, loop.continuityScorePercent + 1),
            }
          : loop
      )
    );

    const nextCandidate = ALL_47_KENYA_COUNTIES.find(
      (c) =>
        c.county.toLowerCase() !== targetLoop.county.toLowerCase() &&
        !updatedReuses.includes(c.county)
    );
    if (nextCandidate) {
      setAdoptingCounty(nextCandidate.county);
    }

    onNotify?.(
      language === 'sw'
        ? `Kaunti ya ${adoptingCounty} imeongezwa kwenye matumizi ya mwongozo: ${targetLoop.toolkitName}.`
        : `Recorded cross-county toolkit reuse in ${adoptingCounty} County (${targetLoop.toolkitName}).`
    );
  };

  const handleExportBriefPdf = () => {
    const pdfBytes = buildImpactBriefPdfBytes({
      overview,
      projectTitle: selectedProjectObj?.title,
      audience,
    });
    const filename = buildImpactBriefFilename(countyScope, projectScope, 'pdf');
    triggerBrowserDownload(pdfBytes, filename, 'application/pdf');
    const msg =
      language === 'sw'
        ? `Muhtasari wa Athari (${filename}) umepakuliwa kama PDF.`
        : `Downloaded formatted Impact Brief PDF (${filename}) prepared for ${audience}.`;
    setExportNotice(msg);
    onNotify?.(msg);
  };

  const handleExportBriefCsv = () => {
    const csv = buildImpactBriefCsv({
      overview,
      projectTitle: selectedProjectObj?.title,
      audience,
    });
    const filename = buildImpactBriefFilename(countyScope, projectScope, 'csv');
    triggerBrowserDownload(csv, filename, 'text/csv;charset=utf-8');
    const msg =
      language === 'sw'
        ? `Takwimu za Athari (${filename}) zimepakuliwa kama CSV.`
        : `Exported Impact Brief CSV (${filename}) for ${audience}.`;
    setExportNotice(msg);
    onNotify?.(msg);
  };

  return (
    <div className="space-y-8" data-testid="social-impact-dashboard">
      {/* Header + 1+1=3 Collision Banner */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)]">
              {language === 'sw'
                ? 'Dashibodi ya Athari za Kijamii na Uendelevu'
                : 'Social Impact & Sustainability Dashboard'}
            </h1>
            <p className="text-sm text-[var(--ink-muted)] max-w-3xl leading-relaxed">
              {language === 'sw'
                ? 'Inaunganisha kila kituo cha PeaceNet Kenya kuonyesha jinsi ushirikiano wa mashinani unavyounda amani endelevu na maendeleo yanayoongozwa na wananchi.'
                : 'Tying every PeaceNet Kenya module together to show how grassroots civil society teamwork produces durable, community-owned peace and development.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              data-testid="impact-export-pdf-btn"
              onClick={handleExportBriefPdf}
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>{language === 'sw' ? 'Pakua Muhtasari (PDF)' : 'Generate PDF Brief'}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              data-testid="impact-export-csv-btn"
              onClick={handleExportBriefCsv}
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>{language === 'sw' ? 'Pakua CSV' : 'Export CSV Brief'}</span>
            </Button>
          </div>
        </div>

        {/* 1+1=3 Collision Formula Architecture Card */}
        <Surface
          className="p-4 sm:p-5 bg-[var(--sage-soft)]/60 border-[var(--accent)]/30 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
          data-testid="impact-collision-banner"
        >
          <div className="space-y-1">
            <div className="text-[11px] font-mono font-semibold text-[var(--accent)]">
              1+1=3 Collision Architecture · Impact & Long-Term Continuity
            </div>
            <p className="text-sm sm:text-base font-semibold text-[var(--ink)]">
              {overview.collisionFormula}
            </p>
          </div>
          <div className="text-xs font-mono text-[var(--ink-muted)] whitespace-nowrap shrink-0">
            47-County Pulse · Local Ownership · Story + Data
          </div>
        </Surface>
      </div>

      {/* Scope Filters & Headline KPIs */}
      <Surface className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="impact-county-filter" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Chuja kwa Kaunti' : 'County Accountability Scope'}
            </label>
            <select
              id="impact-county-filter"
              data-testid="impact-county-filter"
              value={countyScope}
              onChange={(e) => setCountyScope(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              <option value="all">
                {language === 'sw' ? 'Kaunti Zote 47 (Kitaifa)' : 'All 47 Kenyan Counties (National)'}
              </option>
              {availableCounties.map((c) => (
                <option key={c} value={c}>
                  {c} County
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="impact-project-filter" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Chuja kwa Mradi wa Muungano' : 'Coalition Project Scope'}
            </label>
            <select
              id="impact-project-filter"
              data-testid="impact-project-filter"
              value={projectScope}
              onChange={(e) => setProjectScope(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              <option value="all">
                {language === 'sw' ? 'Miradi Yote ya Muungano' : 'All Cross-Sector Coalitions'}
              </option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="impact-brief-audience" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Walengwa wa Muhtasari' : 'Accountability Brief Audience'}
            </label>
            <select
              id="impact-brief-audience"
              data-testid="impact-brief-audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value as ImpactBriefAudience)}
              className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              {AUDIENCE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCell
            label={language === 'sw' ? 'Kielelezo cha Ustahimilivu' : 'Peace Resilience Index'}
            value={`${overview.summaryHeadline.nationalResilienceIndex}/100`}
            subtext={
              overview.scopeCounty === 'all'
                ? `${overview.summaryHeadline.totalCountiesCovered} Kenyan counties synthesized`
                : `${overview.scopeCounty} County resilience score`
            }
            emphasis="forest"
          />
          <MetricCell
            label={language === 'sw' ? 'Ufadhili wa Ndani ya Jamii' : 'Local Funding Diversification'}
            value={`${overview.summaryHeadline.avgLocalFundingPercent}%`}
            subtext="County CIDP, SACCOs & co-ops beyond donor aid"
            emphasis="forest"
          />
          <MetricCell
            label={language === 'sw' ? 'Muendelezo Baada ya Ruzuku' : 'Post-Donor Continuity'}
            value={`${overview.summaryHeadline.avgPostDonorMonths} mo`}
            subtext="Avg active continuity after donor cycles end"
            emphasis="ochre"
          />
          <MetricCell
            label={language === 'sw' ? 'Matumizi Mapya ya Miongozo' : 'Cross-County Toolkit Reuse'}
            value={overview.summaryHeadline.totalCrossCountyReuses}
            subtext="Neighboring county adaptations recorded"
          />
        </div>
      </Surface>

      {/* 1. County & National Peace Resilience Scorecard */}
      <section aria-labelledby="scorecard-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div>
            <h2 id="scorecard-heading" className="text-xl font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? '1. Kadi ya Alama ya Ustahimilivu wa Amani (Kaunti & Taifa)'
                : '1. County & National Peace Resilience Scorecard'}
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {language === 'sw'
                ? 'Vipimo vitano vya pamoja: mizozo iliyotatuliwa mapema, miungano, ushiriki jumuishi, elimu ya uraia, na uhawilishaji wa uwezo.'
                : 'Human-readable resilience progress uniting early de-escalations, cross-sector coalitions, women/youth/PWD inclusion, civic education, and capacity transfers.'}
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--ink-muted)]">
            {overview.scopeCounty === 'all' ? 'National Aggregate' : `${overview.scopeCounty} County`}
          </span>
        </div>

        {/* 5 Core Scorecard Visualizations */}
        <Surface className="divide-y divide-[var(--border)]" data-testid="resilience-scorecard-list">
          {overview.scorecard.map((metric) => (
            <div
              key={metric.id}
              className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
            >
              <div className="lg:col-span-5 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-[var(--ink)]">
                  {language === 'sw' ? metric.labelSw : metric.label}
                </h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  {metric.formulaNote} · <span className="text-[var(--accent)] font-medium">{metric.deltaLabel}</span>
                </p>
              </div>

              <div className="lg:col-span-2 flex items-baseline gap-1.5 lg:justify-end">
                <span className="text-xl font-semibold font-mono tabular-nums text-[var(--accent)]">
                  {formatNumber(metric.value)}
                </span>
                <span className="text-xs text-[var(--ink-muted)]">{metric.unit}</span>
              </div>

              <div className="lg:col-span-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                  <span>Baseline: {formatNumber(metric.baseline)}</span>
                  <span className="font-semibold text-[var(--ink)]">
                    {metric.progressPercent}% of {formatNumber(metric.target)} target
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${metric.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </Surface>

        {/* Inclusion Participation Breakdown Strip (Women, Youth, PWDs, Art. 54) */}
        <Surface className="p-5 space-y-3" data-testid="inclusion-participation-breakdown">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Inclusion Participation Breakdown — Women, Youth & Persons with Disabilities (PWDs)
              </h3>
            </div>
            <span className="text-xs font-mono text-[var(--ink-muted)]">
              Constitutional Art. 54 Compliance · {overview.inclusion.accessibleBarazasPercent}% Accessible Venues
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            {[
              {
                label: 'Women Peacebuilders & Mediators',
                pct: overview.inclusion.womenPercent,
                note: 'Signatories & borehole/market co-chairs',
              },
              {
                label: 'Youth Scouts & Civic Leaders',
                pct: overview.inclusion.youthPercent,
                note: 'Rumour-verification & stage peace desks',
              },
              {
                label: 'Persons with Disabilities (PWDs)',
                pct: overview.inclusion.pwdPercent,
                note: 'Exceeds 5% Art. 54 constitutional floor with KSL',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3.5 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--ink)]">{item.label}</span>
                  <span className="text-base font-semibold font-mono tabular-nums text-[var(--accent)]">
                    {item.pct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${Math.min(100, item.pct)}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--ink-muted)]">{item.note}</p>
              </div>
            ))}
          </div>
        </Surface>

        {/* County Resilience Scorecard Table */}
        <Surface className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs text-[var(--ink-muted)]">
                <th className="py-3 px-4 font-medium">County</th>
                <th className="py-3 px-4 text-right font-medium">Resilience Score</th>
                <th className="py-3 px-4 text-right font-medium">De-escalations</th>
                <th className="py-3 px-4 text-right font-medium">Coalitions</th>
                <th className="py-3 px-4 text-right font-medium">Inclusion %</th>
                <th className="py-3 px-4 text-right font-medium">Civic Reach</th>
                <th className="py-3 px-4 text-right font-medium">Local Funding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {overview.countyRows.map((row) => (
                <tr key={row.county} className="hover:bg-[var(--surface-muted)]/60 transition-colors">
                  <td className="py-3 px-4 font-medium text-[var(--ink)] whitespace-nowrap">
                    {row.county}
                    <span className="ml-2 text-xs text-[var(--ink-muted)] font-normal">
                      {row.region}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[var(--accent)]">
                    {row.resilienceScore}/100
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ink)]">
                    {row.conflictsDeescalated}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ink)]">
                    {row.activeCoalitions}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ink)]">
                    {row.inclusionRatePercent}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--ink)]">
                    {formatNumber(row.civicEducationReach)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--accent)]">
                    {row.localFundingSharePercent}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Surface>
      </section>

      {/* 2. Sustainability Loop Tracker */}
      <section aria-labelledby="sustainability-loop-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div>
            <h2 id="sustainability-loop-heading" className="text-xl font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? '2. Kifuatiliaji cha Mzunguko wa Uendelevu'
                : '2. Sustainability Loop Tracker'}
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {language === 'sw'
                ? 'Hupima uendelevu halisi baada ya miradi ya wafadhili: ufadhili wa ndani, uongozi wa jamii, na matumizi mapya ya miongozo katika kaunti jirani.'
                : 'Measuring long-term permanence beyond one-off events: local funding diversification, community-led continuity after donor cycles end, and cross-county toolkit reuse.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="sustainability-loops-grid">
          {overview.sustainabilityLoops.map((loop) => (
            <Surface key={loop.id} as="article" className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span>
                    {loop.county} County · {loop.region} · {loop.donorCycleEndedLabel}
                  </span>
                  <span className="font-semibold text-[var(--accent)]">{loop.governanceStatus}</span>
                </div>

                <h3 className="text-base font-semibold text-[var(--ink)]">{loop.title}</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Stewarded by <span className="font-medium text-[var(--ink)]">{loop.leadCbo}</span>
                </p>

                {/* 3 Loop Indicators */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="p-2.5 rounded bg-[var(--canvas)] border border-[var(--border)]">
                    <div className="text-[11px] text-[var(--ink-muted)]">Local Funding</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-[var(--accent)]">
                      {loop.localFundingSharePercent}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-[var(--canvas)] border border-[var(--border)]">
                    <div className="text-[11px] text-[var(--ink-muted)]">Post-Donor</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-[var(--ochre)]">
                      {loop.postDonorMonthsActive} mo
                    </div>
                  </div>
                  <div className="p-2.5 rounded bg-[var(--canvas)] border border-[var(--border)]">
                    <div className="text-[11px] text-[var(--ink-muted)]">County Reuses</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-[var(--ink)]">
                      {loop.reusedInCounties.length}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-[var(--ink-muted)] space-y-1 pt-1">
                  <div>
                    <span className="font-medium text-[var(--ink)]">Funding Mix: </span>
                    {loop.localFundingMechanisms.join(' · ')}
                  </div>
                  <div>
                    <span className="font-medium text-[var(--ink)]">Toolkit Reused ({loop.toolkitName}): </span>
                    {loop.reusedInCounties.join(', ')}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                <span className="text-[var(--ink-muted)]">Continuity Health</span>
                <span className="font-mono tabular-nums font-semibold text-[var(--accent)]">
                  {loop.continuityScorePercent}% Sustained
                </span>
              </div>
            </Surface>
          ))}
        </div>

        {/* Interactive Cross-County Toolkit Reuse Logger */}
        <Surface className="p-4 sm:p-5 bg-[var(--canvas)]">
          <form
            onSubmit={handleRecordToolkitAdaptation}
            className="flex flex-col md:flex-row md:items-end gap-3"
          >
            <div className="flex-1">
              <label htmlFor="reuse-loop-select" className="block text-xs font-medium text-[var(--ink)] mb-1">
                Toolkit / Peace Model Adapted
              </label>
              <select
                id="reuse-loop-select"
                value={selectedLoopId}
                onChange={(e) => setSelectedLoopId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
              >
                {loops.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.county}: {l.toolkitName}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full md:w-56">
              <label htmlFor="reuse-county-select" className="block text-xs font-medium text-[var(--ink)] mb-1">
                Adopting Kenyan County
              </label>
              <select
                id="reuse-county-select"
                value={adoptingCounty}
                onChange={(e) => setAdoptingCounty(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
              >
                {ALL_47_KENYA_COUNTIES.map((c) => (
                  <option key={c.code} value={c.county}>
                    {c.county} ({c.region})
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" variant="secondary" size="sm" data-testid="add-toolkit-reuse-btn">
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Record Cross-County Reuse</span>
            </Button>
          </form>
        </Surface>
      </section>

      {/* 3. Story + Data Impact Cards */}
      <section aria-labelledby="story-data-heading" className="space-y-4">
        <div className="pb-3 border-b border-[var(--border)]">
          <h2 id="story-data-heading" className="text-xl font-semibold text-[var(--ink)]">
            {language === 'sw'
              ? '3. Hadithi za Jamii + Takwimu Halisi'
              : '3. Story + Data Impact Cards'}
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            {language === 'sw'
              ? 'Kila namba imeunganishwa na sauti halisi ya mwananchi ili takwimu zisifute watu waliounda amani.'
              : 'Every quantitative indicator is paired with a verified community testimony so statistics never erase the Kenyan people behind the progress.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" data-testid="story-data-grid">
          {overview.stories.map((story) => (
            <Surface key={story.id} as="article" className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-[var(--border)]">
                  <div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {story.county} County · {story.region}
                    </div>
                    <h3 className="mt-0.5 text-base font-semibold text-[var(--ink)]">
                      {language === 'sw' ? story.storyTitleSw : story.storyTitle}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--accent)]">
                      {story.headlineMetricValue}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] whitespace-nowrap">
                      {story.headlineMetricLabel}
                    </div>
                  </div>
                </div>

                <blockquote className="text-sm text-[var(--ink)] leading-relaxed italic">
                  &ldquo;{story.communityVoiceQuote}&rdquo;
                </blockquote>
                <div className="text-xs font-medium text-[var(--accent)]">
                  — {story.speakerNameAndRole}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border)] space-y-1 text-xs text-[var(--ink-muted)]">
                <div>
                  <span className="font-medium text-[var(--ink)]">Impact Chain: </span>
                  {story.beforeToOutcomeChain}
                </div>
                <div className="font-mono text-[11px]">{story.verifiedSourceLabel}</div>
              </div>
            </Surface>
          ))}
        </div>
      </section>

      {/* 4. One-Click Impact Brief Generator */}
      <Surface className="p-5 sm:p-6 space-y-4" data-testid="impact-brief-generator">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-[var(--border)]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent)]">
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>4. One-Click Impact Brief Generator</span>
            </div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Toa Muhtasari wa Uwajibikaji kwa Jamii, Bunge la Kaunti au Washirika'
                : 'Export County or Coalition Accountability Briefs'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] max-w-2xl">
              Tailored for <span className="font-medium text-[var(--ink)]">{audience}</span> · Scope:{' '}
              <span className="font-medium text-[var(--ink)]">
                {overview.scopeCounty === 'all' ? 'All 47 Counties' : `${overview.scopeCounty} County`}
              </span>{' '}
              · {selectedProjectObj ? selectedProjectObj.title : 'All Coalition Projects'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              data-testid="toggle-brief-preview-btn"
              onClick={() => setShowBriefPreview((prev) => !prev)}
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showBriefPreview ? 'Hide Brief Preview' : 'Preview Accountability Brief'}</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleExportBriefPdf}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download PDF Brief</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportBriefCsv}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download CSV</span>
            </Button>
          </div>
        </div>

        {exportNotice && (
          <div
            role="status"
            data-testid="impact-export-notice"
            className="px-3.5 py-2.5 rounded-md bg-[var(--sage-soft)]/70 border border-[var(--accent)]/30 text-xs text-[var(--accent)] font-medium"
          >
            {exportNotice}
          </div>
        )}

        {showBriefPreview && (
          <div
            data-testid="impact-brief-preview"
            className="p-4 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <span className="font-semibold text-[var(--ink)]">
                PeaceNet Kenya Accountability Brief — {audience}
              </span>
              <span className="font-mono text-[var(--accent)]">
                Resilience Index {overview.summaryHeadline.nationalResilienceIndex}/100
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="font-semibold text-[var(--ink)] flex items-center gap-1.5 mb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                  Key Scorecard Highlights
                </div>
                <ul className="space-y-1 text-[var(--ink-muted)]">
                  {overview.scorecard.map((s) => (
                    <li key={s.id}>
                      {s.label}: <span className="font-mono text-[var(--ink)]">{formatNumber(s.value)} {s.unit}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-[var(--ink)] flex items-center gap-1.5 mb-1">
                  <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                  Sustainability & Local Ownership
                </div>
                <ul className="space-y-1 text-[var(--ink-muted)]">
                  {overview.sustainabilityLoops.slice(0, 3).map((l) => (
                    <li key={l.id}>
                      {l.county}: {l.localFundingSharePercent}% local ({l.postDonorMonthsActive} mo post-donor)
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-[var(--ink)] flex items-center gap-1.5 mb-1">
                  <Handshake className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                  Community Voice Evidence
                </div>
                <ul className="space-y-1 text-[var(--ink-muted)]">
                  {overview.stories.slice(0, 3).map((st) => (
                    <li key={st.id}>
                      {st.county} ({st.headlineMetricValue}): {st.storyTitle}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </Surface>

      {/* 12-Month Recharts Peace Metric Volatility & Side-by-Side Regional Comparison */}
      <div className="space-y-6" data-testid="volatility-and-comparison-section">
        <PeaceVolatilityChart
          reports={reports}
          events={events}
          selectedRegion={selectedRegion}
          selectedCounty={countyScope}
          language={language}
        />

        <RegionalComparisonPanel
          indicators={countyIndicators}
          language={language}
          defaultLeftRegion={selectedRegion !== 'all' ? selectedRegion : 'Rift Valley'}
          defaultRightRegion={selectedRegion === 'North Eastern' ? 'Coast' : 'North Eastern'}
        />
      </div>

      {/* Longitudinal County Sustainability Metrics Table (Existing Research Matrix) */}
      <SustainabilityMetricsPanel
        metrics={metrics}
        reports={reports}
        events={events}
        organizations={organizations}
        projects={projects}
        collisions={collisions}
        selectedRegion={selectedRegion}
        selectedCounty={countyScope}
        role={role}
        language={language}
        onNotify={onNotify}
        titleOverride={
          language === 'sw'
            ? '5. Jedwali la Viashiria vya Muda Mrefu vya Kaunti'
            : '5. Longitudinal County Sustainability Matrix'
        }
        descriptionOverride={
          language === 'sw'
            ? 'Linganisha msingi, hali ya sasa, na malengo ya kaunti kwa mshikamano, maji, maisha, na ushirikishwaji.'
            : 'Compare county baselines, current progress, and targets across social cohesion, climate & water, livelihoods, and inclusion.'
        }
      />
    </div>
  );
}
