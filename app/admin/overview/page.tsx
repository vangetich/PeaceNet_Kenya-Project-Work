'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Database,
  FileSearch,
  RefreshCw,
  Server,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import { fetchAdminOverview, type AdminOverviewResponse } from '@/lib/admin-api';
import { useAdminSession } from '@/components/admin/admin-shell';
import { Button, MetricCell, SectionHeader, Surface } from '@/components/ui/primitives';

function formatUptime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m ${seconds % 60}s`;
}

export default function AdminSystemOverviewPage() {
  const { hasScope, notify } = useAdminSession();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(
    async (showToast = false) => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchAdminOverview();
        setOverview(data);
        if (showToast) notify('Refreshed live backend telemetry from MongoDB Atlas.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load backend overview.');
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  return (
    <div className="space-y-8">
      <SectionHeader
        title="System Overview & Runtime Telemetry"
        description="Live MongoDB Atlas health, Node.js 26 runtime status, collection metrics, and role distribution across PeaceNet Kenya."
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadOverview(true)}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Telemetry</span>
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/40 text-sm text-[var(--ochre)]"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCell
          label="MongoDB Atlas Database"
          value={overview?.database.connected ? 'Connected' : loading ? 'Checking…' : 'Degraded'}
          subtext={
            overview?.database.dbName
              ? `DB: ${overview.database.dbName} · readyState ${overview.database.readyState}`
              : 'Live Mongoose connection pool'
          }
          emphasis={overview?.database.connected ? 'forest' : 'ochre'}
        />
        <MetricCell
          label="Backend Node.js Runtime"
          value={overview?.runtime.nodeVersion || '—'}
          subtext={
            overview
              ? `Env: ${overview.runtime.environment} · Uptime ${formatUptime(overview.runtime.uptimeSeconds)}`
              : 'Express + Socket.io API'
          }
          emphasis="default"
        />
        <MetricCell
          label="Registered Accounts"
          value={overview?.counts.users ?? '—'}
          subtext={
            overview
              ? `${overview.roleBreakdown.admin} Secretariat Admins · ${
                  overview.counts.users - overview.roleBreakdown.admin
                } other roles`
              : 'Role-isolated JWT users'
          }
          emphasis="forest"
        />
        <MetricCell
          label="Immutable Audit Entries"
          value={overview?.counts.auditLogs ?? '—'}
          subtext={
            overview
              ? `${overview.counts.reports} field signals · ${overview.counts.nerveAlerts} nerve alerts`
              : 'Append-only safeguarding trail'
          }
          emphasis="default"
        />
      </div>

      {overview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Surface className="lg:col-span-7 p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
              <Database className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[var(--ink)]">
                Live MongoDB Collections Summary
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: 'Field Signals', value: overview.counts.reports },
                { label: 'Nerve Alerts', value: overview.counts.nerveAlerts },
                {
                  label: 'Partner Orgs',
                  value: `${overview.counts.verifiedOrganizations}/${overview.counts.organizations} verified`,
                },
                { label: 'Coalition Projects', value: overview.counts.projects },
                { label: 'Inclusive Forums', value: overview.counts.forums },
                { label: 'Collab Tasks', value: overview.counts.tasks },
                { label: 'Peace Links', value: overview.counts.collisions },
                { label: 'SMS Dispatches', value: overview.counts.smsDispatches },
                { label: 'Audit Records', value: overview.counts.auditLogs },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-1"
                >
                  <div className="text-[11px] text-[var(--ink-muted)]">{stat.label}</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-[var(--ink)]">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </Surface>

          <Surface className="lg:col-span-5 p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
              <Server className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[var(--ink)]">
                Accounts by Role Category
              </h2>
            </div>
            <div className="space-y-2.5">
              {(
                [
                  { key: 'admin', label: 'Secretariat Administrators', tier: 'Full' },
                  { key: 'policy_researcher', label: 'Policy & Audit Analysts', tier: 'Limited' },
                  { key: 'cso_partner', label: 'Partner Coordination Stewards', tier: 'Limited' },
                  { key: 'field_monitor', label: 'Frontline Triage Monitors', tier: 'Limited' },
                  { key: 'public_visitor', label: 'Everyday Public Users', tier: 'Public' },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[var(--canvas)] border border-[var(--border)] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                        item.tier === 'Full'
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : item.tier === 'Limited'
                            ? 'bg-[var(--sage-soft)] text-[var(--accent)]'
                            : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {item.tier}
                    </span>
                    <span className="font-medium text-[var(--ink)] truncate">{item.label}</span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-[var(--ink)] shrink-0">
                    {overview.roleBreakdown[item.key]}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              {hasScope('users:manage') && (
                <Link
                  href="/admin/users"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--accent)] text-[var(--accent-ink)]"
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Manage Roles &amp; Passes</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              )}
              {(hasScope('operations:triage') || hasScope('operations:orgs')) && (
                <Link
                  href="/admin/operations"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)]"
                >
                  <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Operations Queue</span>
                </Link>
              )}
              {hasScope('audit:read') && (
                <Link
                  href="/admin/audit"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)]"
                >
                  <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Audit Logs</span>
                </Link>
              )}
            </div>
          </Surface>
        </div>
      )}

      <Surface className="p-4 flex items-center gap-2.5 text-xs text-[var(--ink-muted)]">
        <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
        <span>
          Only pages authorized by your active backend scopes appear in navigation. Return to{' '}
          <Link href="/admin" className="text-[var(--accent)] font-medium underline underline-offset-2">
            My Role Workspace
          </Link>{' '}
          to view your full access pass and profile details.
        </span>
      </Surface>
    </div>
  );
}
