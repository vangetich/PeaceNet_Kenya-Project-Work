'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Table as TableIcon } from 'lucide-react';
import { KENYA_REGIONAL_COUNTIES, KENYA_REGIONS } from '@/lib/kenya-regions';
import { computeTwelveMonthVolatility } from '@/lib/peace-volatility';
import type { FieldReport, KenyaRegion, LanguageCode, PeaceMapEvent } from '@/lib/types';
import { Button, Surface } from './ui/primitives';

const subscribeClientOnly = () => () => {};

export function PeaceVolatilityChart({
  reports,
  events,
  selectedRegion,
  selectedCounty,
  language,
}: {
  reports: FieldReport[];
  events: PeaceMapEvent[];
  selectedRegion: KenyaRegion | 'all';
  selectedCounty: string;
  language: LanguageCode;
}) {
  const mounted = useSyncExternalStore(
    subscribeClientOnly,
    () => true,
    () => false
  );
  const [showAccessibleTable, setShowAccessibleTable] = useState(false);
  const [scopeRegion, setScopeRegion] = useState<KenyaRegion | 'all'>(selectedRegion);
  const [scopeCounty, setScopeCounty] = useState<string>(selectedCounty || 'all');

  const summary = useMemo(
    () =>
      computeTwelveMonthVolatility({
        reports,
        events,
        regionFilter: scopeRegion,
        countyFilter: scopeCounty,
      }),
    [events, reports, scopeCounty, scopeRegion]
  );

  return (
    <Surface
      as="section"
      aria-labelledby="peace-volatility-heading"
      data-testid="peace-volatility-chart"
      className="p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>
              {language === 'sw'
                ? 'Mwenendo wa Miezi 12 wa Ustahimilivu na Mabadiliko'
                : '12-Month Peace Metric Volatility Timeline'}
            </span>
          </div>
          <h2 id="peace-volatility-heading" className="text-lg font-semibold text-[var(--ink)]">
            {summary.scopeLabel} — Cohesion vs. Seasonal Early-Warning Volatility
          </h2>
          <p className="text-xs text-[var(--ink-muted)] max-w-2xl">
            Tracks monthly cohesion resilience (0–100) against dry-season grazing &amp; civic volatility pressure, anchored to live Field Reports and Verified Peace Accords.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Filter 12-month volatility chart by Kenyan region"
            value={scopeRegion}
            onChange={(e) => {
              setScopeRegion(e.target.value as KenyaRegion | 'all');
              setScopeCounty('all');
            }}
            className="px-2.5 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
          >
            <option value="all">All 8 Regions</option>
            {KENYA_REGIONS.map((reg) => (
              <option key={reg.id} value={reg.id}>
                [{reg.code}] {reg.labelEn}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter 12-month volatility chart by Kenyan county"
            value={scopeCounty}
            onChange={(e) => setScopeCounty(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
          >
            <option value="all">All Counties in Scope</option>
            {KENYA_REGIONAL_COUNTIES.filter(
              (c) => scopeRegion === 'all' || c.region === scopeRegion
            ).map((c) => (
              <option key={c.county} value={c.county}>
                {c.county}
              </option>
            ))}
          </select>

          <Button
            variant="secondary"
            size="sm"
            data-testid="volatility-table-toggle"
            onClick={() => setShowAccessibleTable((prev) => !prev)}
          >
            <TableIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showAccessibleTable ? 'Hide Data Table' : 'Accessible Data Table'}</span>
          </Button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
          <div className="text-[11px] text-[var(--ink-muted)]">Dec 2026 Cohesion</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-[var(--accent)] mt-0.5">
            {summary.latestCohesion}/100
          </div>
        </div>
        <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
          <div className="text-[11px] text-[var(--ink-muted)]">Current Volatility</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-[var(--ochre)] mt-0.5">
            {summary.latestVolatility}%
          </div>
        </div>
        <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
          <div className="text-[11px] text-[var(--ink-muted)]">12-Mo Cohesion Delta</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-[var(--accent)] mt-0.5">
            {summary.twelveMonthDeltaCohesion >= 0 ? '+' : ''}
            {summary.twelveMonthDeltaCohesion} pts
          </div>
        </div>
        <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
          <div className="text-[11px] text-[var(--ink-muted)]">Peak Volatility Month</div>
          <div className="text-sm sm:text-base font-semibold font-mono tabular-nums text-[var(--ink)] mt-1">
            {summary.peakVolatilityMonth}
          </div>
        </div>
      </div>

      {/* Recharts Interactive Composed Chart */}
      <div
        className="w-full h-[300px] min-w-0 rounded-md bg-[var(--canvas)] border border-[var(--border)] p-3"
        role="img"
        aria-label={`12-month peace cohesion and volatility chart for ${summary.scopeLabel}`}
      >
        {mounted ? (
          <ResponsiveContainer width="100%" height={276} minWidth={240}>
            <ComposedChart data={summary.points} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                dataKey="monthLabel"
                tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
                stroke="var(--border)"
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
                stroke="var(--border)"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  borderRadius: '6px',
                  fontSize: '12px',
                  color: 'var(--ink)',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="cohesionIndex"
                name="Cohesion Score (/100)"
                stroke="#2D5A3F"
                fill="#2D5A3F"
                fillOpacity={0.14}
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="volatilityIndex"
                name="Volatility Index (%)"
                stroke="#B85D3B"
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="resolvedDeescalations"
                name="Resolved De-escalations"
                stroke="#3C6270"
                strokeWidth={2}
                strokeDasharray="4 3"
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-[var(--ink-muted)]">
            Loading 12-month volatility timeline…
          </div>
        )}
      </div>

      {/* Screen-Reader & Keyboard Accessible Data Table */}
      {showAccessibleTable && (
        <div className="overflow-x-auto" data-testid="volatility-accessible-table">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--ink-muted)]">
                <th className="py-2 pr-3 font-medium">Month</th>
                <th className="py-2 px-3 text-right font-medium">Cohesion (/100)</th>
                <th className="py-2 px-3 text-right font-medium">Volatility (%)</th>
                <th className="py-2 px-3 text-right font-medium">Early Warnings</th>
                <th className="py-2 px-3 text-right font-medium">De-escalations</th>
                <th className="py-2 pl-3 text-right font-medium">Dialogue Sessions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] font-mono tabular-nums">
              {summary.points.map((pt) => (
                <tr key={pt.monthKey}>
                  <td className="py-2 pr-3 font-sans font-medium text-[var(--ink)]">
                    {pt.monthLabel}
                  </td>
                  <td className="py-2 px-3 text-right text-[var(--accent)] font-semibold">
                    {pt.cohesionIndex}
                  </td>
                  <td className="py-2 px-3 text-right text-[var(--ochre)] font-semibold">
                    {pt.volatilityIndex}%
                  </td>
                  <td className="py-2 px-3 text-right text-[var(--ink)]">{pt.earlyWarnings}</td>
                  <td className="py-2 px-3 text-right text-[var(--ink)]">
                    {pt.resolvedDeescalations}
                  </td>
                  <td className="py-2 pl-3 text-right text-[var(--ink)]">{pt.dialogueSessions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Surface>
  );
}
