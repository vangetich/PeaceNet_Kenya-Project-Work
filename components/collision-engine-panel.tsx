'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  GitMerge,
  MapPin,
  Users,
} from 'lucide-react';
import { computeReportCollisions } from '@/lib/collision-engine';
import { TRANSLATIONS } from '@/lib/i18n';
import { formatNumber } from '@/lib/utils';
import { canPerformAction } from '@/lib/rbac';
import type {
  BackendCollisionAnalysisResult,
  CoalitionProject,
  CollaborationTask,
  CollaborationTaskStatus,
  CollisionLink,
  CollisionRecommendation,
  FieldReport,
  InclusiveForum,
  LanguageCode,
  Organization,
  UserRole,
} from '@/lib/types';
import { Button, SectionHeader, SegmentedControl, Surface } from './ui/primitives';

const NEXT_TASK_STATUS: Record<CollaborationTaskStatus, CollaborationTaskStatus | null> = {
  proposed: 'assigned',
  assigned: 'in_progress',
  in_progress: 'completed',
  completed: null,
};

const TASK_ACTION_LABELS: Record<
  Exclude<CollaborationTaskStatus, 'completed'>,
  { en: string; sw: string }
> = {
  proposed: { en: 'Assign to Partner', sw: 'Kikabidhi Mshirika' },
  assigned: { en: 'Start Field Action', sw: 'Anza Utekelezaji' },
  in_progress: { en: 'Mark Completed', sw: 'Kamilisha Kazi' },
};

