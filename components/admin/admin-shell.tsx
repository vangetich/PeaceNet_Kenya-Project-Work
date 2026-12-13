'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  Clock,
  Contrast,
  FileSearch,
  IdCard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import {
  ApiError,
  getPeaceNetSocket,
  syncPeaceNetSocketAuth,
  type AuthUser,
  type SessionMeta,
  type SocketRevocationPayload,
} from '@/lib/api-client';
import {
  BACKEND_ROLE_TEMPLATES,
  formatRemainingTime,
  type BackendScope,
  type EffectiveBackendAccess,
} from '@/lib/backend-roles';
import {
  adminLogin,
  adminLogout,
  fetchCurrentSession,
  sendSessionHeartbeat,
} from '@/lib/admin-api';
import {
  broadcastSessionEvent,
  purgeClientSensitiveCaches,
  subscribeSessionEvents,
} from '@/lib/session-sync';
import { Button, Surface } from '@/components/ui/primitives';

interface AdminSessionContextValue {
  user: AuthUser;
  backendAccess: EffectiveBackendAccess;
  sessionMeta: SessionMeta | null;
  hasScope: (scope: BackendScope) => boolean;
  notify: (message: string) => void;
  refreshSession: () => Promise<void>;
}

const AdminSessionContext = createContext<AdminSessionContextValue | null>(null);

export function useAdminSession() {
  const ctx = useContext(AdminSessionContext);
  if (!ctx) {
    throw new Error('useAdminSession must be used inside AdminShell');
  }
  return ctx;
}

const ADMIN_NAV_ITEMS: Array<{
  href: string;
  label: string;
  description: string;
  requiredScopes?: BackendScope[];
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    href: '/admin',
    label: 'My Role Workspace',
    description: 'Profile details, privileges & scoped briefing',
    icon: IdCard,
  },
  {
    href: '/admin/overview',
    label: 'System Overview',
    description: 'MongoDB health, Node.js runtime & counts',
    requiredScopes: ['overview:read'],
    icon: Activity,
  },
  {
    href: '/admin/users',
    label: 'Users & Access Control',
    description: 'Roles & temporary backend passes',
    requiredScopes: ['users:manage'],
    icon: Users,
  },
  {
    href: '/admin/operations',
    label: 'Operations & Moderation',
    description: 'Signals, alert triage & partner verification',
    requiredScopes: ['operations:triage', 'operations:orgs'],
    icon: Sliders,
  },
  {
    href: '/admin/audit',
    label: 'Audit Trail & System',
    description: 'Immutable logs & CSV compliance export',
    requiredScopes: ['audit:read'],
    icon: FileSearch,
  },
];

