'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  Contrast,
  FileSearch,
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
import type { AuthUser } from '@/lib/api-client';
import { adminLogin, adminLogout, fetchCurrentSession } from '@/lib/admin-api';
import { Button, Surface } from '@/components/ui/primitives';

interface AdminSessionContextValue {
  user: AuthUser;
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
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    href: '/admin',
    label: 'Backend Overview',
    description: 'Runtime health, collection metrics & change map',
    icon: Activity,
  },
  {
    href: '/admin/users',
    label: 'Users & Access Control',
    description: 'Manage accounts, RBAC roles & admin permissions',
    icon: Users,
  },
  {
    href: '/admin/operations',
    label: 'Operations & Moderation',
    description: 'Moderate signals, verify alerts & certify partners',
    icon: Sliders,
  },
  {
    href: '/admin/audit',
    label: 'Audit Trail & System',
    description: 'Immutable logs, CSV export & server configuration',
    icon: FileSearch,
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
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

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetchCurrentSession();
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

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
      setPassword('');
      if (res.user.role !== 'admin') {
        setAuthError(
          `Signed in as "${res.user.role}", which is an everyday app role. A Secretariat Admin account is required for /admin.`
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
      setEmail('');
      setPassword('');
      setAuthError(null);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] flex items-center justify-center p-6">
        <div role="status" aria-live="polite" className="text-sm font-mono text-[var(--ink-muted)]">
          Verifying PeaceNet Backend Admin session…
        </div>
      </div>
    );
  }

  // Gate 1: Unauthenticated OR Gate 2: Everyday user (non-admin)
  if (!user || user.role !== 'admin') {
    const isEverydayUser = Boolean(user && user.role !== 'admin');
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
                Isolated Administration Area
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
          className="flex-1 flex items-center justify-center p-4 sm:p-6"
        >
          <Surface className="w-full max-w-md p-6 space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono font-semibold bg-[var(--sage-soft)] text-[var(--accent)]">
                {isEverydayUser ? (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5 text-[var(--ochre)]" aria-hidden="true" />
                    <span>ROLE ISOLATION ENFORCED</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ADMIN AUTHENTICATION REQUIRED</span>
                  </>
                )}
              </div>
              <h1 className="text-2xl font-semibold text-[var(--ink)]">
                {isEverydayUser ? 'Restricted Backend Area' : 'Backend Console Sign In'}
              </h1>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                {isEverydayUser
                  ? `You are currently signed in as ${user?.email} (${user?.role}). Everyday app users cannot access backend administration pages or /api/admin/* endpoints.`
                  : 'This isolated area is strictly reserved for PeaceNet Kenya Secretariat Administrators managing user roles, operational moderation, and system audit logs.'}
              </p>
            </div>

            {isEverydayUser ? (
              <div className="space-y-3 pt-2 border-t border-[var(--border)]">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Link
                    href="/"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Return to Public App</span>
                  </Link>
                  <Button variant="secondary" onClick={() => void handleLogout()}>
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-medium text-[var(--ink)] mb-1"
                  >
                    Secretariat Admin Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@peacenetkenya.org"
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
                  <span>{submitting ? 'Verifying…' : 'Sign In to Backend Console'}</span>
                </Button>
              </form>
            )}
          </Surface>
        </main>
      </div>
    );
  }

  const activeItem =
    ADMIN_NAV_ITEMS.find((item) =>
      item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href)
    ) ?? ADMIN_NAV_ITEMS[0];

  const renderNav = () => (
    <div className="flex flex-col h-full justify-between p-4 gap-5 overflow-y-auto">
      <div className="space-y-5">
        <div className="pb-4 border-b border-[var(--border)] space-y-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-md bg-[var(--slate-accent)] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-sm text-[var(--ink)] leading-tight truncate">
                PeaceNet Backend
              </div>
              <div className="text-[11px] font-mono text-[var(--accent)] truncate">
                Isolated Admin Console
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
            Backend Areas
          </div>
          {ADMIN_NAV_ITEMS.map((item) => {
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
              Role: {user.role}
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
    <AdminSessionContext.Provider value={{ user, notify, refreshSession }}>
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
                  PeaceNet Kenya Isolated Backend · {pathname}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono font-semibold bg-[var(--sage-soft)] text-[var(--accent)]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Admin Isolated</span>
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
            className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1280px] w-full mx-auto"
          >
            {children}
          </main>
        </div>
      </div>
    </AdminSessionContext.Provider>
  );
}
