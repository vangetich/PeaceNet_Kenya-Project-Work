'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import type { AuthUser } from '@/lib/api-client';
import {
  deleteAdminUser,
  fetchAdminUsers,
  updateAdminUserRole,
  type AdminRole,
} from '@/lib/admin-api';
import { useAdminSession } from '@/components/admin/admin-shell';
import { Button, SectionHeader, Surface } from '@/components/ui/primitives';

const ROLE_OPTIONS: Array<{ value: AdminRole; label: string; scope: string }> = [
  { value: 'admin', label: 'Secretariat Admin', scope: 'Backend Console + Full App' },
  { value: 'field_monitor', label: 'Field Monitor', scope: 'Everyday App (Signals & SMS)' },
  { value: 'cso_partner', label: 'CSO / Inter-Faith Partner', scope: 'Everyday App (Partnerships)' },
  { value: 'policy_researcher', label: 'Policy Researcher', scope: 'Everyday App (Research & Exports)' },
  { value: 'public_visitor', label: 'Public Visitor', scope: 'Everyday App (Public Read)' },
];

export default function AdminUsersPage() {
  const { user: currentAdmin, notify } = useAdminSession();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        title="Users, Roles & Access Control (RBAC)"
        description="Control which accounts are everyday PeaceNet users versus authorized Secretariat Administrators with access to this isolated backend area. Every role update is recorded in the immutable Audit Trail."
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

      {/* Filters */}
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
                <th className="py-3 px-4 font-semibold">Access Tier</th>
                <th className="py-3 px-4 font-semibold">Assigned Role</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {users.map((account) => {
                const isSelf = account.id === currentAdmin.id;
                const isBackend = account.role === 'admin';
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
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium ${
                          isBackend
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {isBackend ? (
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <UserCog className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{isBackend ? 'Backend Admin' : 'Everyday User'}</span>
                      </span>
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

      {/* Role Isolation Reference Matrix */}
      <Surface className="p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink)]">
          Role Separation Reference (Everyday App vs. Backend Console)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {ROLE_OPTIONS.map((opt) => (
            <div
              key={opt.value}
              className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-1"
            >
              <div className="text-xs font-semibold text-[var(--ink)]">{opt.label}</div>
              <div className="text-[11px] font-mono text-[var(--accent)]">{opt.value}</div>
              <div className="text-[11px] text-[var(--ink-muted)] leading-snug">{opt.scope}</div>
            </div>
          ))}
        </div>
      </Surface>
    </div>
  );
}
