'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  FileSearch,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { ALL_47_KENYA_COUNTIES } from '@/lib/kenya-counties-47';
import {
  BACKEND_ROLE_TEMPLATES,
  formatRemainingTime,
  SCOPE_LABELS,
  type BackendScope,
} from '@/lib/backend-roles';
import { fetchAdminMe, updateOwnProfile, type AdminMeResponse } from '@/lib/admin-api';
import type { LanguageCode } from '@/lib/types';
import { useAdminSession } from '@/components/admin/admin-shell';
import { Button, MetricCell, Surface } from '@/components/ui/primitives';

const AREA_CARDS: Array<{
  href: string;
  title: string;
  summary: string;
  requiredScopes: BackendScope[];
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    href: '/admin/overview',
    title: 'System Overview',
    summary: 'Inspect live MongoDB Atlas status, Node.js runtime, and collection totals.',
    requiredScopes: ['overview:read'],
    icon: Activity,
  },
  {
    href: '/admin/users',
    title: 'Users & Access Control',
    summary: 'Define user roles and issue, extend, or revoke limited/temporary backend passes.',
    requiredScopes: ['users:manage'],
    icon: Users,
  },
  {
    href: '/admin/operations',
    title: 'Operations & Moderation',
    summary: 'Triage field signals, verify Nerve Centre alerts, and manage partner verifications.',
    requiredScopes: ['operations:triage', 'operations:orgs'],
    icon: Sliders,
  },
  {
    href: '/admin/audit',
    title: 'Audit Trail & System',
    summary: 'Review immutable activity logs and export CSV compliance records.',
    requiredScopes: ['audit:read'],
    icon: FileSearch,
  },
];

