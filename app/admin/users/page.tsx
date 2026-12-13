'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, KeyRound, LogOut, RefreshCw, Search, ShieldCheck, Trash2, UserCog, X } from 'lucide-react';
import type { AuthUser } from '@/lib/api-client';
import {
  BACKEND_ROLE_TEMPLATES,
  formatRemainingTime,
  SCOPE_LABELS,
  type AdminRole,
  type BackendScope,
} from '@/lib/backend-roles';
import {
  deleteAdminUser,
  fetchAdminUsers,
  revokeAdminUserSessions,
  updateAdminUserBackendAccess,
  updateAdminUserRole,
} from '@/lib/admin-api';
import { useAdminSession } from '@/components/admin/admin-shell';
import { Button, SectionHeader, Surface } from '@/components/ui/primitives';

const ROLE_OPTIONS: Array<{ value: AdminRole; label: string; scope: string }> = [
  { value: 'admin', label: 'Secretariat Admin', scope: 'Full Backend + App' },
  { value: 'policy_researcher', label: 'Policy & Audit Analyst', scope: 'Limited (Overview + Audit)' },
  { value: 'cso_partner', label: 'Partner Steward', scope: 'Limited (Orgs + Signals)' },
  { value: 'field_monitor', label: 'Frontline Monitor', scope: 'Limited (Alert Triage)' },
  { value: 'public_visitor', label: 'Everyday Public User', scope: 'Public Only (Unless Temp Pass)' },
];

const ASSIGNABLE_SCOPES: BackendScope[] = [
  'overview:read',
  'operations:triage',
  'operations:orgs',
  'audit:read',
];