function fallbackAccessFromUser(user: AuthUser): EffectiveBackendAccess {
  if (user.backendAccess) return user.backendAccess;
  const isAdmin = user.role === 'admin';
  const meta = BACKEND_ROLE_TEMPLATES[user.role] ?? BACKEND_ROLE_TEMPLATES.public_visitor;
  return {
    role: user.role,
    categoryLabel: meta.categoryLabel,
    tier: isAdmin ? 'full' : user.role === 'public_visitor' ? 'none' : 'limited',
    hasAccess: user.role !== 'public_visitor',
    isTemporary: false,
    isExpired: false,
    expiresAt: null,
    scopes: isAdmin
      ? [
          'overview:read',
          'users:manage',
          'operations:triage',
          'operations:orgs',
          'operations:delete',
          'audit:read',
        ]
      : user.role === 'policy_researcher'
        ? ['overview:read', 'audit:read']
        : user.role === 'cso_partner'
          ? ['operations:orgs', 'operations:triage']
          : user.role === 'field_monitor'
            ? ['operations:triage']
            : [],
    allowedPages: isAdmin
      ? ['/admin', '/admin/overview', '/admin/users', '/admin/operations', '/admin/audit']
      : user.role === 'policy_researcher'
        ? ['/admin', '/admin/overview', '/admin/audit']
        : user.role === 'cso_partner' || user.role === 'field_monitor'
          ? ['/admin', '/admin/operations']
          : [],
    assignedScopeNote: `${meta.categoryLabel} (${user.county})`,
    grantedBy: 'Role Default Policy',
  };
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessionMeta, setSessionMeta] = useState<SessionMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleForcedSessionEnd = useCallback(
    (reason: string, eventType: 'SESSION_REVOKED' | 'SESSION_EXPIRED' = 'SESSION_EXPIRED') => {
      setUser(null);
      setSessionMeta(null);
      setAuthError(reason);
      purgeClientSensitiveCaches();
      broadcastSessionEvent(eventType, reason);
    },
    []
  );

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetchCurrentSession();
      setUser(res.user);
      setSessionMeta(res.sessionMeta ?? null);
    } catch (err) {
      setUser(null);
      setSessionMeta(null);
      if (
        err instanceof ApiError &&
        err.status === 401 &&
        err.code &&
        ['SESSION_REVOKED', 'SESSION_IDLE_EXPIRED', 'SESSION_ABSOLUTE_EXPIRED'].includes(err.code)
      ) {
        purgeClientSensitiveCaches();
        setAuthError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  // Cross-tab session synchronization (sign-out / revocation in one tab locks all tabs immediately)
  useEffect(() => {
    return subscribeSessionEvents((evt) => {
      if (
        evt.type === 'LOGOUT' ||
        evt.type === 'SESSION_REVOKED' ||
        evt.type === 'SESSION_EXPIRED'
      ) {
        setUser(null);
        setSessionMeta(null);
        purgeClientSensitiveCaches();
        setAuthError(evt.reason || 'Your session was ended in another tab.');
      } else if (evt.type === 'LOGIN' || evt.type === 'ROLE_UPDATED') {
        setAuthError(null);
        void refreshSession();
      }
    });
  }, [refreshSession]);

  // Live session watchdog: periodic heartbeat (60s while visible), focus/visibility check, and exact temp-pass expiry lock
  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const verifyAlive = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      try {
        const res = await sendSessionHeartbeat();
        if (!cancelled) {
          setUser(res.user);
          if (res.sessionMeta) setSessionMeta(res.sessionMeta);
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          const isRevoked = err.code === 'SESSION_REVOKED';
          handleForcedSessionEnd(
            err.message || 'Your backend session expired. Please sign in again.',
            isRevoked ? 'SESSION_REVOKED' : 'SESSION_EXPIRED'
          );
        }
      }
    };

    const intervalId = window.setInterval(() => {
      void verifyAlive();
    }, 60_000);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void verifyAlive();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    // Exact timer for temporary backend passes so access locks immediately at expiration
    let tempExpiryTimer: number | null = null;
    const access = fallbackAccessFromUser(user);
    if (access.isTemporary && access.expiresAt) {
      const remainingMs = new Date(access.expiresAt).getTime() - Date.now();
      if (remainingMs <= 0) {
        void refreshSession();
      } else if (remainingMs < 24 * 60 * 60 * 1000) {
        tempExpiryTimer = window.setTimeout(() => {
          void refreshSession();
        }, remainingMs + 500);
      }
    }

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      if (tempExpiryTimer !== null) window.clearTimeout(tempExpiryTimer);
    };
  }, [user, handleForcedSessionEnd, refreshSession]);

  // Real-time Socket.io session binding for /admin: instant forced sign-out on revocation or role downgrade
  const adminUserId = user?.id ?? null;
  useEffect(() => {
    const socket = getPeaceNetSocket();
    if (!socket) return;

    if (!adminUserId) {
      void syncPeaceNetSocketAuth(false, { connectWhenAnonymous: false });
      return;
    }

    const onSessionRevoked = (payload: SocketRevocationPayload) => {
      socket.auth = {};
      handleForcedSessionEnd(
        payload?.reason || 'Your backend session was revoked. Please sign in again.',
        'SESSION_REVOKED'
      );
    };

    const onConnectError = (err: Error & { data?: { code?: string } }) => {
      const code = err?.data?.code;
      if (
        code &&
        ['SESSION_REVOKED', 'SESSION_IDLE_EXPIRED', 'SESSION_ABSOLUTE_EXPIRED'].includes(code)
      ) {
        socket.auth = {};
        handleForcedSessionEnd(
          err.message || 'Your backend session expired. Please sign in again.',
          code === 'SESSION_REVOKED' ? 'SESSION_REVOKED' : 'SESSION_EXPIRED'
        );
      }
    };

    socket.on('session:revoked', onSessionRevoked);
    socket.on('connect_error', onConnectError);
    void syncPeaceNetSocketAuth(true);

    return () => {
      socket.off('session:revoked', onSessionRevoked);
      socket.off('connect_error', onConnectError);
    };
  }, [adminUserId, handleForcedSessionEnd]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileNavOpen]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const res = await adminLogin(email.trim(), password);
      setUser(res.user);
      setSessionMeta(res.sessionMeta ?? null);
      setPassword('');
      broadcastSessionEvent('LOGIN');
      const resolved = fallbackAccessFromUser(res.user);
      if (!resolved.hasAccess) {
        setAuthError(
          resolved.isExpired
            ? `Your temporary backend pass expired on ${resolved.expiresAt}. Contact a Secretariat Administrator to renew it.`
            : `Signed in as "${resolved.categoryLabel}". This role requires an active temporary pass to enter /admin.`
        );
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await adminLogout();
    } catch {
      // Clear local state regardless of network hiccup
    } finally {
      setUser(null);
      setSessionMeta(null);
      setEmail('');
      setPassword('');
      setAuthError(null);
      purgeClientSensitiveCaches();
      broadcastSessionEvent('LOGOUT', 'Signed out in another tab.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] flex items-center justify-center p-6">
        <div role="status" aria-live="polite" className="text-sm font-mono text-[var(--ink-muted)]">
          Verifying PeaceNet Backend Console access…
        </div>
      </div>
    );
  }

  const effectiveAccess = user ? fallbackAccessFromUser(user) : null;

  // Unauthenticated OR Authenticated without active backend privileges (or expired temporary pass)
  if (!user || !effectiveAccess?.hasAccess) {
    const isBlockedSignedIn = Boolean(user && !effectiveAccess?.hasAccess);
    const isExpired = Boolean(effectiveAccess?.isExpired);

    return (
      <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] flex flex-col">
        <a
          href="#admin-auth-main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-[var(--accent)] focus:text-[var(--accent-ink)] text-sm font-medium"
        >
          Skip to backend sign-in
        </a>

        <header className="border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-md bg-[var(--slate-accent)] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--ink)] truncate">
                PeaceNet Kenya · Backend Console
              </div>
              <div className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                Role-Scoped Administration Area
              </div>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Everyday PeaceNet App</span>
          </Link>
        </header>

        <main
          id="admin-auth-main"
          className="flex-1 px-4 sm:px-6 py-8 sm:py-12 max-w-4xl w-full mx-auto space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Surface className="lg:col-span-5 p-6 space-y-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono font-semibold bg-[var(--sage-soft)] text-[var(--accent)]">
                  {isBlockedSignedIn ? (
                    <>
                      <ShieldAlert className="w-3.5 h-3.5 text-[var(--ochre)]" aria-hidden="true" />
                      <span>{isExpired ? 'TEMPORARY ACCESS EXPIRED' : 'NO ACTIVE BACKEND PASS'}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>BACKEND SIGN-IN</span>
                    </>
                  )}
                </div>
                <h1 className="text-2xl font-semibold text-[var(--ink)]">
                  {isBlockedSignedIn
                    ? isExpired
                      ? 'Temporary Access Expired'
                      : 'Restricted Backend Area'
                    : 'Sign In to Backend'}
                </h1>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                  {isBlockedSignedIn
                    ? isExpired
                      ? `Your temporary backend pass for ${user?.email} expired on ${effectiveAccess?.expiresAt?.slice(0, 16).replace('T', ' ')} UTC. Ask a Secretariat Administrator to renew it.`
                      : `Signed in as ${user?.email} (${effectiveAccess?.categoryLabel}). This account currently has everyday public access only.`
                    : 'Sign in with your PeaceNet account to open your personalized backend workspace template and active privileges.'}
                </p>
              </div>

              {isBlockedSignedIn ? (
                <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[var(--border)]">
                  <Link
                    href="/"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Public App</span>
                  </Link>
                  <Button variant="secondary" onClick={() => void handleLogout()}>
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="admin-email"
                      className="block text-xs font-medium text-[var(--ink)] mb-1"
                    >
                      PeaceNet Account Email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@peacenetkenya.org"
                      className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-medium text-[var(--ink)] mb-1"
                    >
                      Password
                    </label>
                    <input
                      id="admin-password"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                    />
                  </div>

                  {authError && (
                    <div
                      role="alert"
                      className="p-3 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/40 text-xs text-[var(--ochre)]"
                    >
                      {authError}
                    </div>
                  )}

                  <Button type="submit" disabled={submitting} className="w-full">
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>{submitting ? 'Verifying…' : 'Open My Backend Workspace'}</span>
                  </Button>
                </form>
              )}
            </Surface>

            {/* Unambiguous Role Definition Reference Right on Entry Gate */}
            <Surface className="lg:col-span-7 p-6 space-y-4">
              <div className="pb-3 border-b border-[var(--border)]">
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  Backend Access Categories &amp; Privilege Boundaries
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Each signed-in user receives a tailored minimalist entry template matching their exact permanent, limited, or temporary backend rights.
                </p>
              </div>
              <div className="space-y-2.5">
                {(
                  ['admin', 'policy_researcher', 'cso_partner', 'field_monitor', 'public_visitor'] as const
                ).map((roleKey) => {
                  const meta = BACKEND_ROLE_TEMPLATES[roleKey];
                  return (
                    <div
                      key={roleKey}
                      className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink)]">
                          {meta.categoryLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                            roleKey === 'admin'
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                              : roleKey === 'public_visitor'
                                ? 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                                : 'bg-[var(--sage-soft)] text-[var(--accent)]'
                          }`}
                        >
                          {meta.tierBadge}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        {meta.summary}
                      </p>
                    </div>
                  );
                })}
              </div>
            </Surface>
          </div>
        </main>
      </div>
    );
  }

  const hasScope = (scope: BackendScope) => effectiveAccess.scopes.includes(scope);

  const visibleNavItems = ADMIN_NAV_ITEMS.filter(
    (item) =>
      !item.requiredScopes || item.requiredScopes.some((scope) => effectiveAccess.scopes.includes(scope))
  );

  const activeItem =
    ADMIN_NAV_ITEMS.find((item) =>
      item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href)
    ) ?? ADMIN_NAV_ITEMS[0];

  const isRouteAllowed =
    !activeItem.requiredScopes ||
    activeItem.requiredScopes.some((scope) => effectiveAccess.scopes.includes(scope));

  const tierLabel =
    effectiveAccess.tier === 'full'
      ? 'Full Backend Access'
      : effectiveAccess.isTemporary
        ? `Temporary · ${formatRemainingTime(effectiveAccess.expiresAt)}`
        : 'Limited Backend Access';

  const renderNav = () => (
    <div className="flex flex-col h-full justify-between p-4 gap-5 overflow-y-auto">
      <div className="space-y-5">
        <div className="pb-4 border-b border-[var(--border)] space-y-2.5">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-md bg-[var(--slate-accent)] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-sm text-[var(--ink)] leading-tight truncate">
                PeaceNet Backend
              </div>
              <div className="text-[11px] font-mono text-[var(--accent)] truncate">
                {effectiveAccess.categoryLabel}
              </div>
            </div>
          </div>
          <Link
            href="/"
            className="w-full inline-flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Back to Everyday App</span>
          </Link>
        </div>

        <nav aria-label="Backend administration navigation" className="space-y-1.5">
          <div className="px-2.5 text-[11px] font-mono uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
            Authorized Areas ({visibleNavItems.length})
          </div>
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-start gap-2.5 px-3 py-2.5 rounded-md transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-tight truncate">{item.label}</div>
                  <div
                    className={`text-[11px] leading-snug mt-0.5 ${
                      isActive ? 'opacity-85' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {item.description}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-[var(--border)] space-y-2.5">
        <button
          type="button"
          onClick={() => setHighContrast((prev) => !prev)}
          aria-pressed={highContrast}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md border cursor-pointer min-h-[40px] ${
            highContrast
              ? 'bg-[var(--ink)] text-[var(--surface)] border-[var(--ink)]'
              : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
          }`}
        >
          <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{highContrast ? 'High Contrast: On' : 'High Contrast Mode'}</span>
        </button>

        <div className="p-2.5 rounded-md bg-[var(--canvas)] border border-[var(--border)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--ink)] truncate">
              {user.displayName || user.email}
            </div>
            <div className="text-[11px] font-mono text-[var(--accent)] truncate">
              {effectiveAccess.tier.toUpperCase()} · {user.county}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label="Sign out of Backend Console"
            className="p-2 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AdminSessionContext.Provider
      value={{
        user,
        backendAccess: effectiveAccess,
        sessionMeta,
        hasScope,
        notify,
        refreshSession,
      }}
    >
      <div className="min-h-screen flex bg-[var(--canvas)] text-[var(--ink)]">
        <a
          href="#admin-main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-[var(--accent)] focus:text-[var(--accent-ink)] text-sm font-medium"
        >
          Skip to backend console content
        </a>

        {/* Desktop Admin Sidebar */}
        <aside className="hidden lg:block w-[280px] shrink-0 border-r border-[var(--border)] bg-[var(--surface)] sticky top-0 h-screen">
          {renderNav()}
        </aside>

        {/* Mobile Admin Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/50"
              aria-hidden="true"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Backend navigation drawer"
              className="relative w-[290px] max-w-[85vw] bg-[var(--surface)] border-r border-[var(--border)] h-full flex flex-col z-10"
            >
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border)]">
                <span className="text-xs font-mono font-semibold text-[var(--accent)]">
                  BACKEND NAVIGATION
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close backend menu"
                  className="p-2 rounded-md text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{renderNav()}</div>
            </aside>
          </div>
        )}

        {/* Admin Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-30 bg-[var(--surface)]/95 backdrop-blur-sm border-b border-[var(--border)] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open backend navigation"
                className="lg:hidden p-2 -ml-1.5 rounded-md text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-semibold text-[var(--ink)] truncate">
                  {activeItem.label}
                </div>
                <div className="text-[11px] font-mono text-[var(--ink-muted)] truncate hidden sm:block">
                  {effectiveAccess.categoryLabel} · {pathname}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono font-semibold ${
                  effectiveAccess.isTemporary
                    ? 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                    : 'bg-[var(--sage-soft)] text-[var(--accent)]'
                }`}
              >
                {effectiveAccess.isTemporary ? (
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{tierLabel}</span>
                <span className="sm:hidden">{effectiveAccess.tier.toUpperCase()}</span>
              </span>
            </div>
          </header>

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-2.5 rounded-md bg-[var(--sage-soft)] border border-[var(--accent)]/30 text-xs font-medium text-[var(--ink)] flex items-center justify-between gap-3"
            >
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss status message"
                className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <main
            id="admin-main-content"
            className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1200px] w-full mx-auto"
          >
            {isRouteAllowed ? (
              children
            ) : (
              <Surface className="max-w-lg mx-auto p-6 space-y-4">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--ochre)]">
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  <span>OUTSIDE YOUR BACKEND PRIVILEGES</span>
                </div>
                <h1 className="text-xl font-semibold text-[var(--ink)]">
                  This backend section is not included in your active access tier
                </h1>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                  You are signed in as <strong>{effectiveAccess.categoryLabel}</strong> (
                  {effectiveAccess.tier} access). Return to your personalized role workspace to view
                  your granted pages and scopes.
                </p>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Return to My Role Workspace</span>
                </Link>
              </Surface>
            )}
          </main>
        </div>
      </div>
    </AdminSessionContext.Provider>
  );
}