export default function AdminRoleEntryTemplatePage() {
  const { user, backendAccess, sessionMeta, hasScope, notify, refreshSession } = useAdminSession();
  const [meData, setMeData] = useState<AdminMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Minimal inline self-service profile editor
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(user.name || user.displayName || '');
  const [draftCounty, setDraftCounty] = useState(user.county || 'Nairobi');
  const [draftLang, setDraftLang] = useState<LanguageCode>(user.languagePref || 'en');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadBriefing = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminMe();
      setMeData(res);
      setDraftName(res.user.name || res.user.displayName || '');
      setDraftCounty(res.user.county || 'Nairobi');
      setDraftLang(res.user.languagePref || 'en');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your backend workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBriefing();
  }, [loadBriefing]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    try {
      await updateOwnProfile({
        name: draftName.trim(),
        county: draftCounty,
        languagePref: draftLang,
      });
      await Promise.all([refreshSession(), loadBriefing()]);
      setEditingProfile(false);
      notify('Updated your backend profile details.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile details.');
    } finally {
      setSavingProfile(false);
    }
  };

  const activeUser = meData?.user ?? user;
  const activeAccess = meData?.backendAccess ?? backendAccess;
  const activeSessionMeta = meData?.sessionMeta ?? sessionMeta;
  const template =
    BACKEND_ROLE_TEMPLATES[activeAccess.role] ?? BACKEND_ROLE_TEMPLATES.public_visitor;
  const summary = meData?.scopedSummary;

  const authorizedAreas = AREA_CARDS.filter((card) =>
    card.requiredScopes.some((scope) => activeAccess.scopes.includes(scope))
  );

  // Build category-tailored minimalist live metrics (strictly scoped to granted privileges)
  const tailoredMetrics: Array<{
    label: string;
    value: string | number;
    subtext: string;
    emphasis: 'default' | 'forest' | 'ochre';
  }> = [];

  if (summary) {
    if (hasScope('users:manage')) {
      tailoredMetrics.push(
        {
          label: 'Registered Accounts',
          value: summary.totalUsers,
          subtext: `${summary.activeTemporaryPasses} active temporary pass${
            summary.activeTemporaryPasses === 1 ? '' : 'es'
          }`,
          emphasis: 'forest',
        },
        {
          label: 'Open Field Signals',
          value: summary.totalReportsOpen,
          subtext: `${summary.totalAlertsPending} Nerve Centre alerts pending`,
          emphasis: summary.totalAlertsPending > 0 ? 'ochre' : 'default',
        },
        {
          label: 'Verified Partners',
          value: `${summary.verifiedOrgs}/${summary.totalOrgs}`,
          subtext: 'Living Network Directory',
          emphasis: 'forest',
        },
        {
          label: 'Audit Trail Records',
          value: summary.totalAuditLogs,
          subtext: `Node ${meData?.nodeVersion || '26.x'} · DB ${
            meData?.databaseConnected ? 'Live' : 'Offline'
          }`,
          emphasis: 'default',
        }
      );
    } else if (hasScope('audit:read')) {
      tailoredMetrics.push(
        {
          label: 'Audit Trail Records',
          value: summary.totalAuditLogs,
          subtext: 'Ready for filtered CSV compliance export',
          emphasis: 'forest',
        },
        {
          label: 'Open National Signals',
          value: summary.totalReportsOpen,
          subtext: `${summary.totalAlertsPending} alerts in verification queue`,
          emphasis: 'default',
        },
        {
          label: 'Verified Partner Orgs',
          value: `${summary.verifiedOrgs}/${summary.totalOrgs}`,
          subtext: `Registered network accounts: ${summary.totalUsers}`,
          emphasis: 'forest',
        }
      );
    } else {
      if (hasScope('operations:triage')) {
        tailoredMetrics.push(
          {
            label: `${summary.county} Open Signals`,
            value: summary.countyReportsOpen,
            subtext: `${summary.totalReportsOpen} open signals nationwide`,
            emphasis: summary.countyReportsOpen > 0 ? 'ochre' : 'forest',
          },
          {
            label: `${summary.county} Pending Alerts`,
            value: summary.countyAlertsPending,
            subtext: `${summary.totalAlertsPending} alerts awaiting triage nationwide`,
            emphasis: summary.countyAlertsPending > 0 ? 'ochre' : 'forest',
          }
        );
      }
      if (hasScope('operations:orgs')) {
        tailoredMetrics.push({
          label: 'Verified Partner Orgs',
          value: `${summary.verifiedOrgs}/${summary.totalOrgs}`,
          subtext: 'Available in Operations & Moderation',
          emphasis: 'forest',
        });
      }
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/40 text-xs text-[var(--ochre)]"
        >
          {error}
        </div>
      )}

      {/* 1. Minimalist Personalized User & Access Pass Card */}
      <Surface className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-[var(--accent)] text-[var(--accent-ink)]">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>{activeAccess.categoryLabel}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium ${
                  activeAccess.isTemporary
                    ? 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                    : 'bg-[var(--sage-soft)] text-[var(--accent)]'
                }`}
              >
                {activeAccess.isTemporary && <Clock className="w-3 h-3" aria-hidden="true" />}
                <span>
                  {activeAccess.tier === 'full'
                    ? 'Permanent Full Access'
                    : activeAccess.isTemporary
                      ? `Temporary · ${formatRemainingTime(activeAccess.expiresAt)}`
                      : 'Limited Access'}
                </span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)]">
              {activeUser.name || activeUser.displayName}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-muted)]">
              <span className="font-mono">{activeUser.email}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                {activeUser.county} County
              </span>
              <span aria-hidden="true">·</span>
              <span>Language: {activeUser.languagePref === 'sw' ? 'Kiswahili' : 'English'}</span>
              {activeSessionMeta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[11px]">
                    Session guard: {activeSessionMeta.idleTimeoutMinutes}m idle /{' '}
                    {activeSessionMeta.absoluteTimeoutHours}h max
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditingProfile((prev) => !prev)}
            >
              {editingProfile ? (
                <>
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cancel</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit Details</span>
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void loadBriefing()}
              disabled={loading}
              aria-label="Refresh role workspace"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Inline Self-Service Details Editor */}
        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="p-4 rounded-md bg-[var(--canvas)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label htmlFor="profile-name" className="block text-xs font-medium text-[var(--ink)] mb-1">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
              />
            </div>
            <div>
              <label htmlFor="profile-county" className="block text-xs font-medium text-[var(--ink)] mb-1">
                Assigned County
              </label>
              <select
                id="profile-county"
                value={draftCounty}
                onChange={(e) => setDraftCounty(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
              >
                {ALL_47_KENYA_COUNTIES.map((c) => (
                  <option key={c.code} value={c.county}>
                    {c.county}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="profile-lang" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Language
                </label>
                <select
                  id="profile-lang"
                  value={draftLang}
                  onChange={(e) => setDraftLang(e.target.value as LanguageCode)}
                  className="w-full px-3 py-2 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
                >
                  <option value="en">English</option>
                  <option value="sw">Kiswahili</option>
                </select>
              </div>
              <Button type="submit" size="sm" disabled={savingProfile}>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingProfile ? 'Saving…' : 'Save'}</span>
              </Button>
            </div>
          </form>
        )}

        {/* Minimalist Access Pass Metadata Strip */}
        <div className="pt-4 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Access Scope Note</div>
            <div className="font-medium text-[var(--ink)] mt-0.5">
              {activeAccess.assignedScopeNote}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Granted By</div>
            <div className="font-mono text-[var(--ink)] mt-0.5 truncate">
              {activeAccess.grantedBy}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Validity Window</div>
            <div className="font-mono text-[var(--ink)] mt-0.5">
              {activeAccess.expiresAt
                ? `${activeAccess.expiresAt.slice(0, 16).replace('T', ' ')} UTC`
                : 'No expiry (Role-based)'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Active Scopes</div>
            <div className="font-mono text-[var(--accent)] mt-0.5">
              {activeAccess.scopes.length} granted privilege{activeAccess.scopes.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
      </Surface>

      {/* 2. Tailored Live Snapshot (Strictly Scoped to User Category) */}
      {tailoredMetrics.length > 0 && (
        <section aria-label="Your scoped backend snapshot" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {tailoredMetrics.map((m) => (
            <MetricCell
              key={m.label}
              label={m.label}
              value={m.value}
              subtext={m.subtext}
              emphasis={m.emphasis}
            />
          ))}
        </section>
      )}

      {/* 3. Direct Entry Cards for Authorized Backend Areas */}
      <section aria-labelledby="authorized-areas-heading" className="space-y-3">
        <h2 id="authorized-areas-heading" className="text-base font-semibold text-[var(--ink)]">
          Your Authorized Backend Areas
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {authorizedAreas.map((area) => {
            const Icon = area.icon;
            return (
              <Link
                key={area.href}
                href={area.href}
                className="group p-4 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] transition-colors flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-md bg-[var(--sage-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                      {area.title}
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5 leading-relaxed">
                      {area.summary}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] shrink-0 transition-colors"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. Unambiguous Privilege Boundaries (Permitted vs Restricted) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Surface className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Granted Privileges ({activeAccess.scopes.length})</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeAccess.scopes.map((scope) => (
              <span
                key={scope}
                title={SCOPE_LABELS[scope]?.detail}
                className="px-2 py-1 rounded text-[11px] font-mono bg-[var(--sage-soft)] text-[var(--accent)]"
              >
                {SCOPE_LABELS[scope]?.label ?? scope}
              </span>
            ))}
          </div>
          <ul className="space-y-1.5 pt-2 border-t border-[var(--border)] text-xs text-[var(--ink-muted)]">
            {template.permittedActions.map((item) => (
              <li key={item} className="leading-relaxed">
                · {item}
              </li>
            ))}
          </ul>
        </Surface>

        <Surface className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <Lock className="w-4 h-4 text-[var(--ochre)]" aria-hidden="true" />
            <span>Boundaries Outside Your Access</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            {template.recommendedWorkflow}
          </p>
          <ul className="space-y-1.5 pt-2 border-t border-[var(--border)] text-xs text-[var(--ink-muted)]">
            {template.restrictedActions.map((item) => (
              <li key={item} className="leading-relaxed">
                · {item}
              </li>
            ))}
          </ul>
        </Surface>
      </div>

      {/* 5. Minimalist Collapsible Directory of All Backend Role Categories */}
      <Surface className="p-4 sm:p-5">
        <details>
          <summary className="text-xs font-semibold text-[var(--ink)] cursor-pointer select-none flex items-center justify-between">
            <span>View Complete PeaceNet Backend Role &amp; Access Definitions (5 Categories)</span>
            <span className="text-[11px] font-mono text-[var(--accent)]">Reference</span>
          </summary>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--ink-muted)]">
                  <th className="py-2 pr-4 font-semibold">Category</th>
                  <th className="py-2 pr-4 font-semibold">Default Access Tier</th>
                  <th className="py-2 font-semibold">Defined Purpose &amp; Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {(
                  ['admin', 'policy_researcher', 'cso_partner', 'field_monitor', 'public_visitor'] as const
                ).map((roleKey) => {
                  const meta = BACKEND_ROLE_TEMPLATES[roleKey];
                  const isMine = roleKey === activeAccess.role;
                  return (
                    <tr key={roleKey} className={isMine ? 'bg-[var(--sage-soft)]/45' : ''}>
                      <td className="py-2.5 pr-4 font-medium text-[var(--ink)] whitespace-nowrap">
                        {meta.categoryLabel}
                        {isMine && (
                          <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--accent)] text-[var(--accent-ink)]">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[var(--accent)] whitespace-nowrap">
                        {meta.tierBadge}
                      </td>
                      <td className="py-2.5 text-[var(--ink-muted)] leading-relaxed">
                        {meta.summary}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      </Surface>
    </div>
  );
}
