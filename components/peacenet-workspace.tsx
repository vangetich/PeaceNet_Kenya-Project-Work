'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronDown,
  Contrast,
  Database,
  GitMerge,
  Globe,
  Handshake,
  HardDrive,
  Home,
  Lock,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Mic,
  Plus,
  Radio,
  RefreshCw,
  Scale,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
  X,
  ZapOff,
} from 'lucide-react';
import { computeNationalPeacePulse } from '@/lib/collision-engine';
import { TRANSLATIONS } from '@/lib/i18n';
import { PEACENET_SOCIAL_CHANNELS } from '@/lib/institutional-data';
import {
  nerveAlertToFieldReport,
  SEED_NERVE_CENTRE_ALERTS,
  type NerveCollisionPackage,
} from '@/lib/nerve-centre';
import { canPerformAction, getRoleNavigation, INSTITUTIONAL_SECTIONS } from '@/lib/rbac';
import { computeSocialImpactOverview } from '@/lib/social-impact';
import { formatNumber } from '@/lib/utils';
import type { UserRole, WorkspaceSection } from '@/lib/types';
import { usePeaceNet } from './peacenet-provider';
import { AuthModal } from './auth-modal';
import { Button, MetricCell, Surface } from './ui/primitives';
import { FloatingNetworkSyncWidget, OfflineBanner, PWAInstallButton } from './pwa-controls';
import dynamic from 'next/dynamic';
import { KenyaPeaceMap } from './kenya-peace-map';
import { CollisionEnginePanel } from './collision-engine-panel';

const PanelLoadingFallback = () => (
  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-muted)]">
    Loading PeaceNet Kenya module…
  </div>
);

const NerveCentrePanel = dynamic(
  () => import('./nerve-centre-panel').then((m) => m.NerveCentrePanel),
  { loading: PanelLoadingFallback },
);
const PartnershipHubPanel = dynamic(
  () => import('./partnership-hub-panel').then((m) => m.PartnershipHubPanel),
  { loading: PanelLoadingFallback },
);
const FieldReportModal = dynamic(
  () => import('./field-reports-panel').then((m) => m.FieldReportModal),
  { ssr: false },
);
const FieldReportsPanel = dynamic(
  () => import('./field-reports-panel').then((m) => m.FieldReportsPanel),
  { loading: PanelLoadingFallback },
);
const PolicyAssistantPanel = dynamic(
  () => import('./policy-assistant-panel').then((m) => m.PolicyAssistantPanel),
  { loading: PanelLoadingFallback },
);
const OfflineSyncManager = dynamic(
  () => import('./offline-sync-manager').then((m) => m.OfflineSyncManager),
  { loading: PanelLoadingFallback },
);
const PeaceNetHomePage = dynamic(
  () => import('./institutional-pages').then((m) => m.PeaceNetHomePage),
  { loading: PanelLoadingFallback },
);
const PeaceNetAboutPage = dynamic(
  () => import('./institutional-pages').then((m) => m.PeaceNetAboutPage),
  { loading: PanelLoadingFallback },
);
const PeaceNetTeamPage = dynamic(
  () => import('./institutional-pages').then((m) => m.PeaceNetTeamPage),
  { loading: PanelLoadingFallback },
);
const PeaceNetSocialsPage = dynamic(
  () => import('./institutional-pages').then((m) => m.PeaceNetSocialsPage),
  { loading: PanelLoadingFallback },
);
const ArchitectureSchemaPanel = dynamic(
  () => import('./secondary-modules').then((m) => m.ArchitectureSchemaPanel),
  { loading: PanelLoadingFallback },
);
const CoalitionsPanel = dynamic(
  () => import('./secondary-modules').then((m) => m.CoalitionsPanel),
  { loading: PanelLoadingFallback },
);
const InclusiveForumsPanel = dynamic(
  () => import('./secondary-modules').then((m) => m.InclusiveForumsPanel),
  { loading: PanelLoadingFallback },
);
const SocialImpactDashboard = dynamic(
  () => import('./social-impact-dashboard').then((m) => m.SocialImpactDashboard),
  { loading: PanelLoadingFallback },
);
const SmsEarlyWarningModal = dynamic(
  () => import('./sms-early-warning-modal').then((m) => m.SmsEarlyWarningModal),
  { ssr: false },
);
const GovernanceDialoguePanel = dynamic(
  () => import('./governance-dialogue-panel').then((m) => m.GovernanceDialoguePanel),
  { loading: PanelLoadingFallback },
);

const SECTION_ICONS: Record<WorkspaceSection, React.ComponentType<{ className?: string }>> = {
  home: Home,
  about: BookOpen,
  team: Users,
  socials: Share2,
  dashboard: Activity,
  nerve_centre: ShieldCheck,
  partnership_hub: Handshake,
  governance: Scale,
  collisions: GitMerge,
  field_reports: Radio,
  peace_map: MapIcon,
  coalitions: Handshake,
  forums: MessageSquare,
  metrics: BarChart3,
  policy_assistant: Sparkles,
  offline_sync: HardDrive,
  schema: Database,
};

