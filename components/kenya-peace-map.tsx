'use client';

import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Search, X } from 'lucide-react';
import {
  computeCountyIndicators,
  computeRegionalSummary,
  filterCountyIndicators,
  KENYA_REGIONS,
} from '@/lib/kenya-regions';
import {
  buildPeaceSummaryCsv,
  buildPeaceSummaryFilename,
  buildPeaceSummaryPdfBytes,
  triggerBrowserDownload,
} from '@/lib/report-export';
import { formatNumber } from '@/lib/utils';
import type {
  CoalitionProject,
  CollisionLink,
  CountyStatusTier,
  FieldReport,
  KenyaRegion,
  LanguageCode,
  MapIndicatorLayer,
  Organization,
  PeaceMapEvent,
  SustainabilityMetric,
} from '@/lib/types';
import { RegionalComparisonPanel } from './regional-comparison-panel';

// Project Kenya lat/lng bounds (-4.8 to 4.9 lat, 33.9 to 41.9 lng) onto SVG viewBox 0..420 x 0..460
function projectKenya(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - 33.6) / (42.1 - 33.6)) * 360 + 30;
  const y = ((5.0 - lat) / (5.0 - -4.9)) * 400 + 30;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

// Clean stylized national silhouette of Kenya matching the projected coordinate space
const KENYA_OUTLINE_PATH =
  'M 86 58 L 138 36 L 204 72 L 288 86 L 352 96 L 378 134 L 354 188 L 352 282 L 368 332 L 326 382 L 282 428 L 230 398 L 178 362 L 108 320 L 62 272 L 54 222 L 74 176 L 68 118 Z';

const TIER_STYLES: Record<
  CountyStatusTier,
  { fill: string; labelEn: string; labelSw: string; badgeClass: string }
> = {
  early_warning: {
    fill: 'var(--ochre)',
    labelEn: 'Early Warning',
    labelSw: 'Tahadhari ya Mapema',
    badgeClass: 'bg-[var(--ochre-soft)] text-[var(--ochre)] border-[var(--ochre)]/30',
  },
  peace_accord: {
    fill: 'var(--accent)',
    labelEn: 'Verified Accord',
    labelSw: 'Mkataba wa Amani',
    badgeClass: 'bg-[var(--sage-soft)] text-[var(--accent)] border-[var(--accent)]/30',
  },
  active_dialogue: {
    fill: 'var(--slate-accent)',
    labelEn: 'Active Dialogue',
    labelSw: 'Mazungumzo Hai',
    badgeClass: 'bg-[var(--surface-muted)] text-[var(--slate-accent)] border-[var(--border)]',
  },
  stable_watch: {
    fill: '#6A8374',
    labelEn: 'Stable Watch',
    labelSw: 'Uangalizi Tulivu',
    badgeClass: 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]',
  },
};

const INDICATOR_LAYERS: Array<{ id: MapIndicatorLayer; labelEn: string; labelSw: string }> = [
  { id: 'all', labelEn: 'All Indicators', labelSw: 'Viashiria Vyote' },
  { id: 'early_warning', labelEn: 'Early Warnings', labelSw: 'Tahadhari' },
  { id: 'peace_accord', labelEn: 'Peace Accords', labelSw: 'Mikataba' },
  { id: 'dialogue_active', labelEn: 'Active Dialogues', labelSw: 'Mazungumzo' },
  { id: 'coalition_hubs', labelEn: 'CSO & Coalition Hubs', labelSw: 'Vituo vya CSO' },
];

