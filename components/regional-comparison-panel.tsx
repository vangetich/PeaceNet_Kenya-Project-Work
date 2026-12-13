'use client';

import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Scale } from 'lucide-react';
import { compareRegionsSideBySide, KENYA_REGIONS } from '@/lib/kenya-regions';
import type { CountyPeaceIndicator, KenyaRegion, LanguageCode } from '@/lib/types';
import { Surface } from './ui/primitives';

export function RegionalComparisonPanel({
  indicators,
  language,
  defaultLeftRegion = 'Rift Valley',
  defaultRightRegion = 'North Eastern',
}: {
  indicators: CountyPeaceIndicator[];
  language: LanguageCode;
  defaultLeftRegion?: KenyaRegion;
  defaultRightRegion?: KenyaRegion;
}) {
  const [leftRegion, setLeftRegion] = useState<KenyaRegion>(defaultLeftRegion);
  const [rightRegion, setRightRegion] = useState<KenyaRegion>(defaultRightRegion);

  const comparison = useMemo(
    () => compareRegionsSideBySide(indicators, leftRegion, rightRegion),
    [indicators, leftRegion, rightRegion]
  );

  const handleSwap = () => {
    setLeftRegion(rightRegion);
    setRightRegion(leftRegion);
  };

  return (
    <Surface
      as="section"
      aria-labelledby="regional-comparison-heading"
      data-testid="regional-comparison-panel"
      className="p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
            <Scale className="w-4 h-4" aria-hidden="true" />
            <span>
              {language === 'sw'
                ? 'Ulinganisho wa Mikoa ya Sera'
                : 'Policy Researcher Regional Comparison Tool'}
            </span>
          </div>
          <h2 id="regional-comparison-heading" className="text-lg font-semibold text-[var(--ink)]">
            {language === 'sw'
              ? 'Linganisha Viashiria vya Amani Kati ya Mikoa Miwili ya Kenya'
              : 'Side-by-Side Kenyan Regional Peace Metric Differential'}
          </h2>
          <p className="text-xs text-[var(--ink-muted)] max-w-2xl">
            {language === 'sw'
              ? 'Chagua mikoa miwili kuchanganua tofauti za mshikamano, shinikizo la tahadhari, mikataba, na mtandao wa CSO.'
              : 'Compare any two Kenyan regions side-by-side to analyze cohesion differentials, alert pressure, verified accords, and CSO partner coverage.'}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2 shrink-0">
          <div>
            <label
              htmlFor="compare-region-left"
              className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1"
            >
              Region A
            </label>
            <select
              id="compare-region-left"
              data-testid="compare-region-left"
              value={leftRegion}
              onChange={(e) => setLeftRegion(e.target.value as KenyaRegion)}
              className="px-3 py-2 text-xs font-medium rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              {KENYA_REGIONS.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  [{reg.code}] {language === 'sw' ? reg.labelSw : reg.labelEn}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            aria-label="Swap compared regions"
            className="p-2 rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer transition-colors min-h-[34px]"
          >
            <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <div>
            <label
              htmlFor="compare-region-right"
              className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1"
            >
              Region B
            </label>
            <select
              id="compare-region-right"
              data-testid="compare-region-right"
              value={rightRegion}
              onChange={(e) => setRightRegion(e.target.value as KenyaRegion)}
              className="px-3 py-2 text-xs font-medium rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              {KENYA_REGIONS.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  [{reg.code}] {language === 'sw' ? reg.labelSw : reg.labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Insight Summary Banner */}
      <div className="p-3.5 rounded-md bg-[var(--sage-soft)]/60 border border-[var(--accent)]/25 text-xs text-[var(--ink)]">
        <span className="font-semibold text-[var(--accent)] mr-1.5">Policy Synthesis:</span>
        <span>{comparison.insightSummary}</span>
      </div>

      {/* Region A vs Region B Snapshot Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            slot: 'Region A',
            summary: comparison.leftSummary,
            topCounty: comparison.leftTopCounty,
          },
          {
            slot: 'Region B',
            summary: comparison.rightSummary,
            topCounty: comparison.rightTopCounty,
          },
        ].map((side) => (
          <div
            key={`${side.slot}-${side.summary.regionCode}`}
            className="p-4 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                  {side.slot} · {side.summary.regionCode}
                </span>
                <h3 className="text-base font-semibold text-[var(--ink)]">
                  {side.summary.regionLabel}
                </h3>
              </div>
              <span className="text-xl font-semibold font-mono tabular-nums text-[var(--accent)]">
                {side.summary.avgCohesionScore}/100
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs pt-1">
              <div className="p-2 rounded bg-[var(--surface)] border border-[var(--border)]">
                <div className="text-[10px] text-[var(--ink-muted)]">Counties</div>
                <div className="font-mono font-semibold text-[var(--ink)]">
                  {side.summary.countiesCount}
                </div>
              </div>
              <div className="p-2 rounded bg-[var(--surface)] border border-[var(--border)]">
                <div className="text-[10px] text-[var(--ink-muted)]">Alert Pressure</div>
                <div className="font-mono font-semibold text-[var(--ochre)]">
                  {side.summary.avgAlertPressure}%
                </div>
              </div>
              <div className="p-2 rounded bg-[var(--surface)] border border-[var(--border)]">
                <div className="text-[10px] text-[var(--ink-muted)]">CSO Hubs</div>
                <div className="font-mono font-semibold text-[var(--accent)]">
                  {side.summary.organizationsCount}
                </div>
              </div>
            </div>

            {side.topCounty && (
              <div className="text-[11px] text-[var(--ink-muted)] pt-1">
                Highest cohesion county:{' '}
                <span className="font-medium text-[var(--ink)]">
                  {side.topCounty.county} ({side.topCounty.cohesionScore}/100)
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 6-Metric Differential Comparison Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs" data-testid="regional-comparison-table">
          <thead>
            <tr className="border-b border-[var(--border)] text-[var(--ink-muted)]">
              <th className="py-2.5 pr-3 font-medium">Peace &amp; Resilience Indicator</th>
              <th className="py-2.5 px-3 text-right font-medium">
                {leftRegion} ({comparison.leftSummary.regionCode})
              </th>
              <th className="py-2.5 px-3 text-right font-medium">
                {rightRegion} ({comparison.rightSummary.regionCode})
              </th>
              <th className="py-2.5 pl-3 text-right font-medium">Differential (A − B)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {comparison.differentials.map((row) => {
              const positiveDiff = row.delta > 0;
              const isFavorable =
                row.delta === 0
                  ? null
                  : row.higherIsHealthier
                    ? positiveDiff
                    : !positiveDiff;
              const deltaText =
                row.delta === 0
                  ? '0'
                  : `${row.delta > 0 ? '+' : ''}${row.delta}${row.unit === '%' ? '%' : ''}`;

              return (
                <tr key={row.id} className="hover:bg-[var(--surface-muted)]/50">
                  <td className="py-2.5 pr-3 font-medium text-[var(--ink)]">{row.metricLabel}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--ink)]">
                    {row.leftValue} {row.unit}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--ink)]">
                    {row.rightValue} {row.unit}
                  </td>
                  <td
                    className={`py-2.5 pl-3 text-right font-mono tabular-nums font-semibold ${
                      isFavorable === null
                        ? 'text-[var(--ink-muted)]'
                        : isFavorable
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--ochre)]'
                    }`}
                  >
                    {deltaText}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Surface>
  );
}