export function CollisionEnginePanel({
  reports,
  organizations,
  projects,
  forums,
  collisions,
  collaborationTasks,
  lastAnalysisResult,
  role,
  language,
  onRunBackendAnalysis,
  onActivateCollision,
  onAdvanceTaskStatus,
  onToggleTaskChecklist,
  compact = false,
}: {
  reports: FieldReport[];
  organizations: Organization[];
  projects: CoalitionProject[];
  forums: InclusiveForum[];
  collisions: CollisionLink[];
  collaborationTasks: CollaborationTask[];
  lastAnalysisResult: BackendCollisionAnalysisResult | null;
  role: UserRole;
  language: LanguageCode;
  onRunBackendAnalysis: (report: FieldReport) => Promise<BackendCollisionAnalysisResult>;
  onActivateCollision: (rec: CollisionRecommendation) => Promise<CollisionLink>;
  onAdvanceTaskStatus: (taskId: string, nextStatus: CollaborationTaskStatus) => Promise<void>;
  onToggleTaskChecklist: (taskId: string, checklistId: string) => Promise<void>;
  compact?: boolean;
}) {
  const t = TRANSLATIONS[language];
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [analyzingReportId, setAnalyzingReportId] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<'all' | CollaborationTaskStatus>('all');
  const canActivate = canPerformAction(role, 'activate_collision');

  const recommendations = useMemo(() => {
    const linkedReportIds = new Set(
      collisions.filter((c) => c.sourceType === 'field_report').map((c) => c.sourceId)
    );
    return reports
      .filter((r) => r.status !== 'resolved' && !linkedReportIds.has(r.id))
      .map((report) => computeReportCollisions(report, organizations, projects, forums))
      .filter((rec): rec is CollisionRecommendation => rec !== null)
      .sort((a, b) => b.synergyScore - a.synergyScore);
  }, [collisions, forums, organizations, projects, reports]);

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'all') return collaborationTasks;
    return collaborationTasks.filter((task) => task.status === taskFilter);
  }, [collaborationTasks, taskFilter]);

  const handleActivate = async (rec: CollisionRecommendation) => {
    setActivatingId(rec.id);
    try {
      await onActivateCollision(rec);
    } finally {
      setActivatingId(null);
    }
  };

  const handleAnalyze = async (report: FieldReport) => {
    setAnalyzingReportId(report.id);
    try {
      await onRunBackendAnalysis(report);
    } finally {
      setAnalyzingReportId(null);
    }
  };

  const visibleRecs = compact ? recommendations.slice(0, 2) : recommendations;
  const visibleTasks = compact ? filteredTasks.slice(0, 2) : filteredTasks;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.sections.collisionEngineTitle}
        description={t.sections.collisionEngineDesc}
      />

      {/* Latest Backend Analysis Run Summary */}
      {lastAnalysisResult && (
        <Surface className="p-4 bg-[var(--sage-soft)]/70 border-[var(--accent)]/30 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[var(--ink)]">
            <Cpu className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">
                {lastAnalysisResult.source === 'backend_api'
                  ? language === 'sw'
                    ? 'Huduma ya Nyuma ya TypeScript'
                    : 'Backend TS Service'
                  : language === 'sw'
                    ? 'Injini ya Kifaa (Nje ya Mtandao)'
                    : 'Offline Local Engine'}
              </strong>{' '}
              — {lastAnalysisResult.county} ({lastAnalysisResult.region}):{' '}
              {lastAnalysisResult.matchedOrgCount} CSOs · {lastAnalysisResult.matchedProjectCount}{' '}
              coalition project · {lastAnalysisResult.collaborationTasks.length}{' '}
              {language === 'sw' ? 'kazi zimeundwa' : 'collaboration tasks generated'}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[var(--ink-muted)]">
            v{lastAnalysisResult.engineVersion}
          </span>
        </Surface>
      )}

      {/* Live Unlinked Peace Service Operations Recommendations */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-semibold text-[var(--ink)]">
            {language === 'sw'
              ? 'Mapendekezo ya Moja kwa Moja ya Operesheni za Amani'
              : 'Live Peace Service Operations Recommendations'}
          </h3>
          <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
            {recommendations.length}{' '}
            {language === 'sw' ? 'tayari kuunganishwa' : 'ready for dispatch'}
          </span>
        </div>

        {visibleRecs.length === 0 ? (
          <Surface className="p-6 text-sm text-[var(--ink-muted)]">
            {language === 'sw'
              ? 'Ishara zote za nyanjani zimeunganishwa na vikosi vya mazungumzo. Wasilisha ripoti mpya ili kuanzisha Operesheni mpya ya Huduma za Amani.'
              : 'Every open field signal is currently linked to a local dialogue taskforce. Log a new field signal to generate a fresh Peace Service Operations match.'}
          </Surface>
        ) : (
          <div className="space-y-4">
            {visibleRecs.map((rec) => {
              const title = language === 'sw' ? rec.emergentTitleSw : rec.emergentTitle;
              const rationale = language === 'sw' ? rec.rationaleSw : rec.rationaleEn;

              return (
                <Surface key={rec.id} as="article" className="p-5 sm:p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-3 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)]">
                        <span className="font-semibold text-[var(--ochre)]">
                          {language === 'sw'
                            ? `Operesheni za Amani · ${rec.synergyScore}/100`
                            : `Peace Service Operations · ${rec.synergyScore}/100`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{rec.sourceReport.county} County</span>
                        <span aria-hidden="true">·</span>
                        <span>{rec.emergentType.replace(/_/g, ' ')}</span>
                      </div>

                      <h4 className="text-lg font-semibold text-[var(--ink)] leading-snug">
                        {title}
                      </h4>

                      {/* Animated 1+1=3 Collision Synthesis Bridge */}
                      <div
                        data-testid={`collision-bridge-${rec.id}`}
                        className="pt-2 border-t border-[var(--border)] space-y-2.5"
                      >
                        <div className="hidden md:flex items-center gap-2 text-[11px] font-mono text-[var(--ink-muted)]">
                          <span className="text-[var(--ochre)] font-semibold">1 · Field Signal</span>
                          <svg
                            viewBox="0 0 120 14"
                            className="flex-1 h-3.5 overflow-visible"
                            aria-hidden="true"
                          >
                            <path
                              d="M 2 7 Q 60 1 118 7"
                              fill="none"
                              stroke="var(--ochre)"
                              strokeOpacity="0.22"
                              strokeWidth="3"
                            />
                            <path
                              d="M 2 7 Q 60 1 118 7"
                              fill="none"
                              stroke="var(--ochre)"
                              strokeWidth="1.6"
                              className="collision-arc-flow"
                            />
                            <circle r="2.6" fill="var(--ochre)">
                              <animateMotion dur="2.4s" repeatCount="indefinite" path="M 2 7 Q 60 1 118 7" />
                            </circle>
                          </svg>
                          <span className="text-[var(--ink)] font-semibold">+ 1 · Local CSO Taskforce</span>
                          <svg
                            viewBox="0 0 120 14"
                            className="flex-1 h-3.5 overflow-visible"
                            aria-hidden="true"
                          >
                            <path
                              d="M 2 7 Q 60 13 118 7"
                              fill="none"
                              stroke="var(--accent)"
                              strokeOpacity="0.22"
                              strokeWidth="3"
                            />
                            <path
                              d="M 2 7 Q 60 13 118 7"
                              fill="none"
                              stroke="var(--accent)"
                              strokeWidth="1.8"
                              className="collision-arc-flow"
                            />
                            <circle r="2.6" fill="var(--accent)">
                              <animateMotion dur="2.1s" repeatCount="indefinite" path="M 2 7 Q 60 13 118 7" />
                            </circle>
                          </svg>
                          <span className="text-[var(--accent)] font-semibold">= 3 · Peace Accord</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <div className="text-xs font-medium text-[var(--ink-muted)]">
                              {language === 'sw' ? 'Hatua 1 · Ishara ya Nyanjani' : 'Input · Field Signal'}
                            </div>
                            <p className="mt-1 text-sm font-medium text-[var(--ink)]">
                              {rec.sourceReport.title}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                              {rec.sourceReport.subCounty} · {rec.sourceReport.channel.replace('_', '/')}
                            </p>
                          </div>

                          <div>
                            <div className="text-xs font-medium text-[var(--ink-muted)]">
                              {language === 'sw' ? 'Hatua 2 · Washirika wa Karibu' : 'Match · Local CSOs & Projects'}
                            </div>
                            <ul className="mt-1 space-y-1">
                              {rec.matchedOrganizations.map(({ org, distanceKm }) => (
                                <li key={org.id} className="text-sm text-[var(--ink)]">
                                  <span className="font-medium">{org.name}</span>{' '}
                                  <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                                    ({distanceKm} km)
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <div className="text-xs font-medium text-[var(--accent)]">
                              {language === 'sw' ? 'Matokeo · Hatua Mpya ya Amani' : 'Outcome · Emergent Peace Action'}
                            </div>
                            <p className="mt-1 text-xs text-[var(--ink)] leading-relaxed">
                              {rationale}
                            </p>
                            {(rec.matchedProject || rec.matchedForum) && (
                              <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                                {rec.matchedProject && `Linked project: ${rec.matchedProject.title}`}
                                {rec.matchedProject && rec.matchedForum && ' · '}
                                {rec.matchedForum && `Linked forum: ${rec.matchedForum.county}`}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap lg:flex-col items-stretch gap-2 shrink-0 lg:pt-2">
                      {canActivate ? (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={activatingId === rec.id}
                            onClick={() => void handleActivate(rec)}
                          >
                            <GitMerge className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {activatingId === rec.id
                                ? language === 'sw'
                                  ? 'Inaanzisha...'
                                  : 'Activating...'
                                : t.actions.activateCollision}
                            </span>
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={analyzingReportId === rec.sourceReport.id}
                            onClick={() => void handleAnalyze(rec.sourceReport)}
                          >
                            <Cpu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {analyzingReportId === rec.sourceReport.id
                                ? language === 'sw'
                                  ? 'Inachanganua...'
                                  : 'Analyzing...'
                                : language === 'sw'
                                  ? 'Changanua Kazi (API)'
                                  : 'Run Backend Analysis'}
                            </span>
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-[var(--ink-muted)]">
                          {language === 'sw'
                            ? 'Mtazamo wa umma (soma tu)'
                            : 'Public observatory (read-only)'}
                        </span>
                      )}
                    </div>
                  </div>
                </Surface>
              );
            })}
          </div>
        )}
      </div>

      {/* Emergent Cross-Module Collaboration Tasks */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Kazi za Ushirikiano za Moduli Mbalimbali'
                : 'Emergent Cross-Module Collaboration Tasks'}
            </h3>
            <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
              ({filteredTasks.length})
            </span>
          </div>

          {!compact && (
            <SegmentedControl
              label="Filter collaboration tasks by status"
              value={taskFilter}
              onChange={setTaskFilter}
              options={[
                { value: 'all', label: language === 'sw' ? 'Zote' : 'All' },
                { value: 'proposed', label: language === 'sw' ? 'Pendekezo' : 'Proposed' },
                { value: 'assigned', label: language === 'sw' ? 'Imekabidhiwa' : 'Assigned' },
                { value: 'in_progress', label: language === 'sw' ? 'Inaendelea' : 'In Progress' },
                { value: 'completed', label: language === 'sw' ? 'Imekamilika' : 'Completed' },
              ]}
            />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleTasks.map((task) => {
            const nextStatus = NEXT_TASK_STATUS[task.status];
            const completedChecks = task.checklist.filter((c) => c.done).length;
            return (
              <Surface key={task.id} as="article" className="p-4 sm:p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--accent)] capitalize">
                      {task.status.replace('_', ' ')} · {task.county} ({task.region})
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-muted)]">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {task.dueWindowHours}h window
                    </span>
                  </div>

                  <h4 className="text-sm font-semibold text-[var(--ink)] leading-snug">
                    {language === 'sw' ? task.titleSw : task.title}
                  </h4>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    {task.description}
                  </p>

                  <div className="text-[11px] text-[var(--ink-muted)] space-y-0.5 pt-1 border-t border-[var(--border)]">
                    <div>
                      <strong className="text-[var(--ink)]">
                        {language === 'sw' ? 'Mshirika: ' : 'Assigned CSO: '}
                      </strong>
                      {task.assignedOrgName}
                    </div>
                    {task.linkedProjectTitle && (
                      <div>
                        <strong className="text-[var(--ink)]">
                          {language === 'sw' ? 'Mradi wa Muungano: ' : 'Coalition Bridge: '}
                        </strong>
                        {task.linkedProjectTitle}
                      </div>
                    )}
                  </div>

                  {/* Interactive Task Checklist */}
                  <ul className="space-y-1.5 pt-1">
                    {task.checklist.map((item) => (
                      <li key={item.id} className="flex items-start gap-2 text-xs">
                        <input
                          id={`chk-${task.id}-${item.id}`}
                          type="checkbox"
                          checked={item.done}
                          onChange={() => void onToggleTaskChecklist(task.id, item.id)}
                          className="mt-0.5 rounded border-[var(--border)] accent-[var(--accent)] cursor-pointer"
                        />
                        <label
                          htmlFor={`chk-${task.id}-${item.id}`}
                          className={`cursor-pointer leading-snug ${
                            item.done ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'
                          }`}
                        >
                          {item.label}
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                    {completedChecks}/{task.checklist.length}{' '}
                    {language === 'sw' ? 'hatua' : 'steps'} ·{' '}
                    {task.generatedBy === 'backend_api' ? 'API Engine' : 'Offline Engine'}
                  </span>

                  {canActivate && nextStatus && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void onAdvanceTaskStatus(task.id, nextStatus)}
                    >
                      {language === 'sw'
                        ? TASK_ACTION_LABELS[task.status as Exclude<CollaborationTaskStatus, 'completed'>].sw
                        : TASK_ACTION_LABELS[task.status as Exclude<CollaborationTaskStatus, 'completed'>].en}
                    </Button>
                  )}
                </div>
              </Surface>
            );
          })}
        </div>
      </div>

      {/* Activated Peace Service Operations Registry */}
      {!compact && (
        <div className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between">
            <h3 className="text-base font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Sajili ya Operesheni za Huduma za Amani Zilizowashwa'
                : 'Activated Peace Service Operations Registry'}
            </h3>
            <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
              {collisions.length} {language === 'sw' ? 'operesheni hai' : 'active operations'}
            </span>
          </div>

          <Surface className="divide-y divide-[var(--border)]">
            {collisions.map((link) => (
              <div
                key={link.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1 text-[var(--accent)] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {link.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" aria-hidden="true" />
                      {link.county}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Score {link.synergyScore}/100</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
                    {link.emergentTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)] leading-relaxed max-w-3xl">
                    {link.rationale}
                  </p>
                </div>
                <div className="text-xs font-mono text-[var(--ink-muted)] whitespace-nowrap shrink-0 flex items-center gap-1.5">
                  <span>{link.sourceType.replace('_', ' ')}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{link.targetType.replace('_', ' ')}</span>
                </div>
              </div>
            ))}
          </Surface>
        </div>
      )}
    </div>
  );
}

export function OrganizationsStrip({
  organizations,
  language,
}: {
  organizations: Organization[];
  language: LanguageCode;
}) {
  return (
    <Surface className="p-5">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[var(--ink)]">
            {language === 'sw'
              ? 'Mtandao wa Mashirika Wanachama (NGO · CBO · Dini)'
              : 'Verified Member Network (NGOs · CBOs · Inter-Faith Councils)'}
          </h3>
        </div>
        <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
          {organizations.length} {language === 'sw' ? 'washirika hai' : 'active hubs across 8 regions'}
        </span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-xs text-[var(--ink-muted)]">
              <th className="py-2 pr-4 font-medium">Organization</th>
              <th className="py-2 pr-4 font-medium">Type</th>
              <th className="py-2 pr-4 font-medium">County & Region</th>
              <th className="py-2 pr-4 font-medium">Focus</th>
              <th className="py-2 text-right font-medium">Members</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {organizations.map((org) => (
              <tr key={org.id} className="hover:bg-[var(--surface-muted)]/60 transition-colors">
                <td className="py-2.5 pr-4 font-medium text-[var(--ink)]">{org.name}</td>
                <td className="py-2.5 pr-4 text-xs text-[var(--ink-muted)] capitalize">
                  {org.orgType.replace(/_/g, ' ')}
                </td>
                <td className="py-2.5 pr-4 text-xs text-[var(--ink-muted)]">
                  {org.county} · {org.region}
                </td>
                <td className="py-2.5 pr-4 text-xs text-[var(--ink-muted)]">
                  {org.focusAreas.slice(0, 2).join(' · ')}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums text-xs text-[var(--ink)]">
                  {formatNumber(org.memberCount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Surface>
  );
}