const ALL_ROLES: UserRole[] = [
  'field_monitor',
  'cso_partner',
  'policy_researcher',
  'public_visitor',
];

export function PeaceNetWorkspace({
  initialSection = 'dashboard',
}: {
  initialSection?: WorkspaceSection;
} = {}) {
  const {
    user,
    authModalOpen,
    setAuthModalOpen,
    backendStatus,
    role,
    canSwitchWorkspaceRole,
    setRole,
    language,
    setLanguage,
    highContrast,
    setHighContrast,
    lowBandwidth,
    setLowBandwidth,
    simulatedOffline,
    setSimulatedOffline,
    isOnline,
    selectedRegion,
    setSelectedRegion,
    selectedCounty,
    setSelectedCounty,
    organizations,
    reports,
    events,
    projects,
    forums,
    metrics,
    collisions,
    collaborationTasks,
    lastAnalysisResult,
    policyMessages,
    appendPolicyMessage,
    clearPolicyMessages,
    offlineQueue,
    audioClips,
    pendingSyncCount,
    syncStats,
    lastNotice,
    clearNotice,
    notifyUser,
    recordAuditEvent,
    handleEmailSignIn,
    handleRegister,
    handleGoogleSignIn,
    handleSignOut,
    submitFieldReport,
    submitVoiceIncidentLog,
    updateReportStatus,
    runBackendCollisionAnalysis,
    activateCollision,
    advanceTaskStatus,
    toggleTaskChecklistItem,
    addForumVoice,
    syncOfflineQueue,
    cacheAllOfflineRecords,
  } = usePeaceNet();

  const t = TRANSLATIONS[language];
  const allowedNav = useMemo(() => getRoleNavigation(role), [role]);
  const operationalNav = useMemo(
    () => allowedNav.filter((section) => !INSTITUTIONAL_SECTIONS.includes(section)),
    [allowedNav]
  );
  const [selectedSection, setSelectedSection] = useState<WorkspaceSection>(initialSection);
  const activeSection: WorkspaceSection = allowedNav.includes(selectedSection)
    ? selectedSection
    : 'dashboard';
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [smsModalOpen, setSmsModalOpen] = useState(false);
  const [topPeaceOpsOpen, setTopPeaceOpsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const topDropdownRef = useRef<HTMLDivElement | null>(null);

  const sectionRouteMap = useMemo<Partial<Record<WorkspaceSection, string>>>(
    () => ({
      dashboard: '/',
      home: '/home',
      about: '/about',
      team: '/team',
      socials: '/socials',
      nerve_centre: '/nerve-centre',
      partnership_hub: '/partnerships',
      governance: '/governance',
      metrics: '/impact',
    }),
    []
  );

  // Sync browser Back/Forward navigation with active workspace section
  useEffect(() => {
    const pathToSection: Record<string, WorkspaceSection> = {
      '/': 'dashboard',
      '/home': 'home',
      '/about': 'about',
      '/team': 'team',
      '/socials': 'socials',
      '/nerve-centre': 'nerve_centre',
      '/partnerships': 'partnership_hub',
      '/governance': 'governance',
      '/impact': 'metrics',
    };
    const handlePopState = () => {
      const next = pathToSection[window.location.pathname];
      if (next) setSelectedSection(next);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Close mobile drawer on Escape and prevent background scroll while open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!topPeaceOpsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (topDropdownRef.current && !topDropdownRef.current.contains(e.target as Node)) {
        setTopPeaceOpsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTopPeaceOpsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [topPeaceOpsOpen]);

  const pulse = useMemo(
    () => computeNationalPeacePulse(reports, events, projects, collisions, metrics),
    [collisions, events, metrics, projects, reports]
  );

  const homeImpactOverview = useMemo(
    () =>
      computeSocialImpactOverview({
        reports,
        events,
        organizations,
        projects,
        forums,
        metrics,
        collisions,
        collaborationTasks,
      }),
    [collaborationTasks, collisions, events, forums, metrics, organizations, projects, reports]
  );

  const canLogSignal = canPerformAction(role, 'submit_field_report');
  const canExport = canPerformAction(role, 'export_research_data');

  const syncUrlForSection = (section: WorkspaceSection) => {
    if (typeof window === 'undefined') return;
    const targetPath = sectionRouteMap[section];
    if (targetPath && window.location.pathname !== targetPath) {
      window.history.pushState({ section }, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectSection = (section: WorkspaceSection) => {
    setSelectedSection(section);
    setMobileMenuOpen(false);
    syncUrlForSection(section);
  };

  const handleOnboardRole = (
    targetRole: UserRole,
    targetSection: WorkspaceSection,
    notice: string
  ) => {
    if (canSwitchWorkspaceRole) {
      setRole(targetRole);
    }
    setSelectedSection(targetSection);
    setMobileMenuOpen(false);
    syncUrlForSection(targetSection);
    notifyUser(
      canSwitchWorkspaceRole
        ? notice
        : `Opened ${t.nav[targetSection]}. Your workspace role remains locked to your signed-in account (${user?.role.replace('_', ' ')}).`
    );
  };

  const handleMobilizeNerveCollision = async (pkg: NerveCollisionPackage) => {
    const mapped = nerveAlertToFieldReport(pkg.alert);
    const created = await submitFieldReport({
      title: mapped.title,
      summary: mapped.summary,
      county: mapped.county,
      subCounty: mapped.subCounty,
      lat: mapped.lat,
      lng: mapped.lng,
      category: mapped.category,
      priority: mapped.priority,
      channel: mapped.channel,
    });
    await runBackendCollisionAnalysis(created);
    notifyUser(
      `Peace mobilized for ${pkg.alert.county} (${pkg.alert.constituency}): ${pkg.emergentTasks.length} collaborative de-escalation tasks dispatched to ${pkg.nearbyCbos[0]?.org.name ?? 'county partners'}.`
    );
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between p-4 gap-5 overflow-y-auto">
      <div className="space-y-5">
        {/* Brand Identity inside Sidebar */}
        <div className="pb-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <Image
              src="/icon.svg"
              alt=""
              aria-hidden="true"
              width={32}
              height={32}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-md shrink-0"
            />
            <div className="min-w-0">
              <div className="font-semibold text-base text-[var(--ink)] leading-tight truncate">
                {t.brandName}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                {t.brandSubtitle}
              </div>
            </div>
          </div>
        </div>

        {/* Tailored Navigation */}
        <nav aria-label="PeaceNet primary navigation" className="space-y-4">
          <div className="space-y-1">
            {INSTITUTIONAL_SECTIONS.map((section) => {
              const Icon = SECTION_ICONS[section];
              const isActive = activeSection === section;
              return (
                <button
                  key={section}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelectSection(section)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer text-left min-h-[38px] ${
                    isActive
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.nav[section]}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1 pt-3 border-t border-[var(--border)]">
            <div className="px-3 text-[18px] leading-snug font-bold text-[var(--ink)]">
              {language === 'sw' ? 'Kituo cha Operesheni' : 'Peace Operations'}
            </div>

            {/* Highlighted & Expanded Field Monitor Role Section directly below Peace Operations and before Peace Observatory */}
            <div
              data-testid="workspace-role-section"
              className={`mx-1 my-2 rounded-lg border p-3 space-y-2.5 transition-colors ${
                role === 'field_monitor'
                  ? 'bg-[var(--sage-soft)]/70 border-[var(--accent)]/40'
                  : 'bg-[var(--canvas)] border-[var(--border)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="role-selector"
                  className="text-xs font-semibold text-[var(--ink)]"
                >
                  {t.roleLabel}
                </label>
                {!canSwitchWorkspaceRole ? (
                  <span
                    data-testid="role-locked-badge"
                    className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-[var(--accent)]"
                  >
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    <span>Account Locked</span>
                  </span>
                ) : user?.role === 'admin' ? (
                  <span className="text-[10px] font-mono font-medium text-[var(--accent)]">
                    Admin Preview
                  </span>
                ) : (
                  <span className="text-[10px] font-mono font-medium text-[var(--ink-muted)]">
                    Demo Preview
                  </span>
                )}
              </div>

              <select
                id="role-selector"
                value={role}
                disabled={!canSwitchWorkspaceRole}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-sm font-medium rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t.roles[r].name}
                  </option>
                ))}
              </select>

              <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                {t.roles[role].focus}
              </p>

              {role === 'field_monitor' && (
                <div
                  data-testid="field-monitor-quick-actions"
                  className="pt-2 border-t border-[var(--accent)]/20 space-y-1.5"
                >
                  <button
                    type="button"
                    data-testid="sidebar-sms-modal-btn"
                    onClick={() => {
                      setSmsModalOpen(true);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer text-left"
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {language === 'sw' ? 'Tuma Tahadhari ya SMS' : 'Simulate SMS Alert'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="sidebar-offline-triage-link"
                    onClick={() => handleSelectSection('field_reports')}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Radio className="w-3.5 h-3.5 text-[var(--ochre)] shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {language === 'sw' ? 'Ukaguzi Nje ya Mtandao' : 'Offline Alert Triage'}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="sidebar-offline-sync-link"
                    onClick={() => handleSelectSection('offline_sync')}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <HardDrive className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {language === 'sw' ? 'Foleni ya IndexedDB' : 'Offline Sync Queue'}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[var(--ink-muted)] shrink-0">
                      {pendingSyncCount}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {operationalNav.map((section) => {
              const Icon = SECTION_ICONS[section];
              const isActive = activeSection === section;
              return (
                <button
                  key={section}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelectSection(section)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer text-left min-h-[38px] ${
                    isActive
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.nav[section]}</span>
                  </span>
                  {section === 'offline_sync' && pendingSyncCount > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--ochre-soft)] text-[var(--ochre)]'
                      }`}
                    >
                      {pendingSyncCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Accessibility, Bilingual, Offline Drill, PWA & Auth Controls */}
      <div className="pt-4 border-t border-[var(--border)] space-y-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'sw' : 'en')}
            aria-label={`${t.accessibility.language}: ${language === 'en' ? 'Switch to Kiswahili' : 'Switch to English'}`}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer min-h-[38px]"
          >
            <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{language === 'en' ? 'Kiswahili' : 'English'}</span>
          </button>

          <button
            type="button"
            aria-pressed={highContrast}
            onClick={() => setHighContrast(!highContrast)}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border cursor-pointer min-h-[38px] ${
              highContrast
                ? 'bg-[var(--ink)] text-[var(--surface)] border-[var(--ink)]'
                : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            <Contrast className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.accessibility.highContrast}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth(!lowBandwidth)}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border cursor-pointer min-h-[38px] ${
              lowBandwidth
                ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            <ZapOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.accessibility.lowBandwidth}</span>
          </button>

          <button
            type="button"
            aria-pressed={simulatedOffline}
            onClick={() => setSimulatedOffline(!simulatedOffline)}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border cursor-pointer min-h-[38px] ${
              simulatedOffline
                ? 'bg-[var(--ochre)] text-white border-[var(--ochre)]'
                : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            {simulatedOffline ? (
              <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Wifi className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{t.accessibility.simulateOffline}</span>
          </button>
        </div>

        <PWAInstallButton language={language} />

        {user ? (
          <div className="pt-2 border-t border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-medium text-[var(--ink)] truncate">
                  {user.displayName || user.email}
                </div>
                <div className="text-[11px] text-[var(--accent)] truncate">
                  {backendStatus === 'connected' ? 'MongoDB Atlas · JWT' : t.accessibility.cloudConnected}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label={t.accessibility.signOut}
                className="p-2 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {(user.role === 'admin' || user.backendAccess?.hasAccess) && (
              <Link
                href="/admin"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[var(--slate-accent)] text-white hover:opacity-95 transition-opacity"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {user.role === 'admin'
                    ? 'Backend Console · Full'
                    : user.backendAccess?.isTemporary
                      ? 'Backend Pass · Temp'
                      : 'Backend Workspace'}
                </span>
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] px-1 text-[var(--ink-muted)]">
              <span>MERN Backend</span>
              <span
                className={
                  backendStatus === 'connected'
                    ? 'text-[var(--accent)] font-medium'
                    : 'text-[var(--ochre)] font-medium'
                }
              >
                {backendStatus === 'connected' ? 'MongoDB Live' : 'Offline Cache'}
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="w-full justify-start"
              onClick={() => void handleGoogleSignIn()}
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.accessibility.signIn}</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--canvas)] text-[var(--ink)]">
      {/* Screen-reader first skip link */}
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-[var(--accent)] focus:text-[var(--accent-ink)] focus:text-sm focus:font-medium"
      >
        {t.skipToContent}
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[272px] shrink-0 border-r border-[var(--border)] bg-[var(--surface)] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="relative w-[290px] max-w-[85vw] bg-[var(--surface)] border-r border-[var(--border)] h-full flex flex-col z-10"
          >
            <div className="flex items-center justify-end p-2 border-b border-[var(--border)]">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-2 rounded-md text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderSidebarContent()}</div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Workspace Top Bar */}
        <header className="sticky top-0 z-30 bg-[var(--surface)]/95 backdrop-blur-sm border-b border-[var(--border)] px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Mobile Menu + Active Section Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1.5 rounded-md text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="text-sm sm:text-base font-semibold text-[var(--ink)] whitespace-nowrap truncate">
              {t.nav[activeSection]}
            </span>
          </div>

          {/* Zone 2: Clean Institutional Page Links + Peace Operations Dropdown */}
          <nav
            aria-label="PeaceNet institutional pages"
            className="hidden md:flex items-center gap-3 lg:gap-4 xl:gap-5 text-sm font-medium"
          >
            {INSTITUTIONAL_SECTIONS.map((section) => {
              const isCurrent = activeSection === section;
              return (
                <button
                  key={section}
                  type="button"
                  onClick={() => handleSelectSection(section)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors py-1 ${
                    isCurrent
                      ? 'text-[var(--accent)] underline underline-offset-4 decoration-2'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:underline underline-offset-4'
                  }`}
                >
                  {t.nav[section]}
                </button>
              );
            })}

            {/* Top Navigation Peace Operations Dropdown */}
            <div className="relative" ref={topDropdownRef}>
              <button
                type="button"
                data-testid="top-peace-ops-trigger"
                aria-expanded={topPeaceOpsOpen}
                aria-haspopup="true"
                onClick={() => setTopPeaceOpsOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors py-1 ${
                  topPeaceOpsOpen
                    ? 'text-[var(--accent)] underline underline-offset-4 decoration-2'
                    : 'text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4'
                }`}
              >
                <span>{language === 'sw' ? 'Operesheni za Amani' : 'Peace Operations'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    topPeaceOpsOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {topPeaceOpsOpen && (
                <div
                  data-testid="top-peace-ops-dropdown"
                  role="region"
                  aria-label="Peace Operations role and offline alert triage menu"
                  className="absolute right-0 mt-2.5 w-[min(340px,calc(100vw-2rem))] max-h-[80dvh] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-lg p-4 space-y-3.5 z-50 text-left"
                >
                  <div className="space-y-1.5 pb-3 border-b border-[var(--border)]">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="top-role-selector"
                        className="text-xs font-semibold text-[var(--ink)]"
                      >
                        {t.roleLabel}
                      </label>
                      <span className="text-[11px] font-mono text-[var(--accent)]">
                        {t.roles[role].name}
                      </span>
                    </div>
                    <select
                      id="top-role-selector"
                      data-testid="top-role-selector"
                      value={role}
                      disabled={!canSwitchWorkspaceRole}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full px-2.5 py-1.5 text-xs font-medium rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {ALL_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {t.roles[r].name}
                        </option>
                      ))}
                    </select>
                    {!canSwitchWorkspaceRole && (
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        Locked to your signed-in PeaceNet account ({user?.email}).
                      </p>
                    )}
                  </div>

                  {/* Highlighted Field Monitor Role Card inside Top Nav Dropdown */}
                  <div className="p-3 rounded-md bg-[var(--sage-soft)]/70 border border-[var(--accent)]/30 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ink)]">
                        {t.roles.field_monitor.name}
                      </span>
                      {role !== 'field_monitor' ? (
                        canSwitchWorkspaceRole ? (
                          <button
                            type="button"
                            onClick={() => setRole('field_monitor')}
                            className="text-[11px] font-medium text-[var(--accent)] underline underline-offset-2 cursor-pointer"
                          >
                            Switch Role
                          </button>
                        ) : (
                          <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                            Role Locked
                          </span>
                        )
                      ) : (
                        <span className="text-[10px] font-mono text-[var(--accent)]">Active Role</span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] leading-snug">
                      {t.roles.field_monitor.focus}
                    </p>
                    <button
                      type="button"
                      data-testid="top-nav-sms-modal-btn"
                      onClick={() => {
                        setTopPeaceOpsOpen(false);
                        setSmsModalOpen(true);
                      }}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
                    >
                      <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {language === 'sw'
                          ? 'Igiza & Tuma Tahadhari ya SMS'
                          : 'Simulate & Submit SMS Alert'}
                      </span>
                    </button>
                  </div>

                  {/* Direct Links to Offline Alert Triage & Impact Modules */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-[var(--ink-muted)] px-1">
                      Direct Operations & Offline Triage Links
                    </div>
                    <button
                      type="button"
                      data-testid="top-nav-offline-triage-link"
                      onClick={() => {
                        setTopPeaceOpsOpen(false);
                        handleSelectSection('field_reports');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Radio className="w-3.5 h-3.5 text-[var(--ochre)]" aria-hidden="true" />
                        <span>Offline Alert Triage & Voice Log</span>
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                        {reports.filter((r) => r.status === 'new').length} new
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="top-nav-offline-sync-link"
                      onClick={() => {
                        setTopPeaceOpsOpen(false);
                        handleSelectSection('offline_sync');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2">
                        <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                        <span>IndexedDB Offline Sync Queue</span>
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                        {pendingSyncCount} queued
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="top-nav-nerve-link"
                      onClick={() => {
                        setTopPeaceOpsOpen(false);
                        handleSelectSection('nerve_centre');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                        <span>Nerve Centre (47-County SMS)</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="top-nav-impact-link"
                      onClick={() => {
                        setTopPeaceOpsOpen(false);
                        handleSelectSection('metrics');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2">
                        <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                        <span>Social Impact & Sustainability</span>
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Zone 3: Dedicated High Contrast Accessibility Toggle + Role-Tailored Primary CTA */}
          <div className="shrink-0 flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              data-testid="header-high-contrast-toggle"
              aria-pressed={highContrast}
              aria-label={
                highContrast
                  ? language === 'sw'
                    ? 'Zima hali ya utofauti mkubwa wa rangi'
                    : 'Disable high contrast accessibility mode'
                  : language === 'sw'
                    ? 'Washa hali ya utofauti mkubwa wa rangi'
                    : 'Enable high contrast accessibility mode'
              }
              onClick={() => setHighContrast(!highContrast)}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold rounded-md border cursor-pointer min-h-[40px] whitespace-nowrap ${
                highContrast
                  ? 'bg-[#000000] text-[#FFFFFF] border-[#000000] ring-2 ring-[#000000] ring-offset-1'
                  : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)] transition-colors'
              }`}
            >
              <Contrast className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {highContrast
                  ? language === 'sw'
                    ? 'Tofauti Kubwa: IMEWASHWA'
                    : 'High Contrast: ON'
                  : language === 'sw'
                    ? 'Tofauti Kubwa'
                    : 'High Contrast'}
              </span>
              <span className="sr-only sm:hidden">
                {language === 'sw' ? 'Tofauti Kubwa' : 'High Contrast'}
              </span>
            </button>

            {canLogSignal ? (
              <Button variant="primary" size="sm" onClick={() => setReportModalOpen(true)}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span className="sm:hidden">{language === 'sw' ? 'Ripoti' : 'Log Signal'}</span>
                <span className="hidden sm:inline">{t.actions.logReport}</span>
              </Button>
            ) : canExport ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleSelectSection('policy_assistant')}
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{language === 'sw' ? 'Msaidizi AI' : 'AI Policy Brief'}</span>
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleSelectSection('peace_map')}
              >
                <MapIcon className="w-4 h-4" aria-hidden="true" />
                <span>{language === 'sw' ? 'Tazama Ramani' : 'Explore Map'}</span>
              </Button>
            )}
          </div>
        </header>

        {/* Accessible Offline Banner */}
        <OfflineBanner
          isOnline={isOnline}
          pendingCount={pendingSyncCount}
          language={language}
          onSyncNow={() => void syncOfflineQueue()}
        />

        {/* Polite Live Notification Region */}
        {lastNotice && (
          <div
            role="status"
            aria-live="polite"
            className="px-4 sm:px-6 lg:px-8 py-2 bg-[var(--sage-soft)] border-b border-[var(--border)] flex items-center justify-between gap-3 text-xs text-[var(--ink)]"
          >
            <span className="min-w-0">{lastNotice}</span>
            <div className="flex items-center gap-2 shrink-0">
              {pendingSyncCount > 0 && isOnline && (
                <button
                  type="button"
                  onClick={() => void syncOfflineQueue()}
                  className="inline-flex items-center gap-1 text-[var(--accent)] font-medium underline underline-offset-2 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  {t.accessibility.syncNow}
                </button>
              )}
              <button
                type="button"
                onClick={clearNotice}
                aria-label="Dismiss notice"
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer p-1"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main
          id="main-workspace"
          className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-24 sm:pb-20 max-w-[1280px] w-full mx-auto"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeSection}-${role}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-8"
            >
              {activeSection === 'home' && (
                <PeaceNetHomePage
                  language={language}
                  lowBandwidth={lowBandwidth}
                  cohesionIndex={pulse.cohesionIndex}
                  verifiedAccordsCount={pulse.verifiedAccordsCount}
                  organizationsCount={organizations.length}
                  totalBeneficiaries={pulse.totalBeneficiaries}
                  activeOperationsCount={pulse.activeCollisionsCount}
                  impactOverview={homeImpactOverview}
                  onNavigate={handleSelectSection}
                  onOnboardRole={handleOnboardRole}
                />
              )}

              {activeSection === 'about' && (
                <PeaceNetAboutPage
                  language={language}
                  lowBandwidth={lowBandwidth}
                  onNavigate={handleSelectSection}
                />
              )}

              {activeSection === 'team' && (
                <PeaceNetTeamPage
                  language={language}
                  lowBandwidth={lowBandwidth}
                  onNotify={notifyUser}
                />
              )}

              {activeSection === 'socials' && (
                <PeaceNetSocialsPage
                  language={language}
                  onNavigate={handleSelectSection}
                  onNotify={notifyUser}
                />
              )}

              {activeSection === 'dashboard' && (
                <>
                  {/* Editorial Highlands Hero */}
                  <Surface className="overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                      <div className="space-y-3">
                        <p className="text-xs font-medium text-[var(--accent)]">
                          {t.heroEyebrow}
                        </p>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)] leading-[1.15]">
                          {t.heroTitle}
                        </h1>
                        <p className="text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed max-w-2xl">
                          {t.heroBody}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {canLogSignal ? (
                          <>
                            <Button variant="primary" onClick={() => setReportModalOpen(true)}>
                              <Plus className="w-4 h-4" aria-hidden="true" />
                              <span>{t.heroPrimaryCta}</span>
                            </Button>
                            {allowedNav.includes('field_reports') && (
                              <Button
                                variant="secondary"
                                onClick={() => handleSelectSection('field_reports')}
                              >
                                <Mic className="w-4 h-4 text-[var(--ochre)]" aria-hidden="true" />
                                <span>
                                  {language === 'sw' ? 'Rekodi Sauti' : 'Dictate Voice Log'}
                                </span>
                              </Button>
                            )}
                          </>
                        ) : (
                          <Button
                            variant="primary"
                            onClick={() => handleSelectSection('peace_map')}
                          >
                            <MapIcon className="w-4 h-4" aria-hidden="true" />
                            <span>{t.nav.peace_map}</span>
                          </Button>
                        )}
                        {allowedNav.includes('collisions') && (
                          <Button
                            variant="secondary"
                            onClick={() => handleSelectSection('collisions')}
                          >
                            <GitMerge className="w-4 h-4" aria-hidden="true" />
                            <span>{t.heroSecondaryCta}</span>
                          </Button>
                        )}
                        {allowedNav.includes('policy_assistant') && (
                          <Button
                            variant="ghost"
                            onClick={() => handleSelectSection('policy_assistant')}
                          >
                            <Sparkles className="w-4 h-4 text-[var(--ochre)]" aria-hidden="true" />
                            <span>{t.nav.policy_assistant}</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-5 relative min-h-[240px] bg-[var(--surface-muted)] border-t lg:border-t-0 lg:border-l border-[var(--border)]">
                      {!lowBandwidth ? (
                        <>
                          <Image
                            src="/images/kenya-highlands-dialogue.jpg"
                            alt="Kenyan community elders, women peacebuilders, and young leaders gathered in dialogue under acacia trees in the Rift Valley highlands"
                            fill
                            priority
                            sizes="(max-width: 1024px) 100vw, 42vw"
                            className="object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 text-white">
                            <p className="text-xs font-medium">
                              Rift Valley Community Dialogue Circle · PeaceNet Kenya
                            </p>
                          </div>
                        </>
                      ) : (
                        <div className="h-full p-6 flex flex-col justify-between bg-[var(--sage-soft)]">
                          <span className="text-xs font-mono text-[var(--accent)]">
                            Low-Bandwidth Rural Mode Active
                          </span>
                          <div>
                            <p className="text-lg font-semibold text-[var(--ink)]">
                              Peace Service Operations
                            </p>
                            <p className="mt-1 text-xs text-[var(--ink-muted)] leading-relaxed">
                              Images paused to conserve 2G/3G rural mobile data while keeping live SMS signals, county heatmaps, and IndexedDB offline sync fully active.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </Surface>

                  {/* 4-Column Real-Time Peace Metrics Strip */}
                  <section aria-label="Real-time peace metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <MetricCell
                      label={t.kpis.cohesionIndex}
                      value={`${pulse.cohesionIndex}/100`}
                      subtext={`${pulse.linkedCoveragePercent}% ${t.kpis.linkedCoverage.toLowerCase()}`}
                      emphasis="forest"
                    />
                    <MetricCell
                      label={t.kpis.activeCollisions}
                      value={pulse.activeCollisionsCount}
                      subtext={`${collaborationTasks.length} ${language === 'sw' ? 'kazi za ushirikiano' : 'cross-module tasks active'}`}
                      emphasis="ochre"
                    />
                    <MetricCell
                      label={t.kpis.verifiedAccords}
                      value={pulse.verifiedAccordsCount}
                      subtext={`${formatNumber(pulse.totalBeneficiaries)} ${t.kpis.beneficiaries.toLowerCase()}`}
                      emphasis="forest"
                    />
                    <MetricCell
                      label={t.kpis.openAlerts}
                      value={pulse.openAlertsCount}
                      subtext={`${pulse.avgSustainabilityProgress}% ${t.kpis.sustainabilityProgress.toLowerCase()}`}
                    />
                  </section>

                  {/* Interactive Kenya County Conflict & Peace Heatmap Observatory */}
                  <KenyaPeaceMap
                    reports={reports}
                    events={events}
                    organizations={organizations}
                    projects={projects}
                    collisions={collisions}
                    metrics={metrics}
                    language={language}
                    selectedRegion={selectedRegion}
                    onSelectRegion={setSelectedRegion}
                    selectedCounty={selectedCounty}
                    onSelectCounty={setSelectedCounty}
                    onNotify={notifyUser}
                    compact
                  />

                  {/* Live Peace Service Operations Preview */}
                  <CollisionEnginePanel
                    reports={reports}
                    organizations={organizations}
                    projects={projects}
                    forums={forums}
                    collisions={collisions}
                    collaborationTasks={collaborationTasks}
                    lastAnalysisResult={lastAnalysisResult}
                    role={role}
                    language={language}
                    onRunBackendAnalysis={runBackendCollisionAnalysis}
                    onActivateCollision={activateCollision}
                    onAdvanceTaskStatus={advanceTaskStatus}
                    onToggleTaskChecklist={toggleTaskChecklistItem}
                    compact
                  />

                  {/* Automated Early-Warning Feed Preview */}
                  <FieldReportsPanel
                    reports={reports}
                    audioClips={audioClips}
                    role={role}
                    language={language}
                    isOnline={isOnline}
                    selectedCounty={selectedCounty}
                    onOpenModal={() => setReportModalOpen(true)}
                    onQueueVoiceIncident={submitVoiceIncidentLog}
                    onUpdateStatus={updateReportStatus}
                    compact
                  />
                </>
              )}

              {activeSection === 'nerve_centre' && (
                <NerveCentrePanel
                  language={language}
                  isOnline={isOnline}
                  organizations={organizations}
                  projects={projects}
                  forums={forums}
                  fieldReports={reports}
                  onMobilizeCollision={handleMobilizeNerveCollision}
                  onNotify={notifyUser}
                />
              )}

              {activeSection === 'partnership_hub' && (
                <PartnershipHubPanel language={language} onNotify={notifyUser} />
              )}

              {activeSection === 'governance' && (
                <GovernanceDialoguePanel
                  language={language}
                  reports={reports}
                  forums={forums}
                  nerveAlerts={SEED_NERVE_CENTRE_ALERTS}
                  onAddForumVoice={addForumVoice}
                  onNotify={notifyUser}
                  onRecordAudit={recordAuditEvent}
                />
              )}

              {activeSection === 'collisions' && (
                <CollisionEnginePanel
                  reports={reports}
                  organizations={organizations}
                  projects={projects}
                  forums={forums}
                  collisions={collisions}
                  collaborationTasks={collaborationTasks}
                  lastAnalysisResult={lastAnalysisResult}
                  role={role}
                  language={language}
                  onRunBackendAnalysis={runBackendCollisionAnalysis}
                  onActivateCollision={activateCollision}
                  onAdvanceTaskStatus={advanceTaskStatus}
                  onToggleTaskChecklist={toggleTaskChecklistItem}
                />
              )}

              {activeSection === 'field_reports' && (
                <FieldReportsPanel
                  reports={reports}
                  audioClips={audioClips}
                  role={role}
                  language={language}
                  isOnline={isOnline}
                  selectedCounty={selectedCounty}
                  onOpenModal={() => setReportModalOpen(true)}
                  onQueueVoiceIncident={submitVoiceIncidentLog}
                  onUpdateStatus={updateReportStatus}
                  defaultVoiceOpen
                />
              )}

              {activeSection === 'peace_map' && (
                <KenyaPeaceMap
                  reports={reports}
                  events={events}
                  organizations={organizations}
                  projects={projects}
                  collisions={collisions}
                  metrics={metrics}
                  language={language}
                  selectedRegion={selectedRegion}
                  onSelectRegion={setSelectedRegion}
                  selectedCounty={selectedCounty}
                  onSelectCounty={setSelectedCounty}
                  onNotify={notifyUser}
                />
              )}

              {activeSection === 'coalitions' && (
                <CoalitionsPanel
                  projects={projects}
                  organizations={organizations}
                  language={language}
                  lowBandwidth={lowBandwidth}
                />
              )}

              {activeSection === 'forums' && (
                <InclusiveForumsPanel
                  forums={forums}
                  language={language}
                  onAddVoice={addForumVoice}
                />
              )}

              {activeSection === 'metrics' && (
                <SocialImpactDashboard
                  metrics={metrics}
                  reports={reports}
                  events={events}
                  organizations={organizations}
                  projects={projects}
                  forums={forums}
                  collisions={collisions}
                  collaborationTasks={collaborationTasks}
                  selectedRegion={selectedRegion}
                  selectedCounty={selectedCounty}
                  role={role}
                  language={language}
                  onNotify={notifyUser}
                />
              )}

              {activeSection === 'policy_assistant' && (
                <PolicyAssistantPanel
                  language={language}
                  role={role}
                  isOnline={isOnline}
                  selectedCounty={selectedCounty}
                  reports={reports}
                  events={events}
                  collisions={collisions}
                  messages={policyMessages}
                  onAppendMessage={appendPolicyMessage}
                  onClearMessages={clearPolicyMessages}
                />
              )}

              {activeSection === 'offline_sync' && (
                <OfflineSyncManager
                  isOnline={isOnline}
                  simulatedOffline={simulatedOffline}
                  onToggleSimulatedOffline={() => setSimulatedOffline(!simulatedOffline)}
                  offlineQueue={offlineQueue}
                  audioClips={audioClips}
                  syncStats={syncStats}
                  language={language}
                  onSyncNow={syncOfflineQueue}
                  onRefreshCache={cacheAllOfflineRecords}
                />
              )}

              {activeSection === 'schema' && (
                <ArchitectureSchemaPanel
                  offlineQueue={offlineQueue}
                  isOnline={isOnline}
                  language={language}
                  onSyncNow={() => void syncOfflineQueue()}
                />
              )}
            </motion.div>
          </AnimatePresence>

          {/* Quiet Institutional Footer with Official Socials */}
          <footer className="mt-12 pt-6 border-t border-[var(--border)] flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs text-[var(--ink-muted)]">
            <span>
              PeaceNet Kenya (Peace and Development Network Trust) · Founded 1992 · Registered Trust Aug 2005
            </span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {PEACENET_SOCIAL_CHANNELS.map((ch) => (
                <a
                  key={ch.id}
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--accent)] hover:underline underline-offset-2 whitespace-nowrap"
                >
                  {ch.name.split(' ')[0]}
                </a>
              ))}
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleSelectSection('about')}
                className="hover:text-[var(--accent)] hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
              >
                {t.nav.about}
              </button>
              <button
                type="button"
                onClick={() => handleSelectSection('team')}
                className="hover:text-[var(--accent)] hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
              >
                {t.nav.team}
              </button>
              <span aria-hidden="true">·</span>
              <Link
                href="/admin"
                className="hover:text-[var(--accent)] hover:underline underline-offset-2 whitespace-nowrap font-medium"
              >
                Backend Console
              </Link>
            </div>
          </footer>
        </main>
      </div>

      {/* Field Signal Intake Modal */}
      <FieldReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        language={language}
        isOnline={isOnline}
        role={role}
        onSubmit={submitFieldReport}
      />

      {/* Quick-Access SMS Early Warning Simulator Modal */}
      <SmsEarlyWarningModal
        open={smsModalOpen}
        onClose={() => setSmsModalOpen(false)}
        language={language}
        isOnline={isOnline}
        onSubmitFieldReport={submitFieldReport}
        onOpenTriage={() => handleSelectSection('field_reports')}
      />

      {/* MERN JWT Authentication Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        language={language}
        onLogin={handleEmailSignIn}
        onRegister={handleRegister}
      />

      {/* Persistent Floating Real-Time Network Status & Manual Offline Sync Trigger */}
      <FloatingNetworkSyncWidget
        isOnline={isOnline}
        simulatedOffline={simulatedOffline}
        pendingCount={pendingSyncCount}
        language={language}
        onSyncNow={() => void syncOfflineQueue()}
        onOpenSyncQueue={() => handleSelectSection('offline_sync')}
      />
    </div>
  );
}
