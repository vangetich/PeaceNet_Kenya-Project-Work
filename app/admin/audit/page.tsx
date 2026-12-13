'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw, Search, Server, ShieldCheck } from 'lucide-react';
import {
  fetchAdminAuditLogs,
  fetchAdminOverview,
  type AdminAuditLogRecord,
  type AdminOverviewResponse,
} from '@/lib/admin-api';
import { useAdminSession } from '@/components/admin/admin-shell';
import { Button, SectionHeader, Surface } from '@/components/ui/primitives';

function escapeCsv(val: unknown): string {
  const s = String(val ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminAuditPage() {
  const { hasScope, notify } = useAdminSession();
  const canViewOverview = hasScope('overview:read');
  const [logs, setLogs] = useState<AdminAuditLogRecord[]>([]);
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [severity, setSeverity] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAuditData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [logsRes, overviewRes] = await Promise.all([
        fetchAdminAuditLogs({ severity, q: search }),
        canViewOverview ? fetchAdminOverview().catch(() => null) : Promise.resolve(null),
      ]);
      setLogs(logsRes.logs);
      setOverview(overviewRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [severity, search, canViewOverview]);

  useEffect(() => {
    void loadAuditData();
  }, [loadAuditData]);

  const handleExportCsv = () => {
    const header = ['Timestamp', 'Severity', 'Action', 'Actor Role', 'Collection', 'County', 'Summary'];
    const rows = logs.map((l) =>
      [l.timestamp, l.severity, l.action, l.actorRole, l.targetCollection, l.county ?? '', l.summary]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `peacenet-admin-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${logs.length} audit log records to CSV.`);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Audit Trail & System Configuration"
        description="Append-only security and safeguarding audit trail alongside live Node.js, MongoDB Atlas, and CORS runtime readiness diagnostics."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleExportCsv} disabled={logs.length === 0}>
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV ({logs.length})</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void loadAuditData()} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/40 text-xs text-[var(--ochre)]"
        >
          {error}
        </div>
      )}

      {/* System Runtime Configuration Panel */}
      {overview && (
        <Surface className="p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--border)]">
            <Server className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Live Backend Runtime &amp; Environment Readiness
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-1">
              <div className="text-[var(--ink-muted)]">Node.js Engine</div>
              <div className="font-mono font-semibold text-[var(--ink)]">
                {overview.runtime.nodeVersion}
              </div>
            </div>
            <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-1">
              <div className="text-[var(--ink-muted)]">MongoDB Host / DB</div>
              <div className="font-mono font-semibold text-[var(--ink)] truncate">
                {overview.database.dbName || '—'} ({overview.database.connected ? 'Live' : 'Offline'})
              </div>
            </div>
            <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-1">
              <div className="text-[var(--ink-muted)]">SMS Gateway Mode</div>
              <div className="font-mono font-semibold text-[var(--ink)]">
                {overview.runtime.smsGatewayMode}
              </div>
            </div>
            <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-1">
              <div className="text-[var(--ink-muted)]">Allowed CORS Origins</div>
              <div className="font-mono font-semibold text-[var(--ink)] break-all">
                {overview.runtime.allowedOrigins.join(', ')}
              </div>
            </div>
          </div>

          <p className="text-xs text-[var(--ink-muted)] leading-relaxed flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Secrets (<code className="font-mono">MONGO_URI</code>, <code className="font-mono">JWT_SECRET</code>,{' '}
              <code className="font-mono">AFRICASTALKING_API_KEY</code>) are never exposed in client responses and are managed directly in Render.com &amp; Vercel Environment Settings.
            </span>
          </p>
        </Surface>
      )}

      {/* Search & Severity Filter */}
      <Surface className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search audit trail by action, summary, collection, or county"
            placeholder="Search action, summary, collection, or county..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="audit-severity-filter" className="text-xs font-medium text-[var(--ink-muted)]">
            Severity:
          </label>
          <select
            id="audit-severity-filter"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
          >
            <option value="all">All Severities</option>
            <option value="info">Info</option>
            <option value="safeguard">Safeguard</option>
            <option value="warning">Warning</option>
          </select>
        </div>
      </Surface>

      {/* Audit Log Table */}
      <Surface className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-muted)]">
                <th className="py-3 px-4 font-semibold">Timestamp (UTC)</th>
                <th className="py-3 px-4 font-semibold">Severity</th>
                <th className="py-3 px-4 font-semibold">Action &amp; Collection</th>
                <th className="py-3 px-4 font-semibold">Actor Role</th>
                <th className="py-3 px-4 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {logs.map((entry) => (
                <tr key={entry.id} className="hover:bg-[var(--surface-muted)]/40">
                  <td className="py-2.5 px-4 font-mono text-[var(--ink-muted)] whitespace-nowrap">
                    {entry.timestamp.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-semibold text-[10px] uppercase ${
                        entry.severity === 'warning'
                          ? 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                          : entry.severity === 'safeguard'
                            ? 'bg-[var(--sage-soft)] text-[var(--accent)]'
                            : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {entry.severity}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[var(--ink)]">
                    <div>{entry.action}</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">
                      {entry.targetCollection}
                      {entry.county ? ` · ${entry.county}` : ''}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[var(--ink-muted)]">{entry.actorRole}</td>
                  <td className="py-2.5 px-4 text-[var(--ink)] leading-relaxed max-w-md">
                    {entry.summary}
                  </td>
                </tr>
              ))}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-sm text-[var(--ink-muted)]">
                    No audit log entries matched your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Surface>
    </div>
  );
}
