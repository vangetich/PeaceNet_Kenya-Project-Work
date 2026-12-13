'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Radio, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import {
  deleteAdminReport,
  fetchAdminOperations,
  moderateAdminNerveAlert,
  moderateAdminReport,
  verifyAdminOrganization,
  type AdminOperationsResponse,
} from '@/lib/admin-api';
import type { NerveCentreAlert } from '@/lib/nerve-centre';
import type { ReportPriority, ReportStatus } from '@/lib/types';
import { useAdminSession } from '@/components/admin/admin-shell';
import { Button, SectionHeader, SegmentedControl, Surface } from '@/components/ui/primitives';

type OperationsTab = 'reports' | 'alerts' | 'organizations';

export default function AdminOperationsPage() {
  const { user, hasScope, notify } = useAdminSession();
  const canTriage = hasScope('operations:triage');
  const canOrgs = hasScope('operations:orgs');
  const canDelete = hasScope('operations:delete');
  const isFullAdmin = user.role === 'admin';
  const [tab, setTab] = useState<OperationsTab>(canTriage ? 'reports' : 'organizations');
  const [data, setData] = useState<AdminOperationsResponse>({
    reports: [],
    nerveAlerts: [],
    organizations: [],
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOperations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminOperations();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load operations queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOperations();
  }, [loadOperations]);

  const handleReportPatch = async (
    reportId: string,
    patch: { status?: ReportStatus; priority?: ReportPriority; visibility?: 'public' | 'restricted' }
  ) => {
    setBusyId(reportId);
    setError(null);
    try {
      const res = await moderateAdminReport(reportId, patch);
      setData((prev) => ({
        ...prev,
        reports: prev.reports.map((r) => (r.id === reportId ? res.report : r)),
      }));
      notify('Field signal updated in MongoDB and broadcast to live clients.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update field signal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReport = async (reportId: string, title: string) => {
    if (!window.confirm(`Permanently delete field signal "${title}"?`)) return;
    setBusyId(reportId);
    setError(null);
    try {
      await deleteAdminReport(reportId);
      setData((prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== reportId),
      }));
      notify('Removed field signal and logged deletion to Audit Trail.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete field signal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAlertPatch = async (
    alertId: string,
    patch: {
      verificationStatus?: NerveCentreAlert['verificationStatus'];
      urgency?: ReportPriority;
    }
  ) => {
    setBusyId(alertId);
    setError(null);
    try {
      const res = await moderateAdminNerveAlert(alertId, patch);
      setData((prev) => ({
        ...prev,
        nerveAlerts: prev.nerveAlerts.map((a) => (a.id === alertId ? res.alert : a)),
      }));
      notify(`Nerve Centre alert updated to "${res.alert.verificationStatus}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update Nerve Centre alert.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyOrg = async (orgId: string, verified: boolean) => {
    setBusyId(orgId);
    setError(null);
    try {
      const res = await verifyAdminOrganization(orgId, verified);
      setData((prev) => ({
        ...prev,
        organizations: prev.organizations.map((o) => (o.id === orgId ? res.organization : o)),
      }));
      notify(
        `Marked "${res.organization.name}" as ${verified ? 'Verified PeaceNet Member' : 'Unverified'}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update organization verification.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Operations, Moderation & Partner Verification"
        description="Centralized backend curation over live MongoDB Atlas collections. Moderate field signals, advance Nerve Centre verifications (GBV alerts stay restricted automatically), and certify partner organizations."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl<OperationsTab>
              label="Select backend operations queue"
              value={tab}
              onChange={setTab}
              options={[
                ...(canTriage
                  ? [
                      { value: 'reports' as const, label: `Field Signals (${data.reports.length})` },
                      { value: 'alerts' as const, label: `Nerve Alerts (${data.nerveAlerts.length})` },
                    ]
                  : []),
                ...(canOrgs
                  ? [{ value: 'organizations' as const, label: `Partner Orgs (${data.organizations.length})` }]
                  : []),
              ]}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadOperations()}
              disabled={loading}
            >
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

      {/* TAB 1: FIELD SIGNALS */}
      {tab === 'reports' && (
        <Surface className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--canvas)] text-xs text-[var(--ink-muted)]">
                  <th className="py-3 px-4 font-semibold">Signal &amp; County</th>
                  <th className="py-3 px-4 font-semibold">Priority</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  {isFullAdmin && <th className="py-3 px-4 font-semibold">Visibility</th>}
                  {canDelete && <th className="py-3 px-4 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.reports.map((report) => (
                  <tr key={report.id} className="hover:bg-[var(--surface-muted)]/40">
                    <td className="py-3 px-4 max-w-md">
                      <div className="font-medium text-[var(--ink)] leading-snug">
                        {report.title}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {report.county} ({report.subCounty}) · {report.authorName}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Priority for ${report.title}`}
                        value={report.priority}
                        disabled={busyId === report.id}
                        onChange={(e) =>
                          void handleReportPatch(report.id, {
                            priority: e.target.value as ReportPriority,
                          })
                        }
                        className="px-2 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
                      >
                        <option value="observe">Observe</option>
                        <option value="elevated">Elevated</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Status for ${report.title}`}
                        value={report.status}
                        disabled={busyId === report.id}
                        onChange={(e) =>
                          void handleReportPatch(report.id, {
                            status: e.target.value as ReportStatus,
                          })
                        }
                        className="px-2 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
                      >
                        <option value="new">New</option>
                        <option value="triaged">Triaged</option>
                        <option value="linked_taskforce">Linked Taskforce</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </td>
                    {isFullAdmin && (
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Visibility for ${report.title}`}
                          value={report.visibility === 'restricted' ? 'restricted' : 'public'}
                          disabled={busyId === report.id}
                          onChange={(e) =>
                            void handleReportPatch(report.id, {
                              visibility: e.target.value as 'public' | 'restricted',
                            })
                          }
                          className="px-2 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
                        >
                          <option value="public">Public</option>
                          <option value="restricted">Restricted</option>
                        </select>
                      </td>
                    )}
                    {canDelete && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={busyId === report.id}
                          onClick={() => void handleDeleteReport(report.id, report.title)}
                          aria-label={`Delete ${report.title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[var(--border)] text-[var(--ochre)] hover:bg-[var(--ochre-soft)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Surface>
      )}

      {/* TAB 2: NERVE CENTRE ALERTS */}
      {tab === 'alerts' && (
        <div className="space-y-3">
          {data.nerveAlerts.map((alert) => (
            <Surface key={alert.id} as="article" className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Radio className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span className="font-semibold text-[var(--ink)]">
                    {alert.county} · {alert.constituency}
                  </span>
                  <span className="font-mono text-[var(--ink-muted)]">
                    ({alert.category} · {alert.senderAlias})
                  </span>
                  {alert.category === 'gbv_security' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--ochre-soft)] text-[var(--ochre)] font-mono text-[10px] font-semibold">
                      <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                      GBV Restricted Lock
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Verification status for ${alert.county} alert`}
                    value={alert.verificationStatus}
                    disabled={busyId === alert.id}
                    onChange={(e) =>
                      void handleAlertPatch(alert.id, {
                        verificationStatus: e.target
                          .value as NerveCentreAlert['verificationStatus'],
                      })
                    }
                    className="px-2.5 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
                  >
                    <option value="pending_verification">Pending Verification</option>
                    <option value="cross_checked">Cross-Checked</option>
                    <option value="verified">Verified</option>
                    <option value="resolved_deescalation">Resolved De-escalation</option>
                  </select>
                  <select
                    aria-label={`Urgency for ${alert.county} alert`}
                    value={alert.urgency}
                    disabled={busyId === alert.id}
                    onChange={(e) =>
                      void handleAlertPatch(alert.id, {
                        urgency: e.target.value as ReportPriority,
                      })
                    }
                    className="px-2.5 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
                  >
                    <option value="observe">Observe</option>
                    <option value="elevated">Elevated</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                {alert.sanitizedText}
              </p>
            </Surface>
          ))}
        </div>
      )}

      {/* TAB 3: PARTNER ORGANIZATIONS */}
      {tab === 'organizations' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.organizations.map((org) => (
            <Surface key={org.id} as="article" className="p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Building2 className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[var(--ink)] leading-snug">
                      {org.name}
                    </h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium shrink-0 ${
                      org.verified
                        ? 'bg-[var(--sage-soft)] text-[var(--accent)]'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {org.verified ? 'Verified' : 'Pending'}
                  </span>
                </div>
                <div className="text-xs text-[var(--ink-muted)]">
                  {org.county} · {org.region} · {org.orgType} · {org.memberCount} members
                </div>
              </div>

              <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-end">
                <Button
                  variant={org.verified ? 'secondary' : 'primary'}
                  size="sm"
                  disabled={busyId === org.id}
                  onClick={() => void handleVerifyOrg(org.id, !org.verified)}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{org.verified ? 'Revoke Verification' : 'Verify Partner'}</span>
                </Button>
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