export function KenyaPeaceMap({
  reports,
  events,
  organizations,
  projects,
  collisions,
  metrics = [],
  language,
  selectedRegion,
  onSelectRegion,
  selectedCounty,
  onSelectCounty,
  onNotify,
  compact = false,
}: {
  reports: FieldReport[];
  events: PeaceMapEvent[];
  organizations: Organization[];
  projects: CoalitionProject[];
  collisions: CollisionLink[];
  metrics?: SustainabilityMetric[];
  language: LanguageCode;
  selectedRegion: KenyaRegion | 'all';
  onSelectRegion: (region: KenyaRegion | 'all') => void;
  selectedCounty: string;
  onSelectCounty: (county: string) => void;
  onNotify?: (message: string) => void;
  compact?: boolean;
}) {
  const [hoveredCounty, setHoveredCounty] = useState<string | null>(null);
  const [hoveredArcId, setHoveredArcId] = useState<string | null>(null);
  const [activeLayer, setActiveLayer] = useState<MapIndicatorLayer>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showOpsArcs, setShowOpsArcs] = useState(true);

  const allIndicators = useMemo(
    () => computeCountyIndicators(reports, events, organizations, projects, collisions),
    [collisions, events, organizations, projects, reports]
  );

  const filteredIndicators = useMemo(
    () => filterCountyIndicators(allIndicators, selectedRegion, activeLayer, searchQuery),
    [activeLayer, allIndicators, searchQuery, selectedRegion]
  );

  const regionalSummary = useMemo(
    () => computeRegionalSummary(allIndicators, selectedRegion),
    [allIndicators, selectedRegion]
  );

  const activeCounty = useMemo(() => {
    if (hoveredCounty) return hoveredCounty;
    if (selectedCounty !== 'all') return selectedCounty;
    if (filteredIndicators.length > 0) {
      const priorityMatch = filteredIndicators.find((c) => c.statusTier === 'early_warning');
      return priorityMatch?.county ?? filteredIndicators[0].county;
    }
    return 'Baringo';
  }, [filteredIndicators, hoveredCounty, selectedCounty]);

  const activeIndicator = useMemo(
    () => allIndicators.find((c) => c.county === activeCounty) ?? allIndicators[0],
    [activeCounty, allIndicators]
  );

  const countyReports = useMemo(
    () => reports.filter((r) => r.county === activeCounty),
    [activeCounty, reports]
  );

  const countyEvents = useMemo(
    () => events.filter((e) => e.county === activeCounty),
    [activeCounty, events]
  );

  const countyOrgs = useMemo(
    () => organizations.filter((o) => o.county === activeCounty),
    [activeCounty, organizations]
  );

  const countyProjects = useMemo(
    () => projects.filter((p) => p.county === activeCounty),
    [activeCounty, projects]
  );

  const opsArcs = useMemo(() => {
    if (!showOpsArcs) return [];
    const allowedCounties = new Set(filteredIndicators.map((c) => c.county));
    return collisions
      .filter((link) => selectedRegion === 'all' || allowedCounties.has(link.county))
      .slice(0, 8)
      .map((link, idx) => {
        const countyCenter = allIndicators.find((c) => c.county === link.county);
        if (!countyCenter) return null;
        const from = projectKenya(countyCenter.lat, countyCenter.lng);

        let targetLat: number | null = null;
        let targetLng: number | null = null;
        let orgName = link.emergentTitle;

        if (link.targetType === 'organization') {
          const targetOrg = organizations.find((o) => o.id === link.targetId);
          if (targetOrg) {
            targetLat = targetOrg.lat;
            targetLng = targetOrg.lng;
            orgName = targetOrg.name;
          }
        } else if (link.targetType === 'coalition_project') {
          const targetProj = projects.find((p) => p.id === link.targetId);
          if (targetProj) {
            const leadOrg = organizations.find((o) => o.id === targetProj.leadOrgId);
            const projCounty = allIndicators.find((c) => c.county === targetProj.county);
            targetLat = leadOrg?.lat ?? projCounty?.lat ?? null;
            targetLng = leadOrg?.lng ?? projCounty?.lng ?? null;
            orgName = leadOrg?.name ?? targetProj.title;
          }
        }

        if (targetLat === null || targetLng === null) {
          const fallbackOrg =
            organizations.find((o) => o.county === link.county) ??
            organizations.find((o) => o.region === countyCenter.region);
          if (!fallbackOrg) return null;
          targetLat = fallbackOrg.lat;
          targetLng = fallbackOrg.lng;
          orgName = fallbackOrg.name;
        }

        const to = projectKenya(targetLat, targetLng);
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dist = Math.hypot(dx, dy);
        // Compute gentle quadratic Bezier control point so even close CSO links arc visibly
        const arcLift = Math.max(24, Math.min(58, dist * 0.36 + 20));
        const sign = idx % 2 === 0 ? -1 : 1;
        const mx = (from.x + to.x) / 2;
        const my = (from.y + to.y) / 2;
        const nx = dist > 1 ? (-dy / dist) * arcLift * sign : arcLift * sign;
        const ny = dist > 1 ? (dx / dist) * arcLift * sign : -arcLift;
        const cx = Math.round((mx + nx) * 10) / 10;
        const cy = Math.round((my + ny) * 10) / 10;
        const d = `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
        return {
          id: link.id,
          from,
          to,
          d,
          county: link.county,
          orgName,
          title: link.emergentTitle,
          synergyScore: link.synergyScore,
        };
      })
      .filter(Boolean) as Array<{
      id: string;
      from: { x: number; y: number };
      to: { x: number; y: number };
      d: string;
      county: string;
      orgName: string;
      title: string;
      synergyScore: number;
    }>;
  }, [allIndicators, collisions, filteredIndicators, organizations, projects, selectedRegion, showOpsArcs]);

  const hoveredArc = useMemo(
    () => opsArcs.find((a) => a.id === hoveredArcId) ?? opsArcs[0] ?? null,
    [hoveredArcId, opsArcs]
  );

  const handleRegionClick = (region: KenyaRegion | 'all') => {
    onSelectRegion(region);
    if (region !== 'all') {
      const firstInRegion = allIndicators.find((c) => c.region === region);
      if (firstInRegion) {
        onSelectCounty(firstInRegion.county);
      }
    } else {
      onSelectCounty('all');
    }
  };

  const handleExportSummaryCsv = () => {
    const csv = buildPeaceSummaryCsv({
      region: selectedRegion,
      selectedCounty,
      indicatorLayer: activeLayer,
      indicators: filteredIndicators,
      metrics,
      reports,
      searchQuery,
    });
    const filename = buildPeaceSummaryFilename(selectedRegion, selectedCounty, 'csv');
    triggerBrowserDownload(csv, filename, 'text/csv;charset=utf-8');
    onNotify?.(
      language === 'sw'
        ? `Ripoti ya CSV (${filename}) imepakuliwa kwa kaunti ${filteredIndicators.length} na foleni ya ripoti.`
        : `Exported formatted CSV summary (${filename}) covering ${filteredIndicators.length} filtered counties, peace metrics, and incident queues.`
    );
  };

  const handleExportSummaryPdf = () => {
    const pdfBytes = buildPeaceSummaryPdfBytes({
      region: selectedRegion,
      selectedCounty,
      indicatorLayer: activeLayer,
      indicators: filteredIndicators,
      metrics,
      reports,
      searchQuery,
    });
    const filename = buildPeaceSummaryFilename(selectedRegion, selectedCounty, 'pdf');
    triggerBrowserDownload(pdfBytes, filename, 'application/pdf');
    onNotify?.(
      language === 'sw'
        ? `Ripoti ya PDF (${filename}) imepakuliwa kwa kaunti ${filteredIndicators.length}.`
        : `Exported formatted PDF summary report (${filename}) covering ${filteredIndicators.length} filtered counties and peace metrics.`
    );
  };

  const heatmapList = compact ? filteredIndicators.slice(0, 8) : filteredIndicators;

  return (
    <section aria-label={language === 'sw' ? 'Ramani ya Kaunti za Kenya' : 'Kenya County Conflict & Peace Heatmaps'} className="space-y-5">
      {/* Regional Filter & Real-Time Indicator Controls */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-[var(--border)]">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Ramani ya Mizozo, Amani na Joto la Kaunti — Kenya'
                : 'Kenya County Conflict & Peace Heatmap Observatory'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {language === 'sw'
                ? 'Chuja kwa mikoa 8 ya Kenya na viashiria vya moja kwa moja kuchunguza mshikamano wa kaunti'
                : 'Filter across all 8 Kenyan regions and real-time peacebuilding layers to inspect county cohesion and early warnings'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-[var(--ink-muted)]">
            <span className="font-mono tabular-nums text-[var(--ink)] font-medium">
              {regionalSummary.regionLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[var(--accent)] font-semibold">
              {regionalSummary.avgCohesionScore}/100 {language === 'sw' ? 'mshikamano' : 'cohesion'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {regionalSummary.openSignalsCount} {language === 'sw' ? 'ishara' : 'open signals'}
            </span>
            <div className="flex items-center gap-1.5 ml-0 sm:ml-2">
              <button
                type="button"
                data-testid="export-heatmap-csv-btn"
                onClick={handleExportSummaryCsv}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>{language === 'sw' ? 'Hamisha CSV' : 'Export CSV'}</span>
              </button>
              <button
                type="button"
                data-testid="export-heatmap-pdf-btn"
                onClick={handleExportSummaryPdf}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:opacity-95 font-medium cursor-pointer transition-opacity whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{language === 'sw' ? 'Ripoti PDF' : 'Export PDF'}</span>
                <Download className="w-3 h-3 opacity-80" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick-Search Bar (County Name, County Code 001-047, or Region Code RV/NE/CST...) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-lg">
            <Search
              className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="map-county-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={
                language === 'sw'
                  ? 'Tafuta kaunti kwa jina au msimbo wa mkoa'
                  : 'Quick-search counties by name, county code, or region code'
              }
              placeholder={
                language === 'sw'
                  ? 'Tafuta kaunti, #001–047, au mkoa (RV, NE)...'
                  : 'Search county, #001–047, or region (RV, NE, CST)...'
              }
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear county quick search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <div
            data-testid="map-search-count"
            className="text-xs font-mono text-[var(--ink-muted)] shrink-0"
          >
            Showing {filteredIndicators.length} of {allIndicators.length} mapped counties
          </div>
        </div>

        {/* 8-Region Filter Bar */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--ink-muted)]">
            {language === 'sw' ? 'Chuja kwa Mkoa (Mikoa 8 ya Kenya)' : 'Filter by Kenyan Region (8 Regions)'}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by Kenyan region">
            <button
              type="button"
              onClick={() => handleRegionClick('all')}
              aria-pressed={selectedRegion === 'all'}
              className={`px-3 py-1.5 text-xs rounded-md cursor-pointer transition-colors border ${
                selectedRegion === 'all'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-medium'
                  : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              {language === 'sw' ? 'Mikoa Yote 8' : 'All 8 Regions'} ({allIndicators.length})
            </button>
            {KENYA_REGIONS.map((reg) => {
              const regCount = allIndicators.filter((c) => c.region === reg.id).length;
              const isSelected = selectedRegion === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => handleRegionClick(reg.id)}
                  aria-pressed={isSelected}
                  className={`px-3 py-1.5 text-xs rounded-md cursor-pointer transition-colors border ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-medium'
                      : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  <span className="font-mono opacity-75 mr-1">{reg.code}</span>
                  {language === 'sw' ? reg.labelSw : reg.labelEn} ({regCount})
                </button>
              );
            })}
          </div>
        </div>

        {/* Indicator Layer & Operations Arcs Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by real-time indicator layer">
            {INDICATOR_LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => setActiveLayer(layer.id)}
                aria-pressed={activeLayer === layer.id}
                className={`px-2.5 py-1.5 text-xs rounded cursor-pointer transition-colors ${
                  activeLayer === layer.id
                    ? 'bg-[var(--ink)] text-[var(--surface)] font-medium'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {language === 'sw' ? layer.labelSw : layer.labelEn}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-pressed={showOpsArcs}
            onClick={() => setShowOpsArcs(!showOpsArcs)}
            className="text-xs font-medium text-[var(--accent)] hover:underline underline-offset-2 cursor-pointer"
          >
            {showOpsArcs
              ? language === 'sw'
                ? 'Ficha Mistari ya Operesheni za Amani'
                : 'Hide Peace Service Operations Arcs'
              : language === 'sw'
                ? 'Onyesha Mistari ya Operesheni za Amani'
                : 'Show Peace Service Operations Arcs'}
          </button>
        </div>
      </div>

      {/* Main Map + County Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: SVG National Map + County Heatmap Matrix */}
        <div className="lg:col-span-7 bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
            <div>
              <h3 className="text-base font-semibold text-[var(--ink)]">
                {language === 'sw'
                  ? 'Ramani ya Njia za Amani na Tahadhari'
                  : 'National Peace Corridors & County Nodes'}
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                {filteredIndicators.length}{' '}
                {language === 'sw' ? 'kaunti zinaonyeshwa' : 'counties matching current region & indicator layer'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--ochre)]" aria-hidden="true" />
                {language === 'sw' ? 'Tahadhari' : 'Early Warning'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                {language === 'sw' ? 'Mkataba' : 'Verified Accord'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--slate-accent)]" aria-hidden="true" />
                {language === 'sw' ? 'Mazungumzo' : 'Active Dialogue'}
              </span>
            </div>
          </div>

          <div className="relative flex items-center justify-center bg-[var(--canvas)] rounded-md border border-[var(--border)] p-3">
            <svg
              viewBox="0 0 420 460"
              className="w-full max-w-[400px] h-auto"
              role="img"
              aria-label={
                language === 'sw'
                  ? 'Ramani ya kaunti za Kenya zinazoonyesha mikataba ya amani, mazungumzo na tahadhari za mapema'
                  : 'Interactive map of Kenyan counties plotting real-time peace accords, dialogues, and early warnings'
              }
            >
              {/* Equator Reference */}
              <line
                x1="24"
                y1={projectKenya(0, 36).y}
                x2="396"
                y2={projectKenya(0, 36).y}
                stroke="var(--border)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x="348"
                y={projectKenya(0, 36).y - 6}
                fontSize="9"
                fill="var(--ink-muted)"
                fontFamily="var(--font-mono)"
              >
                0° Equator
              </text>

              {/* National Outline */}
              <path
                d={KENYA_OUTLINE_PATH}
                fill="var(--surface)"
                stroke="var(--accent)"
                strokeWidth="1.5"
                strokeOpacity="0.55"
              />

              {/* 1+1=3 Collision Visualization Arcs (Animated Curved Connectors) */}
              <g data-testid="collision-visualization-arcs">
                {opsArcs.map((arc, idx) => {
                  const isActiveArc = hoveredArc?.id === arc.id || activeCounty === arc.county;
                  return (
                    <g
                      key={arc.id}
                      onMouseEnter={() => setHoveredArcId(arc.id)}
                      onMouseLeave={() => setHoveredArcId(null)}
                      className="cursor-pointer"
                    >
                      {/* Soft ambient path */}
                      <path
                        d={arc.d}
                        fill="none"
                        stroke="var(--ochre)"
                        strokeWidth={isActiveArc ? '4' : '2.5'}
                        strokeOpacity={isActiveArc ? '0.24' : '0.12'}
                        strokeLinecap="round"
                      />
                      {/* Animated directional collision dash stream */}
                      <path
                        d={arc.d}
                        fill="none"
                        stroke={isActiveArc ? 'var(--ochre)' : 'var(--accent)'}
                        strokeWidth={isActiveArc ? '2.2' : '1.6'}
                        strokeLinecap="round"
                        className="collision-arc-flow"
                        style={{ animationDelay: `${idx * -0.35}s` }}
                      />
                      {/* Traveling collision pulse orb along the curved path */}
                      <circle r={isActiveArc ? '3.4' : '2.6'} fill="var(--ochre)" opacity="0.9">
                        <animateMotion
                          dur={`${2.6 + (idx % 3) * 0.4}s`}
                          repeatCount="indefinite"
                          path={arc.d}
                        />
                      </circle>
                      {/* Target CSO taskforce anchor pulse ring */}
                      <circle
                        cx={arc.to.x}
                        cy={arc.to.y}
                        r="8"
                        fill="none"
                        stroke="var(--ochre)"
                        strokeWidth="1.2"
                        className="collision-node-ring"
                      />
                    </g>
                  );
                })}
              </g>

              {/* County Nodes */}
              {filteredIndicators.map((ind) => {
                const pos = projectKenya(ind.lat, ind.lng);
                const tier = TIER_STYLES[ind.statusTier];
                const isSelected = activeCounty === ind.county;

                return (
                  <g key={ind.county}>
                    {isSelected && (
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={13}
                        fill="none"
                        stroke={tier.fill}
                        strokeWidth="1.75"
                        strokeOpacity="0.65"
                      />
                    )}
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isSelected ? 7.5 : ind.statusTier === 'early_warning' ? 6.5 : 5.2}
                      fill={tier.fill}
                      stroke="var(--surface)"
                      strokeWidth="2"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredCounty(ind.county)}
                      onMouseLeave={() => setHoveredCounty(null)}
                      onClick={() => onSelectCounty(ind.county)}
                    />
                    <text
                      x={pos.x > 335 ? pos.x - 8 : pos.x + 8}
                      y={pos.y + 3}
                      textAnchor={pos.x > 335 ? 'end' : 'start'}
                      fontSize={isSelected ? '10.5' : '9'}
                      fontWeight={isSelected ? '600' : '500'}
                      fill="var(--ink)"
                      className="cursor-pointer select-none"
                      onClick={() => onSelectCounty(ind.county)}
                    >
                      {ind.county}
                    </text>
                  </g>
                );
              })}
            </svg>

            {showOpsArcs && hoveredArc && (
              <div
                data-testid="collision-arc-caption"
                className="absolute bottom-3 left-3 right-3 px-3 py-1.5 rounded bg-[var(--surface)]/95 border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                <span className="font-medium text-[var(--ink)] truncate">
                  1+1=3 Link: {hoveredArc.county} Signal → {hoveredArc.orgName}
                </span>
                <span className="font-mono text-[var(--ochre)] shrink-0">
                  Synergy {hoveredArc.synergyScore}/100
                </span>
              </div>
            )}
          </div>

          {/* County Cohesion Heatmap Matrix */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ink)]">
                {language === 'sw' ? 'Jedwali la Joto la Mshikamano wa Kaunti' : 'County Cohesion Heatmap Grid'}
              </span>
              {selectedCounty !== 'all' && (
                <button
                  type="button"
                  onClick={() => onSelectCounty('all')}
                  className="text-[var(--accent)] hover:underline cursor-pointer font-medium"
                >
                  {language === 'sw' ? 'Onyesha Kaunti Zote' : 'Reset County Filter'}
                </button>
              )}
            </div>

            {heatmapList.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] py-3">
                {language === 'sw'
                  ? 'Hakuna kaunti zinazolingana na kichujio cha sasa.'
                  : 'No counties match the selected region and indicator layer. Choose "All Indicators" to view all counties in this region.'}
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {heatmapList.map((ind) => {
                  const tier = TIER_STYLES[ind.statusTier];
                  const isSelected = activeCounty === ind.county;
                  return (
                    <button
                      key={ind.county}
                      type="button"
                      onClick={() => onSelectCounty(ind.county)}
                      aria-pressed={isSelected}
                      className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--sage-soft)]/70'
                          : 'border-[var(--border)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[var(--ink)] truncate">
                          {ind.county}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--accent)]">
                          {ind.cohesionScore}
                        </span>
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] truncate mt-0.5 font-mono">
                        {ind.countyCode ? `#${ind.countyCode} · ` : ''}
                        {ind.regionCode ? `${ind.regionCode} · ` : ''}
                        {ind.region}
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${ind.cohesionScore}%`,
                            backgroundColor: tier.fill,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected County Deep-Dive Inspector */}
        <div className="lg:col-span-5 bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--border)]">
              <div>
                <h3 className="text-lg font-semibold text-[var(--ink)]">{activeCounty} County</h3>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {activeIndicator.region} Region · {activeIndicator.subCounties.slice(0, 3).join(', ')}
                </p>
              </div>
              <span
                className={`px-2 py-1 text-[11px] font-medium rounded border shrink-0 ${
                  TIER_STYLES[activeIndicator.statusTier].badgeClass
                }`}
              >
                {language === 'sw'
                  ? TIER_STYLES[activeIndicator.statusTier].labelSw
                  : TIER_STYLES[activeIndicator.statusTier].labelEn}
              </span>
            </div>

            {/* Real-Time County Telemetry Gauges */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
                <div className="text-[11px] text-[var(--ink-muted)]">
                  {language === 'sw' ? 'Alama ya Mshikamano' : 'Cohesion Score'}
                </div>
                <div className="text-xl font-semibold font-mono tabular-nums text-[var(--accent)] mt-0.5">
                  {activeIndicator.cohesionScore}/100
                </div>
              </div>
              <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
                <div className="text-[11px] text-[var(--ink-muted)]">
                  {language === 'sw' ? 'Shinikizo la Tahadhari' : 'Alert Pressure'}
                </div>
                <div className="text-xl font-semibold font-mono tabular-nums text-[var(--ochre)] mt-0.5">
                  {activeIndicator.alertPressure}%
                </div>
              </div>
            </div>

            {/* Live Field Signals in County */}
            <div>
              <h4 className="text-xs font-semibold text-[var(--ink-muted)] mb-2">
                {language === 'sw' ? 'Ripoti za Nyanjani za Kaunti' : 'County Field Signals'} ({countyReports.length})
              </h4>
              {countyReports.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">
                  {language === 'sw'
                    ? 'Hakuna ripoti mpya zilizo wazi kwa sasa katika kaunti hii.'
                    : 'No open early-warning signals in this county right now.'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {countyReports.slice(0, 2).map((rep) => (
                    <li key={rep.id} className="text-xs p-2.5 rounded bg-[var(--canvas)] border border-[var(--border)]">
                      <div className="font-medium text-[var(--ink)]">{rep.title}</div>
                      <div className="text-[var(--ink-muted)] mt-0.5">
                        {rep.subCounty} · {rep.priority} · {rep.status.replace('_', ' ')}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Peace Events */}
            <div className="pt-2 border-t border-[var(--border)]">
              <h4 className="text-xs font-semibold text-[var(--ink-muted)] mb-2">
                {language === 'sw' ? 'Mikataba na Mazungumzo Hai' : 'Verified Accords & Dialogues'} ({countyEvents.length})
              </h4>
              {countyEvents.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">
                  {language === 'sw'
                    ? 'Mtandao wa PeaceNet unaendelea na uangalizi tulivu.'
                    : 'Local PeaceNet monitors remain on steady community watch.'}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {countyEvents.map((ev) => (
                    <li key={ev.id} className="py-2 first:pt-0">
                      <p className="text-sm font-medium text-[var(--ink)]">{ev.title}</p>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                        {ev.eventType.replace('_', ' ')} · {formatNumber(ev.participantsCount)}{' '}
                        {language === 'sw' ? 'washiriki' : 'participants'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Local CSO Partners & Coalition Projects */}
            <div className="pt-2 border-t border-[var(--border)]">
              <h4 className="text-xs font-semibold text-[var(--ink-muted)] mb-2">
                {language === 'sw' ? 'Washirika na Miradi ya Muungano' : 'Verified CSOs & Coalition Projects'}
              </h4>
              {countyOrgs.length === 0 && countyProjects.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">
                  {language === 'sw'
                    ? 'Inahudumiwa na vituo jirani vya kikanda vya PeaceNet.'
                    : 'Supported by neighboring regional PeaceNet coalition hubs.'}
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {countyOrgs.map((org) => (
                    <li key={org.id} className="text-[var(--ink)]">
                      <span className="font-medium">{org.name}</span>{' '}
                      <span className="text-[var(--ink-muted)]">
                        ({formatNumber(org.memberCount)} {language === 'sw' ? 'wanachama' : 'members'})
                      </span>
                    </li>
                  ))}
                  {countyProjects.map((proj) => (
                    <li key={proj.id} className="text-[var(--accent)] font-medium">
                      {proj.title} ({proj.status})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border)] text-xs text-[var(--ink-muted)] flex items-center justify-between gap-2">
            <span>
              {language === 'sw'
                ? 'Operesheni za Huduma za Amani hupima umbali kwa kilomita'
                : 'Peace Service Operations ranks nearby partners by Haversine km'}
            </span>
            <span className="font-mono tabular-nums text-[var(--accent)] shrink-0">8 Regions · 47 Counties Ready</span>
          </div>
        </div>
      </div>

      {/* Side-by-Side Regional Policy Comparison Tool in full Observatory View */}
      {!compact && (
        <RegionalComparisonPanel
          indicators={allIndicators}
          language={language}
          defaultLeftRegion={selectedRegion !== 'all' ? selectedRegion : 'Rift Valley'}
          defaultRightRegion={selectedRegion === 'North Eastern' ? 'Coast' : 'North Eastern'}
        />
      )}
    </section>
  );
}
