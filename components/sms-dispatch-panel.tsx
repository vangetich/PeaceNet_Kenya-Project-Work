'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  FileSpreadsheet,
  Lock,
  Radio,
  Send,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { SecurityAuditEntry } from '@/lib/audit-log';
import { ALL_47_KENYA_COUNTIES, findKenyaCounty47 } from '@/lib/kenya-counties-47';
import { stripMonitorPii } from '@/lib/nerve-centre';
import { canPerformAction } from '@/lib/rbac';
import {
  buildSmsDispatchCsv,
  buildSmsDispatchFilename,
  triggerBrowserDownload,
} from '@/lib/report-export';
import {
  computeSmsSegments,
  KENYA_TASKFORCE_PRESETS,
  type SmsDispatchRecord,
} from '@/lib/sms-dispatch';
import type { LanguageCode, ReportPriority, UserRole } from '@/lib/types';
import { formatEastAfricaTime } from '@/lib/utils';
import { Button, Surface } from './ui/primitives';

interface GatewayStatusInfo {
  gateway: string;
  configured: boolean;
  environment: 'production' | 'sandbox';
  senderIdConfigured: boolean;
}

const EMERGENCY_BROADCAST_TEMPLATES = [
  {
    id: 'tpl_borehole',
    label: 'Borehole Queue Mediation',
    urgency: 'urgent' as ReportPriority,
    message:
      'PEACENET ALERT: Borehole queue congestion reported. Elders & Women Water Chairs convening 4:00 PM dialogue circle at ward water point. Keep youth corridors calm.',
  },
  {
    id: 'tpl_rumour',
    label: 'Market Rumour Fact-Check',
    urgency: 'elevated' as ReportPriority,
    message:
      'PEACENET CALM FACT-CHECK: Market stall chairs & Inter-Faith Desk confirm trading remains OPEN tomorrow. Disregard unverified voice clips; verify with local peace monitors.',
  },
  {
    id: 'tpl_corridor',
    label: 'Women Safe Corridor Escort',
    urgency: 'urgent' as ReportPriority,
    message:
      'PEACENET SAFE CORRIDOR: Evening market footpath stewards & boda-boda peace leads requested along main market junction 6:00 PM - 8:30 PM. Confidential 1195 desk active.',
  },
];

