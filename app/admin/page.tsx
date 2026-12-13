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

const BACKEND_WORKFLOW_CARDS = [
  {
    href: '/admin/users',
    title: 'Users, Roles & Access Control',
    icon: Users,
    endpoint: 'GET / PATCH / DELETE /api/admin/users',
    purpose:
      'Distinguish everyday app users (Public Visitors, Field Monitors, CSO Partners, Policy Researchers) from Secretariat Admins with self-demotion and last-admin safeguards.',
    howToChange:
      'Select any registered account, switch their RBAC role or county assignment, and save—changes apply immediately on their next JWT-authenticated API request.',
  },
  {
    href: '/admin/operations',
    title: 'Operations, Signals & Partner Verification',
    icon: Sliders,
    endpoint: 'GET / PATCH / DELETE /api/admin/reports, /nerve-alerts, /organizations',
    purpose:
      'Moderate live Field Signals, advance Nerve Centre alert verification (while enforcing strict GBV restricted visibility), and verify partner CBOs/CSOs in the Living Directory.',
    howToChange:
      'Use the tabbed queues to adjust status, priority, visibility, or verification flags—updates write directly to MongoDB Atlas and broadcast via Socket.io.',
  },
  {
    href: '/admin/audit',
    title: 'Audit Trail & System Configuration',
    icon: FileSearch,
    endpoint: 'GET /api/admin/audit-logs · /api/admin/overview',
    purpose:
      'Inspect every role change, moderation action, PII redaction, and safeguarding event in an append-only audit log with CSV export and live runtime diagnostics.',
    howToChange:
      'Filter by severity or keyword, export CSV snapshots for compliance reviews, and inspect Node.js/MongoDB/CORS runtime configuration.',
  },
];

function formatUptime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m ${seconds % 60}s`;
}

export default function AdminOverviewPage() {
  const { notify } = useAdminSession();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async (showToast = false) => {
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
  }, [notify]);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Backend Operations Overview"
        description="Isolated coordination hub for PeaceNet Kenya Secretariat Administrators. Monitor MongoDB Atlas health, Node.js runtime telemetry, and navigate directly to each dedicated backend control page."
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

      {/* Live System Health & Runtime Strip */}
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
                } everyday users`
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

      {/* Collection Counts & Role Distribution */}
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
                Everyday Users vs. Backend Access
              </h2>
            </div>
            <div className="space-y-2.5">
              {(
                [
                  { key: 'admin', label: 'Secretariat Admins (Backend Console)', badge: 'Backend' },
                  { key: 'field_monitor', label: 'Field Monitors', badge: 'Everyday' },
                  { key: 'cso_partner', label: 'CSO / Inter-Faith Partners', badge: 'Everyday' },
                  { key: 'policy_researcher', label: 'Policy Researchers', badge: 'Everyday' },
                  { key: 'public_visitor', label: 'Public Visitors', badge: 'Everyday' },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[var(--canvas)] border border-[var(--border)] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold shrink-0 ${
                        item.badge === 'Backend'
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                    <span className="font-medium text-[var(--ink)] truncate">{item.label}</span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-[var(--ink)] shrink-0">
                    {overview.roleBreakdown[item.key]}
                  </span>
                </div>
              ))}
            </div>
          </Surface>
        </div>
      )}

      {/* Clear Map of Distinct Backend Pages & How Changes Are Made */}
      <section aria-labelledby="backend-change-guide-heading" className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 id="backend-change-guide-heading" className="text-lg font-semibold text-[var(--ink)]">
            Isolated Backend Pages &amp; Change Coordination Guide
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {BACKEND_WORKFLOW_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Surface key={card.href} as="article" className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-md bg-[var(--sage-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-semibold text-[var(--ink)] leading-snug">
                      {card.title}
                    </h3>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--accent)] break-all">
                    {card.endpoint}
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">{card.purpose}</p>
                  <p className="text-xs text-[var(--ink)] leading-relaxed pt-2 border-t border-[var(--border)]">
                    <span className="font-semibold">How changes work: </span>
                    {card.howToChange}
                  </p>
                </div>

                <Link
                  href={card.href}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors"
                >
                  <span>Open {card.title.split(',')[0]}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </Surface>
            );
          })}
        </div>
      </section>
    </div>
  );
}
