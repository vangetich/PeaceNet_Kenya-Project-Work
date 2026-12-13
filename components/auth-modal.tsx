'use client';

import React, { useEffect, useState } from 'react';
import { Lock, LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import { ALL_47_KENYA_COUNTIES } from '@/lib/kenya-counties-47';
import type { LanguageCode, UserRole } from '@/lib/types';
import { Button } from './ui/primitives';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    county: string;
    languagePref: LanguageCode;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const DEMO_ACCOUNTS: Array<{ label: string; email: string; role: string }> = [
  { label: 'Field Monitor (Baringo)', email: 'monitor@peacenetkenya.org', role: 'field_monitor' },
  { label: 'CSO Partner (Nakuru)', email: 'partner@peacenetkenya.org', role: 'cso_partner' },
  { label: 'Policy Researcher (Nairobi)', email: 'researcher@peacenetkenya.org', role: 'policy_researcher' },
  { label: 'Secretariat Admin', email: 'admin@peacenetkenya.org', role: 'admin' },
];

export function AuthModal({
  open,
  onClose,
  language,
  onLogin,
  onRegister,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('field_monitor');
  const [county, setCounty] = useState('Nairobi');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const isSw = language === 'sw';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result =
        mode === 'login'
          ? await onLogin(email.trim(), password)
          : await onRegister({
              name: name.trim(),
              email: email.trim(),
              password,
              role,
              county,
              languagePref: language,
            });
      if (result.ok) {
        setPassword('');
        onClose();
      } else {
        setError(result.error || 'Authentication failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 bg-black/55 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="peacenet-auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md my-auto max-h-[90dvh] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] bg-[var(--canvas)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="peacenet-auth-modal-title" className="text-base font-semibold text-[var(--ink)]">
              {mode === 'login'
                ? isSw
                  ? 'Ingia kwenye PeaceNet Kenya'
                  : 'Sign In to PeaceNet Kenya'
                : isSw
                  ? 'Sajili Akaunti ya PeaceNet'
                  : 'Create PeaceNet Account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--surface-muted)]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                mode === 'login'
                  ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {isSw ? 'Ingia (Sign In)' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                mode === 'register'
                  ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {isSw ? 'Jisajili (Register)' : 'Register'}
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
                {isSw ? 'Jina Kamili' : 'Full Name'}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Amina Hassan"
                className="w-full px-3 py-2 text-sm rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
              {isSw ? 'Barua Pepe (Email)' : 'Email Address'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="monitor@peacenetkenya.org"
              className="w-full px-3 py-2 text-sm rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
              {isSw ? 'Nenosiri (Password)' : 'Password'}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3 py-2 text-sm rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)]"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
                  {isSw ? 'Jukumu (Role)' : 'Role'}
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-2.5 py-2 text-xs rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)]"
                >
                  <option value="field_monitor">Field Monitor</option>
                  <option value="cso_partner">CSO / Inter-Faith Partner</option>
                  <option value="policy_researcher">Policy Researcher</option>
                  <option value="public_visitor">Public Visitor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--ink-muted)] mb-1">
                  {isSw ? 'Kaunti (County)' : 'County'}
                </label>
                <select
                  value={county}
                  onChange={(e) => setCounty(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)]"
                >
                  {ALL_47_KENYA_COUNTIES.map((c) => (
                    <option key={c.code} value={c.county}>
                      {c.county}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full justify-center"
            disabled={submitting}
          >
            {mode === 'login' ? (
              <LogIn className="w-4 h-4" aria-hidden="true" />
            ) : (
              <UserPlus className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? isSw
                  ? 'Inathibitisha...'
                  : 'Authenticating...'
                : mode === 'login'
                  ? isSw
                    ? 'Ingia (JWT Session)'
                    : 'Sign In (JWT HttpOnly Session)'
                  : isSw
                    ? 'Fungua Akaunti'
                    : 'Create Account'}
            </span>
          </Button>

          {mode === 'login' && (
            <div className="pt-3 border-t border-[var(--border)] space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                <Lock className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Seeded MongoDB Demo Accounts (Password: PeaceNet2026!)</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => {
                      setEmail(acct.email);
                      setPassword('PeaceNet2026!');
                      setError(null);
                    }}
                    className="text-left px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)] text-[11px] text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    <div className="font-medium truncate">{acct.label}</div>
                    <div className="text-[10px] text-[var(--ink-muted)] truncate">{acct.email}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