export function SmsDispatchPanel({
  role,
  language,
  isOnline,
  smsDispatches,
  auditLogs,
  onDispatchSms,
  onNotify,
}: {
  role: UserRole;
  language: LanguageCode;
  isOnline: boolean;
  smsDispatches: SmsDispatchRecord[];
  auditLogs: SecurityAuditEntry[];
  onDispatchSms: (input: {
    county: string;
    constituency: string;
    urgency: ReportPriority;
    message: string;
    recipientsInput: string;
    taskforcePresetId?: string;
    forceOfflineQueue?: boolean;
  }) => Promise<{
    ok: boolean;
    dispatch?: SmsDispatchRecord;
    gatewayNote?: string;
    error?: string;
  }>;
  onNotify?: (message: string) => void;
}) {
  const canDispatch = canPerformAction(role, 'dispatch_emergency_sms');
  const canViewAudit = canPerformAction(role, 'view_audit_logs');

  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatusInfo>({
    gateway: "Africa's Talking Messaging v1",
    configured: false,
    environment: 'sandbox',
    senderIdConfigured: false,
  });

  const [presetId, setPresetId] = useState<string>(KENYA_TASKFORCE_PRESETS[0].id);
  const [county, setCounty] = useState<string>(KENYA_TASKFORCE_PRESETS[0].county);
  const [constituency, setConstituency] = useState<string>(
    findKenyaCounty47(KENYA_TASKFORCE_PRESETS[0].county)?.constituencies[0] ?? 'Tiaty'
  );
  const [urgency, setUrgency] = useState<ReportPriority>('urgent');
  const [recipientsInput, setRecipientsInput] = useState<string>(
    KENYA_TASKFORCE_PRESETS[0].defaultContacts.join(', ')
  );
  const [message, setMessage] = useState<string>(EMERGENCY_BROADCAST_TEMPLATES[0].message);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [historyCountyFilter, setHistoryCountyFilter] = useState<string>('all');

  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    void fetch('/api/sms/dispatch')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GatewayStatusInfo | null) => {
        if (!cancelled && data) {
          setGatewayStatus(data);
        }
      })
      .catch(() => {
        // Offline / fallback mode stays cleanly in sandbox indicator
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  const countyDef = useMemo(
    () => findKenyaCounty47(county) ?? ALL_47_KENYA_COUNTIES[29],
    [county]
  );

  const piiPreview = useMemo(() => stripMonitorPii(message), [message]);
  const segmentCount = useMemo(() => computeSmsSegments(piiPreview.sanitizedText), [piiPreview]);
  const parsedRecipientCount = useMemo(
    () =>
      recipientsInput
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean).length,
    [recipientsInput]
  );

  const filteredDispatches = useMemo(() => {
    if (historyCountyFilter === 'all') return smsDispatches;
    return smsDispatches.filter(
      (d) => d.county.toLowerCase() === historyCountyFilter.toLowerCase()
    );
  }, [historyCountyFilter, smsDispatches]);

  const dispatchCounties = useMemo(() => {
    const set = new Set<string>(smsDispatches.map((d) => d.county));
    return Array.from(set).sort();
  }, [smsDispatches]);

  const handlePresetSelect = (nextPresetId: string) => {
    setPresetId(nextPresetId);
    const preset = KENYA_TASKFORCE_PRESETS.find((p) => p.id === nextPresetId);
    if (preset) {
      setCounty(preset.county);
      const def = findKenyaCounty47(preset.county);
      if (def?.constituencies[0]) setConstituency(def.constituencies[0]);
      setRecipientsInput(preset.defaultContacts.join(', '));
    }
  };

  const handleCountySelect = (nextCounty: string) => {
    setCounty(nextCounty);
    const def = findKenyaCounty47(nextCounty);
    if (def?.constituencies[0]) setConstituency(def.constituencies[0]);
  };

  const handleSubmitDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusNote(null);
    setSubmitting(true);
    try {
      const res = await onDispatchSms({
        county,
        constituency,
        urgency,
        message,
        recipientsInput,
        taskforcePresetId: presetId !== 'custom' ? presetId : undefined,
      });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Unable to broadcast SMS dispatch.');
        return;
      }
      setStatusNote(
        res.gatewayNote ??
          `Broadcasted alert to ${res.dispatch?.recipientCount ?? 0} verified recipients.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildSmsDispatchCsv(filteredDispatches, historyCountyFilter);
    const filename = buildSmsDispatchFilename(historyCountyFilter);
    triggerBrowserDownload(csv, filename, 'text/csv;charset=utf-8');
    const msg =
      language === 'sw'
        ? `Risiti za SMS (${filename}) zimepakuliwa kama CSV.`
        : `Downloaded SMS dispatch receipts CSV (${filename}) covering ${filteredDispatches.length} broadcast batch(es).`;
    setStatusNote(msg);
    onNotify?.(msg);
  };

  return (
    <div className="space-y-6" data-testid="sms-dispatch-module">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Outbound Emergency SMS Compose Form */}
        <Surface className="lg:col-span-7 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[var(--border)]">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Africa&apos;s Talking Outbound Emergency Broadcast</span>
              </div>
              <h2 className="text-lg font-semibold text-[var(--ink)]">
                {language === 'sw'
                  ? 'Tuma Tahadhari ya Dharura kwa Vikosi vya Amani (SMS)'
                  : 'Broadcast Emergency SMS to Verified County Taskforces'}
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Transmit rapid de-escalation advisories via{' '}
                <span className="font-mono">POST /api/sms/dispatch</span>. PII is automatically scrubbed, MSISDNs are masked in receipts, and offline sends queue into IndexedDB.
              </p>
            </div>

            <div className="shrink-0 text-right space-y-1">
              <span
                data-testid="sms-gateway-mode-badge"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono font-medium border ${
                  !isOnline
                    ? 'bg-[var(--ochre-soft)] text-[var(--ochre)] border-[var(--ochre)]/30'
                    : gatewayStatus.configured
                      ? 'bg-[var(--sage-soft)] text-[var(--accent)] border-[var(--accent)]/30'
                      : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)]'
                }`}
              >
                {!isOnline ? (
                  <>
                    <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Offline PWA Outbox</span>
                  </>
                ) : gatewayStatus.configured ? (
                  <>
                    <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Live AT ({gatewayStatus.environment})</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>AT Sandbox Preview</span>
                  </>
                )}
              </span>
            </div>
          </div>

          {!canDispatch ? (
            <div
              role="alert"
              data-testid="sms-dispatch-rbac-notice"
              className="p-4 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/35 flex items-start gap-3 text-xs text-[var(--ink)]"
            >
              <Lock className="w-4 h-4 text-[var(--ochre)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-[var(--ochre)]">
                  RBAC Safeguard: Outbound SMS Broadcast Restricted
                </p>
                <p className="text-[var(--ink-muted)] leading-relaxed">
                  Your current role (<span className="font-mono">{role}</span>) does not have permission to broadcast emergency SMS alerts. Sign in with an authorized{' '}
                  <span className="font-semibold text-[var(--ink)]">Field Monitor</span>,{' '}
                  <span className="font-semibold text-[var(--ink)]">CSO / CBO Partner</span>, or{' '}
                  <span className="font-semibold text-[var(--ink)]">Secretariat Admin</span> account to dispatch emergency SMS alerts.
                </p>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSubmitDispatch(e)}
              data-testid="sms-dispatch-form"
              className="space-y-4"
              noValidate
            >
              {/* Quick message templates */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[var(--ink-muted)]">
                  Load Rapid De-escalation SMS Template:
                </span>
                <div className="flex flex-wrap gap-2">
                  {EMERGENCY_BROADCAST_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setMessage(tpl.message);
                        setUrgency(tpl.urgency);
                      }}
                      className="px-2.5 py-1.5 rounded-md text-xs border border-[var(--border)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)] text-[var(--ink)] cursor-pointer transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="sms-taskforce-preset" className="block text-xs font-medium text-[var(--ink)]">
                    County Peace Taskforce Group
                  </label>
                  <select
                    id="sms-taskforce-preset"
                    data-testid="sms-taskforce-preset"
                    value={presetId}
                    onChange={(e) => handlePresetSelect(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {KENYA_TASKFORCE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.county}: {preset.label} ({preset.recipientCount})
                      </option>
                    ))}
                    <option value="custom">Custom Kenyan +254 Recipients</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="sms-dispatch-urgency" className="block text-xs font-medium text-[var(--ink)]">
                    Alert Urgency Tier
                  </label>
                  <select
                    id="sms-dispatch-urgency"
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as ReportPriority)}
                    className="w-full px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    <option value="observe">Observe (Community Watch)</option>
                    <option value="elevated">Elevated (Dialogue Mobilization)</option>
                    <option value="urgent">Urgent (Immediate De-escalation)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="sms-dispatch-county" className="block text-xs font-medium text-[var(--ink)]">
                    Target Kenyan County (All 47)
                  </label>
                  <select
                    id="sms-dispatch-county"
                    value={county}
                    onChange={(e) => handleCountySelect(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_47_KENYA_COUNTIES.map((c) => (
                      <option key={c.code} value={c.county}>
                        {c.code} · {c.county} ({c.region})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="sms-dispatch-const" className="block text-xs font-medium text-[var(--ink)]">
                    Constituency
                  </label>
                  <select
                    id="sms-dispatch-const"
                    value={constituency}
                    onChange={(e) => setConstituency(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {countyDef.constituencies.map((cName) => (
                      <option key={cName} value={cName}>
                        {cName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="sms-dispatch-recipients" className="block text-xs font-medium text-[var(--ink)]">
                    Kenyan Recipient Numbers (+2547XXXXXXXX or 07XXXXXXXX)
                  </label>
                  <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                    {parsedRecipientCount} number{parsedRecipientCount === 1 ? '' : 's'}
                  </span>
                </div>
                <textarea
                  id="sms-dispatch-recipients"
                  data-testid="sms-dispatch-recipients"
                  rows={2}
                  value={recipientsInput}
                  onChange={(e) => setRecipientsInput(e.target.value)}
                  placeholder="+254722104812, +254710449034"
                  className="w-full px-3 py-2 text-xs font-mono rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="sms-dispatch-message" className="block text-xs font-medium text-[var(--ink)]">
                    Emergency SMS Body (Auto-Scrubbed for PII)
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                    {piiPreview.sanitizedText.length}/480 chars · {segmentCount} GSM seg · Est. KES{' '}
                    {(Math.max(1, parsedRecipientCount) * Math.max(1, segmentCount) * 0.8).toFixed(2)}
                  </span>
                </div>
                <textarea
                  id="sms-dispatch-message"
                  data-testid="sms-dispatch-message"
                  rows={3}
                  maxLength={480}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] leading-relaxed"
                />
                {piiPreview.hadPii && (
                  <p className="text-[11px] text-[var(--ochre)] font-medium">
                    Monitor Safety Notice: Sensitive identifier(s) detected ({piiPreview.detectedTypes.join(', ')}) and will be automatically redacted before carrier transmission.
                  </p>
                )}
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-[var(--ochre)]">
                  {errorMsg}
                </p>
              )}

              {statusNote && (
                <div
                  role="status"
                  data-testid="sms-dispatch-status"
                  className="p-3 rounded-md bg-[var(--sage-soft)]/70 border border-[var(--accent)]/30 text-xs text-[var(--accent)] font-medium flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{statusNote}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Numbers are masked in audit receipts (<span className="font-mono">+2547•••4812</span>).
                </span>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={submitting}
                  data-testid="sms-dispatch-submit-btn"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Transmitting...'
                      : isOnline
                        ? 'Dispatch Emergency SMS Broadcast'
                        : 'Queue Emergency SMS Offline'}
                  </span>
                </Button>
              </div>
            </form>
          )}
        </Surface>

        {/* Right 5 cols: Security Audit Trail Viewer */}
        <Surface className="lg:col-span-5 p-5 space-y-4" data-testid="security-audit-trail">
          <div className="pb-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Security &amp; Safeguarding Audit Trail
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Append-only log of PII scrubbing, EXIF removal, SMS dispatches, and RBAC checks.
              </p>
            </div>
            <span className="text-[11px] font-mono text-[var(--accent)] shrink-0">
              {auditLogs.length} events
            </span>
          </div>

          {!canViewAudit ? (
            <p className="text-xs text-[var(--ink-muted)]">
              Audit trail visibility requires Field Monitor, CSO Partner, or Policy Researcher role context.
            </p>
          ) : (
            <ul className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {auditLogs.slice(0, 12).map((entry) => (
                <li
                  key={entry.id}
                  className="p-2.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        entry.severity === 'warning'
                          ? 'text-[var(--ochre)]'
                          : entry.severity === 'safeguard'
                            ? 'text-[var(--accent)]'
                            : 'text-[var(--ink)]'
                      }`}
                    >
                      {entry.action}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                      {formatEastAfricaTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                    {entry.summary}
                  </p>
                  <div className="text-[10px] font-mono text-[var(--ink-muted)]">
                    role: {entry.actorRole}
                    {entry.county ? ` · ${entry.county}` : ''} · {entry.targetCollection}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>

      {/* Bottom full-width: Dispatch Broadcast History & Delivery Receipts CSV Export */}
      <Surface className="p-5 sm:p-6 space-y-4" data-testid="sms-dispatch-history">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
          <div>
            <h3 className="text-base font-semibold text-[var(--ink)]">
              SMS Dispatch History &amp; Delivery Confirmation Receipts
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Verified carrier &amp; sandbox delivery logs with masked recipient numbers for county coordination accountability.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Filter SMS dispatch receipts by county"
              value={historyCountyFilter}
              onChange={(e) => setHistoryCountyFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              <option value="all">All Counties ({smsDispatches.length})</option>
              {dispatchCounties.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <Button
              variant="secondary"
              size="sm"
              data-testid="export-sms-receipts-csv-btn"
              onClick={handleExportCsv}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Export Receipts CSV</span>
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          {filteredDispatches.map((dispatch) => (
            <article
              key={dispatch.id}
              className="p-4 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--ink)]">
                    {dispatch.county} · {dispatch.constituency}
                  </span>
                  <span className="text-[var(--ink-muted)]">({dispatch.taskforceLabel})</span>
                  <span
                    className={`font-mono text-[11px] font-medium ${
                      dispatch.urgency === 'urgent' ? 'text-[var(--ochre)]' : 'text-[var(--accent)]'
                    }`}
                  >
                    {dispatch.urgency.toUpperCase()}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                    · {dispatch.channel.replace(/_/g, ' ')}
                  </span>
                  {dispatch.syncState === 'queued' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ochre)]">
                      <CloudOff className="w-3 h-3" aria-hidden="true" />
                      Queued offline
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                  {dispatch.senderAlias} · {formatEastAfricaTime(dispatch.dispatchedAt)}
                </span>
              </div>

              <p className="text-xs text-[var(--ink)] bg-[var(--surface)] p-3 rounded border border-[var(--border)] leading-relaxed">
                {dispatch.messageBody}
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[11px] text-[var(--ink-muted)]">
                      <th className="py-1.5 pr-3 font-medium">Recipient (Masked)</th>
                      <th className="py-1.5 pr-3 font-medium">Delivery Status</th>
                      <th className="py-1.5 pr-3 font-medium">Status Code</th>
                      <th className="py-1.5 pr-3 font-medium">AT Message ID</th>
                      <th className="py-1.5 pr-3 font-medium">Cost</th>
                      <th className="py-1.5 font-medium">Timestamp (EAT)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]/60 font-mono text-[11px]">
                    {dispatch.receipts.map((receipt) => (
                      <tr key={receipt.messageId}>
                        <td className="py-1.5 pr-3 text-[var(--ink)]">{receipt.recipientMasked}</td>
                        <td
                          className={`py-1.5 pr-3 font-semibold ${
                            receipt.status === 'Delivered' || receipt.status === 'Sent'
                              ? 'text-[var(--accent)]'
                              : receipt.status === 'Failed'
                                ? 'text-[var(--ochre)]'
                                : 'text-[var(--slate-accent)]'
                          }`}
                        >
                          {receipt.status.replace(/_/g, ' ')}
                        </td>
                        <td className="py-1.5 pr-3 text-[var(--ink-muted)]">{receipt.statusCode}</td>
                        <td className="py-1.5 pr-3 text-[var(--ink-muted)]">{receipt.messageId}</td>
                        <td className="py-1.5 pr-3 text-[var(--ink)]">{receipt.costKes}</td>
                        <td className="py-1.5 text-[var(--ink-muted)]">
                          {formatEastAfricaTime(receipt.deliveredAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
        </div>
      </Surface>
    </div>
  );
}
