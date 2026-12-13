'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  Activity,
  ArrowRight,
  Building2,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  GitMerge,
  Globe,
  Handshake,
  History,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Mic,
  Scale,
  Search,
  Share2,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  filterSocialPosts,
  filterTeamMembers,
  getTeamDepartmentCounts,
  PEACENET_HERITAGE_MILESTONES,
  PEACENET_SOCIAL_CHANNELS,
  PEACENET_SOCIAL_POSTS,
  PEACENET_TEAM,
  TEAM_DEPARTMENTS,
} from '@/lib/institutional-data';
import type { SocialImpactOverview } from '@/lib/social-impact';
import { formatNumber } from '@/lib/utils';
import type {
  LanguageCode,
  SocialPlatformId,
  TeamDepartmentId,
  UserRole,
  WorkspaceSection,
} from '@/lib/types';
import { Button, MetricCell, SectionHeader, Surface } from './ui/primitives';

const SOCIAL_ICONS: Record<SocialPlatformId, React.ComponentType<{ className?: string }>> = {
  x: MessageCircle,
  instagram: Camera,
  facebook: Globe,
  linkedin: Linkedin,
};

function copyToClipboardSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => false);
  }
  return Promise.resolve(false);
}

/* ==========================================================================
   SHARED INTERACTIVE HERITAGE TIMELINE (1992 – PRESENT)
   ========================================================================== */