export default function AdminUsersPage() {
  const { user: currentAdmin, notify } = useAdminSession();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Temporary / Limited Backend Pass Editor state
  const [editingPassUser, setEditingPassUser] = useState<AuthUser | null>(null);
  const [passTier, setPassTier] = useState<'none' | 'limited' | 'temporary'>('temporary');
  const [passDurationHours, setPassDurationHours] = useState<number>(168); // 7 days
  const [passScopes, setPassScopes] = useState<BackendScope[]>(['operations:triage']);
  const [passNote, setPassNote] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminUsers({ role: roleFilter, q: search });
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load user directory.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openPassEditor = (account: AuthUser) => {
    setEditingPassUser(account);
    const current = account.backendAccess;
    setPassTier(
      current?.tier === 'none' || current?.tier === 'limited' || current?.tier === 'temporary'
        ? current.tier
        : 'temporary'
    );
    setPassDurationHours(168);
    setPassScopes(
      current?.scopes && current.scopes.length > 0
        ? current.scopes.filter((s) => ASSIGNABLE_SCOPES.includes(s))
        : ['operations:triage']
    );
    setPassNote(current?.assignedScopeNote || '');
  };

  const toggleScope = (scope: BackendScope) => {
    setPassScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleSaveBackendPass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPassUser) return;
    setBusyId(editingPassUser.id);
    setError(null);
    try {
      const res = await updateAdminUserBackendAccess(editingPassUser.id, {
        tier: passTier,
        scopes: passTier === 'none' ? [] : passScopes,
        durationHours: passTier === 'temporary' ? passDurationHours : undefined,
        assignedScopeNote: passNote.trim(),
      });
      setUsers((prev) => prev.map((u) => (u.id === editingPassUser.id ? res.user : u)));
      notify(
        passTier === 'none'
          ? `Revoked backend access for ${editingPassUser.email}.`
          : `Updated ${editingPassUser.email} backend pass (${passTier}) and recorded audit entry.`
      );
      setEditingPassUser(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update backend access pass.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRoleChange = async (target: AuthUser, nextRole: AdminRole) => {
    if (target.role === nextRole) return;
    setBusyId(target.id);
    setError(null);
    try {
      const res = await updateAdminUserRole(target.id, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? res.user : u)));
      notify(`Updated ${target.email} role to "${nextRole}" (logged to audit trail).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeSessions = async (target: AuthUser) => {
    if (
      !window.confirm(
        `Force sign out ${target.email} from all active devices and browsers? Their current session token will be invalidated immediately.`
      )
    ) {
      return;
    }
    setBusyId(target.id);
    setError(null);
    try {
      const res = await revokeAdminUserSessions(target.id);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? res.user : u)));
      const socketNote =
        typeof res.disconnectedSockets === 'number'
          ? ` · ${res.disconnectedSockets} live socket${res.disconnectedSockets === 1 ? '' : 's'} disconnected`
          : '';
      notify(
        `Force signed out ${target.email} across all devices (session v${res.tokenVersion}${socketNote}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke active sessions.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (target: AuthUser) => {
    if (!window.confirm(`Remove user account ${target.email} (${target.role})? This cannot be undone.`)) {
      return;
    }
    setBusyId(target.id);
    setError(null);
    try {
      await deleteAdminUser(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      notify(`Removed account ${target.email} and recorded audit entry.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove account.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Users, Roles & Temporary Backend Passes"
        description="Define user categories and issue, narrow, time-limit, or revoke limited and temporary backend access passes. Every change writes an append-only audit entry."
        action={
          <Button variant="secondary" size="sm" onClick={() => void loadUsers()} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Users</span>
          </Button>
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

      {/* Minimalist Temporary / Limited Pass Drawer */}
      {editingPassUser && (
        <Surface className="p-5 border-[var(--accent)]/45 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border)]">
            <div>
              <div className="text-xs font-mono font-semibold text-[var(--accent)]">
                LIMITED / TEMPORARY BACKEND ACCESS PASS
              </div>
              <h2 className="text-base font-semibold text-[var(--ink)] mt-0.5">
                {editingPassUser.name || editingPassUser.displayName} ({editingPassUser.email})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setEditingPassUser(null)}
              aria-label="Close pass editor"
              className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSaveBackendPass} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="pass-tier" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Backend Access Tier
                </label>
                <select
                  id="pass-tier"
                  value={passTier}
                  onChange={(e) => setPassTier(e.target.value as 'none' | 'limited' | 'temporary')}
                  className="w-full px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
                >
                  <option value="temporary">Temporary Pass (Auto-Expires)</option>
                  <option value="limited">Limited Access (No Expiry)</option>
                  <option value="none">Revoke Backend Access (Everyday Only)</option>
                </select>
              </div>

              {passTier === 'temporary' && (
                <div>
                  <label htmlFor="pass-duration" className="block text-xs font-medium text-[var(--ink)] mb-1">
                    Temporary Duration
                  </label>
                  <select
                    id="pass-duration"
                    value={passDurationHours}
                    onChange={(e) => setPassDurationHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
                  >
                    <option value={24}>24 Hours</option>
                    <option value={72}>3 Days (72h)</option>
                    <option value={168}>7 Days (1 Week)</option>
                    <option value={720}>30 Days</option>
                  </select>
                </div>
              )}

              <div className={passTier === 'temporary' ? '' : 'sm:col-span-2'}>
                <label htmlFor="pass-note" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Scope Note (Shown on User’s Entry Template)
                </label>
                <input
                  id="pass-note"
                  type="text"
                  maxLength={200}
                  value={passNote}
                  onChange={(e) => setPassNote(e.target.value)}
                  placeholder="e.g., Baringo dry-season triage window"
                  className="w-full px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>
            </div>

            {passTier !== 'none' && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--ink)]">
                  Granted Backend Scopes (User management &amp; permanent deletes remain Admin-only)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {ASSIGNABLE_SCOPES.map((scope) => {
                    const checked = passScopes.includes(scope);
                    return (
                      <label
                        key={scope}
                        className={`flex items-start gap-2 p-2.5 rounded-md border text-xs cursor-pointer ${
                          checked
                            ? 'bg-[var(--sage-soft)] border-[var(--accent)]/50 text-[var(--ink)]'
                            : 'bg-[var(--canvas)] border-[var(--border)] text-[var(--ink-muted)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleScope(scope)}
                          className="mt-0.5"
                        />
                        <span>
                          <span className="block font-medium text-[var(--ink)]">
                            {SCOPE_LABELS[scope].label}
                          </span>
                          <span className="block text-[11px] opacity-80">
                            {SCOPE_LABELS[scope].detail}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <Button variant="secondary" size="sm" onClick={() => setEditingPassUser(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={busyId === editingPassUser.id || (passTier !== 'none' && passScopes.length === 0)}
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{passTier === 'none' ? 'Revoke Access' : 'Save Backend Pass'}</span>
              </Button>
            </div>
          </form>
        </Surface>
      )}

      {/* Search & Role Filter */}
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
            aria-label="Search users by name, email, or county"
            placeholder="Search by name, email, or county..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="admin-role-filter" className="text-xs font-medium text-[var(--ink-muted)]">
            Filter Role:
          </label>
          <select
            id="admin-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] cursor-pointer"
          >
            <option value="all">All Roles ({users.length})</option>
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </Surface>

      {/* Users Table */}
      <Surface className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--canvas)] text-xs text-[var(--ink-muted)]">
                <th className="py-3 px-4 font-semibold">User Account</th>
                <th className="py-3 px-4 font-semibold">County</th>
                <th className="py-3 px-4 font-semibold">Backend Access Pass</th>
                <th className="py-3 px-4 font-semibold">Assigned Role</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {users.map((account) => {
                const isSelf = account.id === currentAdmin.id;
                const access = account.backendAccess;
                const isFull = account.role === 'admin' || access?.tier === 'full';
                const isTemp = Boolean(access?.isTemporary);
                const isActive = Boolean(access?.hasAccess);

                return (
                  <tr key={account.id} className="hover:bg-[var(--surface-muted)]/40">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[var(--ink)] flex items-center gap-2">
                        <span>{account.name || account.displayName}</span>
                        {isSelf && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--sage-soft)] text-[var(--accent)]">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-[var(--ink-muted)]">{account.email}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--ink)]">{account.county}</td>
                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium ${
                            isFull
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                              : isTemp && isActive
                                ? 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                                : isActive
                                  ? 'bg-[var(--sage-soft)] text-[var(--accent)]'
                                  : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {isFull ? (
                            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          ) : isTemp ? (
                            <Clock className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <UserCog className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>
                            {isFull
                              ? 'Full Permanent'
                              : access?.isExpired
                                ? 'Temp Expired'
                                : isTemp
                                  ? formatRemainingTime(access?.expiresAt ?? null)
                                  : isActive
                                    ? `Limited (${access?.scopes.length ?? 0} scopes)`
                                    : 'No Backend Access'}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Change role for ${account.email}`}
                        value={account.role}
                        disabled={busyId === account.id || isSelf}
                        onChange={(e) =>
                          void handleRoleChange(account, e.target.value as AdminRole)
                        }
                        className="px-2.5 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] disabled:opacity-60 cursor-pointer"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {account.role !== 'admin' && (
                          <button
                            type="button"
                            disabled={busyId === account.id}
                            onClick={() => openPassEditor(account)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                            <span>Pass</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === account.id || isSelf}
                          onClick={() => void handleRevokeSessions(account)}
                          aria-label={`Force sign out ${account.email}`}
                          title="Invalidate all active sessions for this user across all devices"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                        >
                          <LogOut className="w-3.5 h-3.5 text-[var(--ochre)]" aria-hidden="true" />
                          <span>Revoke</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === account.id || isSelf}
                          onClick={() => void handleDelete(account)}
                          aria-label={`Remove ${account.email}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[var(--border)] text-[var(--ochre)] hover:bg-[var(--ochre-soft)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-sm text-[var(--ink-muted)]">
                    No user accounts matched the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Surface>

      {/* Role Category Reference */}
      <Surface className="p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink)]">
          Defined Backend User Categories
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {(
            ['admin', 'policy_researcher', 'cso_partner', 'field_monitor', 'public_visitor'] as const
          ).map((roleKey) => {
            const meta = BACKEND_ROLE_TEMPLATES[roleKey];
            return (
              <div
                key={roleKey}
                className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-1"
              >
                <div className="text-xs font-semibold text-[var(--ink)]">{meta.categoryLabel}</div>
                <div className="text-[11px] font-mono text-[var(--accent)]">{meta.tierBadge}</div>
                <div className="text-[11px] text-[var(--ink-muted)] leading-snug">{meta.summary}</div>
              </div>
            );
          })}
        </div>
      </Surface>
    </div>
  );
}