export function InteractiveHeritageTimeline({
  language,
  onNavigate,
}: {
  language: LanguageCode;
  onNavigate: (section: WorkspaceSection) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeMilestone =
    PEACENET_HERITAGE_MILESTONES[activeIndex] ?? PEACENET_HERITAGE_MILESTONES[0];

  const handlePrev = () => {
    setActiveIndex((prev) =>
      prev <= 0 ? PEACENET_HERITAGE_MILESTONES.length - 1 : prev - 1
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) =>
      prev >= PEACENET_HERITAGE_MILESTONES.length - 1 ? 0 : prev + 1
    );
  };

  return (
    <Surface
      data-testid="interactive-heritage-timeline"
      className="p-6 sm:p-8 space-y-6"
    >
      <div className="pb-4 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
            <History className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {language === 'sw'
                ? 'Urithi Hai wa PeaceNet Kenya · 1992 – Sasa'
                : 'Living Heritage Timeline · 1992 – Present'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[var(--ink)]">
            {language === 'sw'
              ? 'Kutoka Misaada ya Dharura Hadi Ujenzi wa Amani Katika Kaunti 47'
              : 'From Emergency Relief Roots to All 47 Counties'}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-2xl">
            {language === 'sw'
              ? 'Chagua hatua yoyote hapa chini kuchunguza historia yetu tangu kuanzishwa mwaka 1992 hadi Kituo cha SMS na operesheni za sasa.'
              : 'Select any milestone below to trace our evolution from the 1992 founding relief coalition and 2007–2008 SMS Nerve Centre to county-owned peace today.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="heritage-prev-btn"
            onClick={handlePrev}
            aria-label={language === 'sw' ? 'Hatua iliyopita' : 'Previous milestone'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)] px-1.5">
            {activeIndex + 1} / {PEACENET_HERITAGE_MILESTONES.length}
          </span>
          <button
            type="button"
            data-testid="heritage-next-btn"
            onClick={handleNext}
            aria-label={language === 'sw' ? 'Hatua inayofuata' : 'Next milestone'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Interactive Milestone Selector Rail */}
      <div
        role="tablist"
        aria-label="PeaceNet Kenya historical milestones"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
      >
        {PEACENET_HERITAGE_MILESTONES.map((item, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`heritage-step-${item.id}`}
              onClick={() => setActiveIndex(idx)}
              className={`p-3 rounded-md border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 min-h-[72px] ${
                isSelected
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                  : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                <span className={isSelected ? 'opacity-90' : 'text-[var(--ink-muted)]'}>
                  {item.index}
                </span>
                <span className="font-semibold">{item.shortLabel}</span>
              </div>
              <div
                className={`text-xs font-medium leading-snug line-clamp-2 ${
                  isSelected ? 'text-[var(--accent-ink)]' : 'text-[var(--ink)]'
                }`}
              >
                {language === 'sw' ? item.titleSw : item.titleEn}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Milestone Narrative Panel */}
      <div
        data-testid="heritage-active-panel"
        role="tabpanel"
        className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
      >
        <div className="lg:col-span-3 space-y-1.5 pb-4 lg:pb-0 border-b lg:border-b-0 lg:border-r border-[var(--border)] lg:pr-5">
          <div className="text-xs font-mono text-[var(--ink-muted)] tabular-nums">
            {activeMilestone.index} · {language === 'sw' ? 'Kipindi' : 'Milestone Era'}
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono text-[var(--accent)] tabular-nums">
            {activeMilestone.year}
          </div>
          <div className="text-xs text-[var(--ink-muted)]">
            Peace and Development Network Trust
          </div>
        </div>

        <div className="lg:col-span-6 space-y-2">
          <h3 className="text-lg sm:text-xl font-semibold text-[var(--ink)] leading-snug">
            {language === 'sw' ? activeMilestone.titleSw : activeMilestone.titleEn}
          </h3>
          <p className="text-sm text-[var(--ink)] leading-relaxed">
            {language === 'sw' ? activeMilestone.summarySw : activeMilestone.summaryEn}
          </p>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
            {language === 'sw'
              ? activeMilestone.contextDetailSw
              : activeMilestone.contextDetailEn}
          </p>
        </div>

        <div className="lg:col-span-3 flex lg:justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate(activeMilestone.linkedSection)}
          >
            <span>
              {language === 'sw'
                ? activeMilestone.linkedCtaSw
                : activeMilestone.linkedCtaEn}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Surface>
  );
}

/* ==========================================================================
   1. PEACENET KENYA — PUBLIC HOME & LIVING MISSION LANDING PAGE
   ========================================================================== */
export function PeaceNetHomePage({
  language,
  lowBandwidth,
  cohesionIndex,
  verifiedAccordsCount,
  organizationsCount,
  totalBeneficiaries,
  activeOperationsCount,
  impactOverview,
  onNavigate,
  onOnboardRole,
}: {
  language: LanguageCode;
  lowBandwidth: boolean;
  cohesionIndex: number;
  verifiedAccordsCount: number;
  organizationsCount: number;
  totalBeneficiaries: number;
  activeOperationsCount: number;
  impactOverview: SocialImpactOverview;
  onNavigate: (section: WorkspaceSection) => void;
  onOnboardRole: (role: UserRole, section: WorkspaceSection, notice: string) => void;
}) {
  const conflictsDeescalated =
    impactOverview.scorecard.find((s) => s.id === 'conflicts_deescalated')?.value ??
    verifiedAccordsCount;
  const activeCoalitions =
    impactOverview.scorecard.find((s) => s.id === 'cross_sector_coalitions')?.value ??
    activeOperationsCount;
  const civicReach =
    impactOverview.scorecard.find((s) => s.id === 'civic_education_reach')?.value ??
    totalBeneficiaries;

  const onboardingPathways: Array<{
    id: string;
    eyebrow: string;
    title: string;
    description: string;
    outcomes: string;
    ctaLabel: string;
    role: UserRole;
    section: WorkspaceSection;
    notice: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'cso_partner',
      eyebrow: language === 'sw' ? '01 · Ushirika wa Mashirika' : '01 · Grassroots Coalition Network',
      title:
        language === 'sw'
          ? 'Jiunge kama Mshirika wa CSO / CBO / Dini'
          : 'Join as a CSO / CBO / Inter-Faith Partner',
      description:
        language === 'sw'
          ? 'Unganisha shirika lako kwenye Saraka Hai ya Mtandao, pata mapendekezo ya miungano ya Partnership, na ushirikiane katika vyumba vya miradi na rasilimali za jamii.'
          : 'Connect your organization into the Living Network Directory, receive Partnership Coalition Matchmaker pairings, and collaborate inside shared teamwork rooms and capacity exchanges.',
      outcomes: `${organizationsCount} verified partners · ${activeCoalitions} active coalitions`,
      ctaLabel:
        language === 'sw'
          ? 'Fungua Kituo cha Ushirikiano'
          : 'Join as a CSO / CBO / Inter-Faith Partner',
      role: 'cso_partner',
      section: 'partnership_hub',
      notice:
        'Switched workspace role to CSO / CBO Partner and opened the Networking & Partnership Hub.',
      icon: Handshake,
    },
    {
      id: 'field_monitor',
      eyebrow: language === 'sw' ? '02 · Tahadhari ya Mapema' : '02 · Frontline Early Warning',
      title:
        language === 'sw'
          ? 'Kuwa Mwangalizi wa Amani Aliyepewa Mafunzo'
          : 'Become a Trained Field Monitor',
      description:
        language === 'sw'
          ? 'Tuma ripoti za tahadhari kwa SMS au rekodi sauti moja kwa moja kwenye foleni ya nje ya mtandao (IndexedDB) na uunganishe matukio na vikosi kazi vya kaunti.'
          : 'Capture ground-level SMS alerts or dictate quick voice incident logs directly into the offline IndexedDB queue and link warnings with county de-escalation taskforces.',
      outcomes: 'SMS Nerve Centre · Offline Voice Dictation Ready',
      ctaLabel:
        language === 'sw'
          ? 'Anza kama Mwangalizi wa Nyanjani'
          : 'Become a Trained Field Monitor',
      role: 'field_monitor',
      section: 'field_reports',
      notice:
        'Switched workspace role to Trained Field Monitor with SMS & offline voice dictation tools ready.',
      icon: Mic,
    },
    {
      id: 'policy_researcher',
      eyebrow: language === 'sw' ? '03 · Utafiti na Utawala' : '03 · Governance & Action Research',
      title:
        language === 'sw'
          ? 'Chunguza Utafiti na Sera za Amani'
          : 'Explore Research & Policy',
      description:
        language === 'sw'
          ? 'Fikia maktaba ya tafiti za mizozo, moduli za elimu ya uraia (Kiingereza/Kiswahili + sauti), na ripoti salama za GBV zinazojenga mageuzi ya utawala.'
          : 'Access county conflict-mapping briefs, accessibility-first civic education modules (EN/SW + audio), and trauma-informed gender-responsive security insights.',
      outcomes: `${formatNumber(civicReach)} civic learners reached · Art. 54 accessible`,
      ctaLabel:
        language === 'sw'
          ? 'Chunguza Utafiti na Sera'
          : 'Explore Research & Policy',
      role: 'policy_researcher',
      section: 'governance',
      notice:
        'Switched workspace role to Policy Researcher and opened the Governance, Dialogue & Research module.',
      icon: Scale,
    },
    {
      id: 'impact_partner',
      eyebrow: language === 'sw' ? '04 · Athari Endelevu' : '04 · Accountability & Continuity',
      title:
        language === 'sw'
          ? 'Shirikiana kwa Athari Endelevu'
          : 'Partner for Sustainable Impact',
      description:
        language === 'sw'
          ? 'Kagua alama za ustahimilivu za kaunti zote 47, mifumo ya ufadhili wa ndani baada ya wafadhili, hadithi za jamii, na hamisha muhtasari wa PDF/CSV kwa mbofyo mmoja.'
          : 'Inspect 47-county resilience scorecards, post-donor community continuity loops, verified human stories, and export accountability PDF/CSV briefs in one click.',
      outcomes: `${impactOverview.summaryHeadline.avgPostDonorMonths} mo avg continuity · ${impactOverview.summaryHeadline.avgLocalFundingPercent}% local funding`,
      ctaLabel:
        language === 'sw'
          ? 'Shirikiana kwa Athari Endelevu'
          : 'Partner for Sustainable Impact',
      role: 'public_visitor',
      section: 'metrics',
      notice:
        'Opened the Social Impact & Sustainability Hub with live anonymized county scorecards.',
      icon: TrendingUp,
    },
  ];

  return (
    <div className="space-y-8">
      {/* 1. Hero & Living Mission Statement */}
      <Surface
        data-testid="home-living-mission-hero"
        className="overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
      >
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[var(--accent)]">
              {language === 'sw'
                ? 'Peace and Development Network Trust · Urithi Tangu 1992 · Kaunti Zote 47'
                : 'Peace and Development Network Trust · Founded 1992 · Registered August 2005'}
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-[var(--ink)] leading-[1.12] [text-wrap:balance]">
              {language === 'sw'
                ? 'Amani inayoongozwa na wananchi, mageuzi ya haki na maendeleo endelevu Kenya.'
                : 'People-centred peacebuilding, conflict transformation, justice, and sustainable Kenyan development.'}
            </h1>
            <p className="text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed max-w-2xl">
              {language === 'sw'
                ? 'Dira Yetu Hai: PeaceNet Kenya inaunganisha mashirika ya kiraia (CSO), vikundi vya kijamii (CBO), wazee, wanawake, vijana, wenye ulemavu na viongozi wa dini katika kaunti zote 47 ili kuzuia mizozo mapema na kuimarisha uwajibikaji wa pamoja.'
                : 'Our Living Mission: PeaceNet Kenya unites grassroots civil society, community-based groups, women peacemakers, youth, persons with disabilities, and inter-faith councils across all 47 counties—turning early dialogue and shared accountability into durable justice and self-sustaining community resilience.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              variant="primary"
              onClick={() =>
                onOnboardRole(
                  'cso_partner',
                  'partnership_hub',
                  'Opened the Partnership Hub for CSO / CBO / Inter-Faith collaboration.'
                )
              }
            >
              <Handshake className="w-4 h-4" aria-hidden="true" />
              <span>
                {language === 'sw'
                  ? 'Jiunge na Mtandao wa Washirika'
                  : 'Join as a Partner'}
              </span>
            </Button>
            <Button variant="secondary" onClick={() => onNavigate('dashboard')}>
              <Activity className="w-4 h-4" aria-hidden="true" />
              <span>
                {language === 'sw'
                  ? 'Fungua Kituo cha Amani'
                  : 'Open Live Peace Observatory'}
              </span>
            </Button>
            <Button variant="ghost" onClick={() => onNavigate('about')}>
              <span>{language === 'sw' ? 'Kuhusu PeaceNet' : 'About PeaceNet'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[260px] bg-[var(--surface-muted)] border-t lg:border-t-0 lg:border-l border-[var(--border)]">
          {!lowBandwidth ? (
            <>
              <Image
                src="/images/kenya-highlands-dialogue.jpg"
                alt="Kenyan community elders, women peacebuilders, and young leaders in dialogue in the Rift Valley highlands"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 text-white">
                <p className="text-xs font-medium">
                  {language === 'sw'
                    ? 'Mazungumzo ya Jamii · Mtandao wa Kitaifa wa PeaceNet Kenya'
                    : 'Community Dialogue Circle · PeaceNet Kenya Across 47 Counties'}
                </p>
              </div>
            </>
          ) : (
            <div className="h-full p-6 flex flex-col justify-between bg-[var(--sage-soft)]">
              <span className="text-xs font-mono text-[var(--accent)]">
                PeaceNet Kenya · 1992 – Present
              </span>
              <p className="text-sm text-[var(--ink)] leading-relaxed">
                Low-bandwidth reading mode active. All national sustainability counters, interactive heritage milestones, and onboarding pathways remain fully accessible.
              </p>
            </div>
          )}
        </div>
      </Surface>

      {/* 2. Live, Anonymized National Impact Counters from the Sustainability Engine */}
      <section aria-label="Live anonymized national impact counters" className="space-y-2.5">
        <div
          data-testid="home-sustainability-counters"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <MetricCell
            label={
              language === 'sw'
                ? 'Mizozo Iliyotulizwa Mapema'
                : 'Conflicts De-escalated Early'
            }
            value={conflictsDeescalated}
            subtext={`Live national cohesion ${cohesionIndex}/100 · Anonymized`}
            emphasis="forest"
          />
          <MetricCell
            label={
              language === 'sw'
                ? 'Miungano Hai ya Sekta Mbalimbali'
                : 'Active Cross-Sector Coalitions'
            }
            value={activeCoalitions}
            subtext={`${impactOverview.summaryHeadline.totalCountiesCovered}/47 counties · ${organizationsCount} verified partners`}
            emphasis="forest"
          />
          <MetricCell
            label={
              language === 'sw'
                ? 'Ushirikishwaji (Wanawake · Vijana · PWD)'
                : 'Inclusive Participation Rate'
            }
            value={`${impactOverview.inclusion.compositeRatePercent}%`}
            subtext={`${impactOverview.inclusion.womenPercent}% women · ${impactOverview.inclusion.youthPercent}% youth · ${impactOverview.inclusion.pwdPercent}% PWDs`}
            emphasis="ochre"
          />
          <MetricCell
            label={
              language === 'sw'
                ? 'Elimu ya Uraia na Ustahimilivu'
                : 'Civic Reach & Continuity'
            }
            value={formatNumber(civicReach)}
            subtext={`${impactOverview.summaryHeadline.avgPostDonorMonths} mo post-donor continuity · ${impactOverview.summaryHeadline.nationalResilienceIndex}/100 resilience`}
          />
        </div>
        <p className="text-[11px] text-[var(--ink-muted)] flex flex-wrap items-center justify-between gap-2">
          <span>
            {language === 'sw'
              ? 'Takwimu zilizowekwa wazi bila utambulisho wa watu binafsi kutoka Injini ya Uendelevu ya PeaceNet.'
              : 'Live, anonymized national indicators computed by PeaceNet Kenya’s Sustainability Engine—protecting grassroots monitor privacy.'}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('metrics')}
            className="text-xs font-medium text-[var(--accent)] hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
          >
            {language === 'sw'
              ? 'Fungua Dashibodi Kamili ya Athari →'
              : 'Open Full Sustainability Scorecard →'}
          </button>
        </p>
      </section>

      {/* 3. Interactive Heritage Timeline (1992 -> Present) */}
      <InteractiveHeritageTimeline language={language} onNavigate={onNavigate} />

      {/* 4. Role-Based Onboarding Pathways */}
      <Surface
        data-testid="onboarding-pathways-section"
        className="p-6 sm:p-8 space-y-5"
      >
        <div className="pb-4 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-[var(--accent)]">
              {language === 'sw'
                ? 'Njia za Kujiunga na Kuchukua Hatua'
                : 'Role-Based Onboarding Pathways'}
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-[var(--ink)] mt-0.5">
              {language === 'sw'
                ? 'Chagua Jukumu Lako Katika Mtandao wa Amani Kenya'
                : 'Step Into Kenya’s Peace & Sustainability Network'}
            </h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)]">
            {language === 'sw'
              ? 'Chagua lango linaloendana na kazi yako mashinani'
              : 'Select an entry pathway tailored to your role'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {onboardingPathways.map((pathway) => {
            const Icon = pathway.icon;
            return (
              <article
                key={pathway.id}
                data-testid={`onboarding-card-${pathway.id}`}
                className="p-5 rounded-lg border border-[var(--border)] bg-[var(--canvas)] flex flex-col justify-between gap-4 hover:border-[var(--accent)]/60 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-[var(--ink-muted)]">
                      {pathway.eyebrow}
                    </span>
                    <Icon
                      className="w-4 h-4 text-[var(--accent)] shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--ink)] leading-snug">
                    {pathway.title}
                  </h3>
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                    {pathway.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] font-mono text-[var(--ink-muted)] tabular-nums">
                    {pathway.outcomes}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid={`onboarding-cta-${pathway.id}`}
                    onClick={() =>
                      onOnboardRole(pathway.role, pathway.section, pathway.notice)
                    }
                  >
                    <span>{pathway.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </Surface>

      {/* 5. Official Socials & Team Ribbon */}
      <Surface className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Ungana na PeaceNet Kenya Mitandaoni na Sekretarieti'
                : 'Connect with PeaceNet Kenya Across Channels & Secretariat'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {language === 'sw'
                ? 'Fuatilia taarifa za kaunti, kutana na timu ya uongozi, na jiunge na midahalo ya moja kwa moja.'
                : 'Follow daily county peace dispatches, meet our Nairobi Secretariat & Board, or engage via official channels.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={() => onNavigate('team')}>
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'sw' ? 'Timu Yetu' : 'Meet the Team'}</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate('socials')}>
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'sw' ? 'Kituo cha Mitandao' : 'Open Socials Hub'}</span>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PEACENET_SOCIAL_CHANNELS.map((channel) => {
            const Icon = SOCIAL_ICONS[channel.id];
            return (
              <a
                key={channel.id}
                href={channel.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-md border border-[var(--border)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)] transition-colors flex flex-col justify-between gap-2 group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                    <Icon className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                    {channel.name}
                  </span>
                  <ExternalLink
                    className="w-3.5 h-3.5 text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <div className="text-xs font-mono text-[var(--accent)]">{channel.handle}</div>
                <div className="text-[11px] text-[var(--ink-muted)]">{channel.audienceCount}</div>
              </a>
            );
          })}
        </div>
      </Surface>
    </div>
  );
}

/* ==========================================================================
   2. PEACENET KENYA — ABOUT PAGE
   ========================================================================== */
export function PeaceNetAboutPage({
  language,
  lowBandwidth,
  onNavigate,
}: {
  language: LanguageCode;
  lowBandwidth: boolean;
  onNavigate: (section: WorkspaceSection) => void;
}) {
  return (
    <div className="space-y-8">
      <SectionHeader
        title={
          language === 'sw'
            ? 'Kuhusu PeaceNet Kenya (Peace and Development Network Trust)'
            : 'About PeaceNet Kenya'
        }
        description={
          language === 'sw'
            ? 'Mtandao wa kitaifa wa ushirikiano na ujenzi wa amani nchini Kenya tangu 1992.'
            : 'Kenya’s national networking and partnership-building Trust advancing people-centred peace and sustainable development since 1992.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => onNavigate('team')}>
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'sw' ? 'Timu Yetu' : 'Meet the Team'}</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate('socials')}>
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'sw' ? 'Mitandao Yetu' : 'Social Channels'}</span>
            </Button>
          </div>
        }
      />

      {/* Institutional Editorial Split */}
      <Surface className="overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 relative min-h-[260px] bg-[var(--surface-muted)]">
          {!lowBandwidth ? (
            <>
              <Image
                src="/images/peacenet-secretariat-office.jpg"
                alt="PeaceNet Kenya Nairobi Secretariat programme officers collaborating around a county peace map"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 text-white">
                <p className="text-xs font-medium">
                  Nairobi National Secretariat · PeaceNet Kenya Programmes Desk
                </p>
              </div>
            </>
          ) : (
            <div className="h-full p-6 flex items-center justify-center bg-[var(--sage-soft)] text-xs text-[var(--accent)] font-mono">
              PeaceNet Kenya Secretariat · Nairobi
            </div>
          )}
        </div>

        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-4">
          <div className="text-xs text-[var(--accent)] font-medium">
            Peace and Development Network Trust · Est. 1992
          </div>
          <h2 className="text-2xl font-semibold text-[var(--ink)] leading-snug [text-wrap:balance]">
            {language === 'sw'
              ? 'Hakuna kituo cha amani kinachofanya kazi pekee.'
              : 'Connecting grassroots legitimacy with national institutional strength.'}
          </h2>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            {language === 'sw'
              ? 'PeaceNet Kenya ilianza mwaka 1992 na kuundwa kama Ethnic Clashes Network mwaka 1993 kabla ya kuitwa PeaceNet mwaka 1995 na kusajiliwa rasmi kama Peace and Development Network Trust mnamo Agosti 2005.'
              : 'Born in 1992 and organized as the Ethnic Clashes Network in 1993 before becoming PeaceNet in 1995, the organization was formally registered as the Peace and Development Network Trust in August 2005. Today we coordinate civil society organizations (CSOs), community-based organizations (CBOs), and inter-faith peace councils across all 47 counties.'}
          </p>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            {language === 'sw'
              ? 'Kupitia mfumo wetu wa Operesheni za Huduma za Amani, kila ripoti ya mapema kutoka nyanjani inaunganishwa na mashirika jirani, mabaraza ya jamii, na utafiti wa sera.'
              : 'Through Peace Service Operations, no early-warning report sits isolated in a spreadsheet: every field observation automatically links with nearby verified CSOs, active coalition projects, and county peace forums to create durable third-order community outcomes.'}
          </p>
        </div>
      </Surface>

      {/* Mission, Vision, Mandate & Values */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Surface className="p-6 space-y-2.5">
          <div className="text-xs text-[var(--ink-muted)]">01. Vision</div>
          <h3 className="text-lg font-semibold text-[var(--ink)]">
            {language === 'sw' ? 'Kenya Yenye Amani na Haki' : 'A Peaceful, Cohesive & Inclusive Kenya'}
          </h3>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            A resilient Kenyan society where communities across every county resolve resource, civic, and social tensions peacefully through trusted local institutions.
          </p>
        </Surface>

        <Surface className="p-6 space-y-2.5">
          <div className="text-xs text-[var(--ink-muted)]">02. Mission</div>
          <h3 className="text-lg font-semibold text-[var(--ink)]">
            {language === 'sw' ? 'Kuimarisha Mitandao ya Amani' : 'Strengthening Peacebuilding Partnerships'}
          </h3>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            To convene, equip, and amplify CSOs, CBOs, inter-faith leaders, women peacebuilders, and youth monitors through early warning, dialogue mediation, and policy advocacy.
          </p>
        </Surface>

        <Surface className="p-6 space-y-2.5">
          <div className="text-xs text-[var(--ink-muted)]">03. Core Values</div>
          <h3 className="text-lg font-semibold text-[var(--ink)]">
            {language === 'sw' ? 'Utu, Uwazi na Ushirikishwaji' : 'Dignity, Non-Partisanship & Inclusion'}
          </h3>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            People-centred care, conflict sensitivity, inter-faith respect, transparent fiduciary stewardship, and bilingual accessibility from Nairobi to remote rural wards.
          </p>
        </Surface>
      </div>

      {/* Shared Interactive Heritage Timeline (1992 – Present) */}
      <InteractiveHeritageTimeline language={language} onNavigate={onNavigate} />

      {/* Secretariat Contact & Regional Hubs */}
      <Surface className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-8 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
            <Building2 className="w-4 h-4" aria-hidden="true" />
            <span>Nairobi National Secretariat & 8 Regional Peace Hubs</span>
          </div>
          <h3 className="text-lg font-semibold text-[var(--ink)]">
            Partner with PeaceNet Kenya
          </h3>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            Our Secretariat in Nairobi coordinates regional desks in Rift Valley (Nakuru/Eldoret), Coast (Mombasa/Garsen), North Eastern (Garissa), Nyanza (Kisumu), Western (Kakamega), Eastern (Isiolo/Meru), Central (Nyeri), and Nairobi Metropolitan.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)] font-mono">
            <span>info@peacenetkenya.or.ke</span>
            <span aria-hidden="true">·</span>
            <span>Nairobi, Kenya</span>
            <span aria-hidden="true">·</span>
            <span>P.O. Box 49103-00100</span>
          </div>
        </div>
        <div className="md:col-span-4 flex flex-wrap md:justify-end gap-2">
          <Button variant="primary" size="sm" onClick={() => onNavigate('coalitions')}>
            <Handshake className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View Coalitions</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onNavigate('team')}>
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Meet the Team</span>
          </Button>
        </div>
      </Surface>
    </div>
  );
}

/* ==========================================================================
   3. PEACENET KENYA — TEAM PAGE (ALL 8 REQUESTED DEPARTMENTS)
   ========================================================================== */
export function PeaceNetTeamPage({
  language,
  lowBandwidth,
  onNotify,
}: {
  language: LanguageCode;
  lowBandwidth: boolean;
  onNotify?: (message: string) => void;
}) {
  const [selectedDept, setSelectedDept] = useState<TeamDepartmentId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const deptCounts = useMemo(() => getTeamDepartmentCounts(PEACENET_TEAM), []);
  const filteredMembers = useMemo(
    () => filterTeamMembers(PEACENET_TEAM, selectedDept, searchQuery),
    [searchQuery, selectedDept]
  );

  const visibleDepartments = useMemo(
    () =>
      TEAM_DEPARTMENTS.filter((dept) => {
        if (selectedDept !== 'all' && dept.id !== selectedDept) return false;
        return filteredMembers.some((m) => m.department === dept.id);
      }),
    [filteredMembers, selectedDept]
  );

  const handleCopyEmail = async (memberId: string, email: string, name: string) => {
    await copyToClipboardSafe(email);
    setCopiedId(memberId);
    onNotify?.(`Copied institutional contact for ${name} (${email}).`);
    setTimeout(() => setCopiedId((prev) => (prev === memberId ? null : prev)), 2000);
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title={language === 'sw' ? 'Timu na Uongozi wa PeaceNet Kenya' : 'PeaceNet Kenya Team & Governance'}
        description={
          language === 'sw'
            ? 'Wajumbe wa Bodi, Mkurugenzi Mkuu (CEO), Wasimamizi wa Fedha, Meneja wa Miradi, Mkuu wa Programu, Maafisa wa Programu, Msimamizi wa TEHAMA (ICT) na Wanafunzi wa Mafunzo (Interns).'
            : 'Meet the people stewarding PeaceNet Kenya across all 8 departments: Board Members, CEO, Financial Administrators, Project Manager, Head of Programmes, Programme Officers, ICT Administrator, and Interns.'
        }
      />

      {/* Governance & Secretariat Visual Header */}
      <Surface className="overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 relative min-h-[240px] bg-[var(--surface-muted)]">
          {!lowBandwidth ? (
            <>
              <Image
                src="/images/peacenet-board-council.jpg"
                alt="PeaceNet Kenya Board of Trustees and inter-faith leadership seated around a Nairobi library roundtable"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 text-white">
                <p className="text-xs font-medium">
                  Board of Trustees & National Secretariat Leadership · PeaceNet Kenya
                </p>
              </div>
            </>
          ) : (
            <div className="h-full p-6 flex items-center justify-center bg-[var(--sage-soft)] text-xs font-mono text-[var(--accent)]">
              PeaceNet Kenya Governance & Staff Directory
            </div>
          )}
        </div>

        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center gap-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Accountable Trust Governance · 8 Organizational Departments</span>
          </div>
          <h2 className="text-2xl font-semibold text-[var(--ink)] leading-snug">
            {language === 'sw'
              ? 'Uongozi unaoongozwa na jamii na uwajibikaji wa kitaasisi.'
              : 'Inter-generational Kenyan leadership anchored in community accountability.'}
          </h2>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            From our Board of Trustees and Chief Executive Officer to our Financial Administrators, Project Manager, Head of Programmes, regional Programme Officers, ICT Administrator, and emerging Interns, every role connects directly to county peace outcomes.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[var(--ink)]">
            <span>{PEACENET_TEAM.length} team profiles</span>
            <span aria-hidden="true">·</span>
            <span>8 departments</span>
            <span aria-hidden="true">·</span>
            <span>8 Kenyan regions covered</span>
          </div>
        </div>
      </Surface>

      {/* Department Filter Controls + Search */}
      <Surface className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search PeaceNet Kenya team members"
              placeholder={
                language === 'sw'
                  ? 'Tafuta jina, cheo, au kaunti...'
                  : 'Search by name, title, department, or county...'
              }
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            />
          </div>
          <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
            Showing {filteredMembers.length} of {PEACENET_TEAM.length} members
          </span>
        </div>

        <div
          className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border)]"
          role="group"
          aria-label="Filter team by department"
        >
          <button
            type="button"
            onClick={() => setSelectedDept('all')}
            aria-pressed={selectedDept === 'all'}
            className={`px-3 py-1.5 text-xs rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
              selectedDept === 'all'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-medium'
                : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            {language === 'sw' ? 'Idara Zote' : 'All Departments'} ({PEACENET_TEAM.length})
          </button>
          {TEAM_DEPARTMENTS.map((dept) => {
            const active = selectedDept === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => setSelectedDept(dept.id)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-medium'
                    : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {language === 'sw' ? dept.labelSw : dept.labelEn} ({deptCounts[dept.id]})
              </button>
            );
          })}
        </div>
      </Surface>

      {/* Department Sections */}
      {visibleDepartments.length === 0 ? (
        <Surface className="p-8 text-center space-y-3">
          <p className="text-sm font-medium text-[var(--ink)]">
            No team profiles matched &ldquo;{searchQuery}&rdquo;.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setSelectedDept('all');
              setSearchQuery('');
            }}
          >
            Reset Directory Filter
          </Button>
        </Surface>
      ) : (
        <div className="space-y-8">
          {visibleDepartments.map((dept, deptIdx) => {
            const members = filteredMembers.filter((m) => m.department === dept.id);
            const isExecutiveSolo = dept.id === 'ceo' || members.length === 1;
            return (
              <section key={dept.id} aria-labelledby={`dept-${dept.id}`} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2.5 border-b border-[var(--border)]">
                  <div>
                    <h2
                      id={`dept-${dept.id}`}
                      className="text-xl font-semibold text-[var(--ink)]"
                    >
                      {String(deptIdx + 1).padStart(2, '0')}.{' '}
                      {language === 'sw' ? dept.labelSw : dept.labelEn}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5 max-w-3xl">
                      {language === 'sw' ? dept.summarySw : dept.summaryEn}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[var(--accent)] shrink-0">
                    {members.length} {members.length === 1 ? 'member' : 'members'}
                  </span>
                </div>

                <div
                  className={
                    isExecutiveSolo
                      ? 'grid grid-cols-1 gap-4'
                      : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
                  }
                >
                  {members.map((member) => {
                    const isCopied = copiedId === member.id;
                    return (
                      <Surface
                        key={member.id}
                        as="article"
                        className={`p-5 flex flex-col justify-between gap-4 ${
                          dept.id === 'ceo' ? 'bg-[var(--sage-soft)]/35 border-[var(--accent)]/35' : ''
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start gap-3 sm:gap-4">
                            {/* Passport-size Photo Area (35:45 aspect ratio) — ready for official staff portrait */}
                            <div
                              data-testid={`team-passport-slot-${member.id}`}
                              className={`shrink-0 rounded-md border bg-[var(--canvas)] p-1 shadow-xs ${
                                dept.id === 'ceo' || dept.id === 'board_members'
                                  ? 'border-[var(--accent)]/40'
                                  : 'border-[var(--border)]'
                              } ${isExecutiveSolo ? 'w-[96px] sm:w-[106px]' : 'w-[84px] sm:w-[92px]'}`}
                            >
                              <div className="relative w-full aspect-[35/45] overflow-hidden rounded-[4px] bg-[var(--surface-muted)] border border-[var(--border)]/60">
                                {!lowBandwidth && member.photoUrl ? (
                                  <Image
                                    src={member.photoUrl}
                                    alt={`Passport portrait mock-up for ${member.name}, ${member.title}`}
                                    fill
                                    sizes="112px"
                                    unoptimized={member.photoUrl.endsWith('.svg')}
                                    className="object-cover object-top"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div
                                    aria-label={`Passport photo placeholder for ${member.name}`}
                                    className={`w-full h-full flex flex-col items-center justify-center gap-1 text-center p-1 ${
                                      dept.id === 'ceo' || dept.id === 'board_members'
                                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                                        : 'bg-[var(--sage-soft)] text-[var(--accent)]'
                                    }`}
                                  >
                                    <span className="text-base font-semibold font-mono">
                                      {member.initials.slice(0, 2)}
                                    </span>
                                    <span className="text-[9px] uppercase tracking-wide opacity-80 leading-tight">
                                      Passport Photo
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="mt-1 text-center text-[9px] font-mono text-[var(--ink-muted)] leading-none tracking-tight">
                                {member.photoIsMockup
                                  ? language === 'sw'
                                    ? 'Picha · Mfano'
                                    : 'Passport · Mock-up'
                                  : language === 'sw'
                                    ? 'Picha Rasmi'
                                    : 'Staff Portrait'}
                              </div>
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="text-base font-semibold text-[var(--ink)] leading-snug break-words">
                                {member.name}
                              </h3>
                              <p className="text-xs font-medium text-[var(--accent)] mt-0.5 break-words">
                                {member.title}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--ink-muted)]">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3" aria-hidden="true" />
                                  {member.location}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  Since {member.sinceYear}
                                </span>
                              </div>
                            </div>
                          </div>

                          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                            {member.bio}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[var(--border)] space-y-2">
                          <div className="text-xs text-[var(--ink-muted)]">
                            <span className="font-medium text-[var(--ink)]">Focus: </span>
                            {member.focusAreas.join(' · ')}
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono text-[var(--ink-muted)] truncate">
                              {member.email}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyEmail(member.id, member.email, member.name)
                              }
                              className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Copy Email</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </Surface>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   4. PEACENET KENYA — SOCIALS PAGE (X, INSTAGRAM, FACEBOOK, LINKEDIN)
   ========================================================================== */
export function PeaceNetSocialsPage({
  language,
  onNavigate,
  onNotify,
}: {
  language: LanguageCode;
  onNavigate: (section: WorkspaceSection) => void;
  onNotify?: (message: string) => void;
}) {
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatformId | 'all'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [draftPlatform, setDraftPlatform] = useState<SocialPlatformId>('x');
  const [draftText, setDraftText] = useState(
    'PeaceNet Kenya community dialogue update: Local elders, women peacebuilders, and CSO partners are collaborating for peaceful county corridors. #PeaceNetKenya #AmaniKenya #SDG16'
  );

  const visiblePosts = useMemo(
    () => filterSocialPosts(PEACENET_SOCIAL_POSTS, selectedPlatform),
    [selectedPlatform]
  );

  const handleCopy = async (key: string, text: string, notice: string) => {
    await copyToClipboardSafe(text);
    setCopiedKey(key);
    onNotify?.(notice);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const charLimit = draftPlatform === 'x' ? 280 : draftPlatform === 'instagram' ? 2200 : 3000;

  return (
    <div className="space-y-8">
      <SectionHeader
        title={
          language === 'sw'
            ? 'Mitandao Rasmi ya Kijamii ya PeaceNet Kenya'
            : 'PeaceNet Kenya Official Socials'
        }
        description={
          language === 'sw'
            ? 'Ungana nasi kupitia X, Instagram, Facebook, na LinkedIn kwa taarifa za amani za kaunti, mabaraza ya moja kwa moja na tafiti za sera.'
            : 'Official PeaceNet Kenya channels across X, Instagram, Facebook, and LinkedIn—sharing verified county peace accords, bilingual community forums, and SDG 16 impact reports.'
        }
      />

      {/* 4 Official Platform Cards: X, Instagram, Facebook, LinkedIn */}
      <section aria-label="Official PeaceNet Kenya social channels" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {PEACENET_SOCIAL_CHANNELS.map((channel) => {
          const Icon = SOCIAL_ICONS[channel.id];
          const isCopied = copiedKey === `handle-${channel.id}`;
          return (
            <Surface key={channel.id} as="article" className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-md bg-[var(--sage-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-[var(--ink)] leading-tight">
                        {channel.name}
                      </h2>
                      <div className="text-xs font-mono text-[var(--accent)]">
                        {channel.handle}
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-xs font-medium text-[var(--ink)] leading-snug">
                  {channel.tagline}
                </p>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  {channel.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--border)] space-y-3">
                <div className="text-[11px] text-[var(--ink-muted)] space-y-0.5">
                  <div className="font-mono text-[var(--ink)]">{channel.audienceCount}</div>
                  <div>
                    {channel.cadence} · {channel.primaryLanguage}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={channel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[var(--accent)] text-[var(--accent-ink)] hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    <span>Visit {channel.name.split(' ')[0]}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        `handle-${channel.id}`,
                        `${channel.handle} (${channel.url})`,
                        `Copied PeaceNet Kenya ${channel.name} handle and link.`
                      )
                    }
                    aria-label={`Copy ${channel.name} handle`}
                    className="px-2.5 py-2 text-xs rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </Surface>
          );
        })}
      </section>

      {/* Curated Cross-Platform Community Dispatches */}
      <section aria-label="Latest PeaceNet Kenya social dispatches" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              {language === 'sw' ? 'Taarifa za Karibuni Mitandaoni' : 'Recent Community Dispatches'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Filter PeaceNet Kenya updates by channel across X, Instagram, Facebook, and LinkedIn.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter social dispatches by platform">
            {(
              [
                { id: 'all', label: `All Channels (${PEACENET_SOCIAL_POSTS.length})` },
                { id: 'x', label: 'X' },
                { id: 'instagram', label: 'Instagram' },
                { id: 'facebook', label: 'Facebook' },
                { id: 'linkedin', label: 'LinkedIn' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedPlatform(tab.id)}
                aria-pressed={selectedPlatform === tab.id}
                className={`px-3 py-1.5 text-xs rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
                  selectedPlatform === tab.id
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-medium'
                    : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visiblePosts.map((post) => {
            const channel = PEACENET_SOCIAL_CHANNELS.find((c) => c.id === post.platform)!;
            const Icon = SOCIAL_ICONS[post.platform];
            const isCopied = copiedKey === `post-${post.id}`;
            return (
              <Surface key={post.id} as="article" className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {channel.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{post.handle}</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.publishedLabel}</span>
                  </div>

                  <h3 className="text-base font-semibold text-[var(--ink)] leading-snug">
                    {post.headline}
                  </h3>
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{post.body}</p>
                  <p className="text-xs font-mono text-[var(--accent)]">
                    {post.hashtags.join(' ')}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--ink-muted)] font-mono tabular-nums">
                    {post.engagementSummary}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate(post.linkedSection)}
                      className="text-[var(--accent)] font-medium hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Open Module
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          `post-${post.id}`,
                          `${post.headline}\n\n${post.body}\n${post.hashtags.join(' ')}\nVia ${channel.url}`,
                          `Copied ${channel.name} dispatch to clipboard for sharing.`
                        )
                      }
                      className="inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Share Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </Surface>
            );
          })}
        </div>
      </section>

      {/* Communications Desk Bulletin Helper */}
      <Surface className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div>
            <h3 className="text-base font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Kisaidizi cha Kuandaa Ujumbe wa Mitandao ya Jamii'
                : 'Share a PeaceNet Kenya Community Bulletin'}
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Draft and copy a channel-formatted peace update for X, Instagram, Facebook, or LinkedIn.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PEACENET_SOCIAL_CHANNELS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setDraftPlatform(ch.id)}
                aria-pressed={draftPlatform === ch.id}
                className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                  draftPlatform === ch.id
                    ? 'bg-[var(--ink)] text-[var(--surface)] border-[var(--ink)] font-medium'
                    : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]'
                }`}
              >
                {ch.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          aria-label="Draft PeaceNet Kenya social bulletin"
          className="w-full px-3.5 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] leading-relaxed"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className={`text-xs font-mono tabular-nums ${
              draftText.length > charLimit ? 'text-[var(--ochre)] font-semibold' : 'text-[var(--ink-muted)]'
            }`}
          >
            {draftText.length} / {charLimit} characters ({draftPlatform.toUpperCase()})
          </span>
          <Button
            variant="primary"
            size="sm"
            onClick={() =>
              void handleCopy(
                'custom-draft',
                draftText,
                `Copied ${draftPlatform.toUpperCase()} community bulletin to clipboard.`
              )
            }
          >
            {copiedKey === 'custom-draft' ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedKey === 'custom-draft' ? 'Bulletin Copied' : 'Copy Formatted Post'}</span>
          </Button>
        </div>
      </Surface>
    </div>
  );
}
