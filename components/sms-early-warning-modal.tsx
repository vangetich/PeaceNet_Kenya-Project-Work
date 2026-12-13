'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Radio,
  Send,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { maskSenderAlias, stripMonitorPii } from '@/lib/nerve-centre';
import { validateFieldReportDraft } from '@/lib/rbac';
import { KENYA_COUNTIES } from '@/lib/seed-data';
import type {
  FieldReport,
  LanguageCode,
  ReportCategory,
  ReportPriority,
} from '@/lib/types';
import { Button } from './ui/primitives';

interface SmsPreset {
  id: string;
  label: string;
  county: string;
  subCounty: string;
  category: ReportCategory;
  priority: ReportPriority;
  fromPhone: string;
  shortcode: string;
  message: string;
}

const SMS_SIMULATION_PRESETS: SmsPreset[] = [
  {
    id: 'sms_baringo_borehole',
    label: 'Baringo Water Queue (SMS #21092)',
    county: 'Baringo',
    subCounty: 'Marigat',
    category: 'climate_water',
    priority: 'urgent',
    fromPhone: '+254722410982',
    shortcode: '21092',
    message:
      'Marigat borehole #3 queue pressure rising before noon market. Elders and youth stewards request staggered watering window.',
  },
  {
    id: 'sms_turkana_ussd',
    label: 'Turkana Loima Pasture (*384*92#)',
    county: 'Turkana',
    subCounty: 'Loima',
    category: 'cross_border',
    priority: 'elevated',
    fromPhone: '+254710884321',
    shortcode: '*384*92#',
    message:
      'Loima livestock route rumours circulating near river crossing. Women traders request inter-faith verification baraza.',
  },
  {
    id: 'sms_kisumu_stage',
    label: 'Kisumu Youth Stage Mediation (SMS)',
    county: 'Kisumu',
    subCounty: 'Kisumu Central',
    category: 'youth_inclusion',
    priority: 'elevated',
    fromPhone: '+254733902114',
    shortcode: '21092',
    message:
      'Kondele stage boda-boda stewards flagged morning fare dispute; calm dialogue facilitator needed at community hall.',
  },
  {
    id: 'sms_tana_corridor',
    label: 'Tana River Corridor Check (SMS)',
    county: 'Tana River',
    subCounty: 'Garsen',
    category: 'resource_grazing',
    priority: 'observe',
    fromPhone: '+254714552901',
    shortcode: '21092',
    message:
      'Garsen Ward 14 river beacons verified intact by farmers co-op and herding youth monitors ahead of dusk rotation.',
  },
];

export function SmsEarlyWarningModal({
  open,
  onClose,
  language,
  isOnline,
  onSubmitFieldReport,
  onOpenTriage,
}: {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  isOnline: boolean;
  onSubmitFieldReport: (input: {
    title: string;
    summary: string;
    county: string;
    subCounty: string;
    lat: number;
    lng: number;
    category: ReportCategory;
    priority: ReportPriority;
    channel: 'sms_ussd' | 'offline_pwa';
  }) => Promise<FieldReport>;
  onOpenTriage?: () => void;
}) {
  const [county, setCounty] = useState('Baringo');
  const [subCounty, setSubCounty] = useState('Marigat');
  const [category, setCategory] = useState<ReportCategory>('climate_water');
  const [priority, setPriority] = useState<ReportPriority>('urgent');
  const [senderPhone, setSenderPhone] = useState('+254722410982');
  const [shortcode, setShortcode] = useState('21092');
  const [smsBody, setSmsBody] = useState(SMS_SIMULATION_PRESETS[0].message);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<FieldReport | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const countyInfo = KENYA_COUNTIES.find((c) => c.county === county) ?? KENYA_COUNTIES[0];
  const piiCheck = stripMonitorPii(smsBody);
  const maskedAlias = maskSenderAlias(senderPhone || '+254700000000');
  const smsSegments = Math.max(1, Math.ceil(Math.max(1, smsBody.length) / 160));

  const applyPreset = (preset: SmsPreset) => {
    setCounty(preset.county);
    setSubCounty(preset.subCounty);
    setCategory(preset.category);
    setPriority(preset.priority);
    setSenderPhone(preset.fromPhone);
    setShortcode(preset.shortcode);
    setSmsBody(preset.message);
    setErrors([]);
    setSubmittedReport(null);
  };

  const handleCountyChange = (nextCounty: string) => {
    setCounty(nextCounty);
    const info = KENYA_COUNTIES.find((c) => c.county === nextCounty);
    if (info && info.subCounties.length > 0) {
      setSubCounty(info.subCounties[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedReport(null);

    const headline = `SMS (${shortcode}) · ${subCounty}, ${county}: ${piiCheck.sanitizedText.slice(0, 78)}`;
    const validationErrors = validateFieldReportDraft({
      title: headline,
      summary: piiCheck.sanitizedText,
      county,
      subCounty,
      lat: countyInfo.lat,
      lng: countyInfo.lng,
    });

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);
    setSubmitting(true);
    try {
      const created = await onSubmitFieldReport({
        title: headline,
        summary: `${piiCheck.sanitizedText} [Sender Alias: ${maskedAlias} · Gateway: ${shortcode}]`,
        county,
        subCounty,
        lat: countyInfo.lat,
        lng: countyInfo.lng,
        category,
        priority,
        channel: isOnline ? 'sms_ussd' : 'offline_pwa',
      });
      setSubmittedReport(created);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sms-simulator-modal-title"
      data-testid="sms-simulator-modal"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-lg bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 my-4 sm:my-8 max-h-[92dvh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border)]">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-md bg-[var(--sage-soft)] text-[var(--accent)] flex items-center justify-center shrink-0 mt-0.5">
              <Smartphone className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="sms-simulator-modal-title" className="text-xl font-semibold text-[var(--ink)]">
                {language === 'sw'
                  ? 'Kiigaji & Uwasilishaji wa Haraka wa Tahadhari za SMS'
                  : 'Quick-Access SMS Early Warning Simulator'}
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-muted)] leading-relaxed">
                {isOnline
                  ? language === 'sw'
                    ? 'Tuma ujumbe wa SMS/USSD wa nyanjani moja kwa moja kwenye foleni ya ukaguzi na Operesheni za Amani.'
                    : 'Simulate and submit rural SMS/USSD alerts straight from the navigation menu into triage and Peace Service Operations.'
                  : language === 'sw'
                    ? 'Hali ya nje ya mtandao: SMS itahifadhiwa kwenye IndexedDB na kusawazishwa mtandao ukirejea.'
                    : 'Offline mode active: Simulated SMS alert queues safely in IndexedDB for automatic Background Sync.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={language === 'sw' ? 'Funga' : 'Close SMS modal'}
            className="p-2 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Preset Rural SMS Templates */}
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[var(--ink-muted)]">
            {language === 'sw'
              ? 'Violezo vya Haraka vya SMS/USSD:'
              : 'Simulate a Rural Field Monitor SMS / USSD Preset:'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SMS_SIMULATION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`sms-preset-${preset.id}`}
                onClick={() => applyPreset(preset)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--sage-soft)] cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {errors.length > 0 && (
          <div
            role="alert"
            className="p-3 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/40 text-xs text-[var(--ink)] space-y-1"
          >
            <div className="flex items-center gap-1.5 font-semibold text-[var(--ochre)]">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Please review the SMS payload:</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {submittedReport && (
          <div
            role="status"
            data-testid="sms-submitted-banner"
            className="p-3.5 rounded-md bg-[var(--sage-soft)] border border-[var(--accent)]/35 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[var(--ink)]"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  {language === 'sw'
                    ? `Tahadhari ya SMS imepokelewa (${submittedReport.county})`
                    : `SMS Early Warning Logged (${submittedReport.county} / ${submittedReport.subCounty})`}
                </p>
                <p className="text-[var(--ink-muted)] mt-0.5">
                  Sender masked as <span className="font-mono">{maskedAlias}</span> · Status:{' '}
                  {submittedReport.syncState === 'queued' ? 'Queued in IndexedDB' : 'Synced & Matched'}
                </p>
              </div>
            </div>
            {onOpenTriage && (
              <Button
                variant="primary"
                size="sm"
                data-testid="sms-jump-triage-btn"
                onClick={() => {
                  onOpenTriage();
                  onClose();
                }}
              >
                <span>{language === 'sw' ? 'Nenda Kwenye Ukaguzi' : 'Open Alert Triage'}</span>
              </Button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="sms-county" className="block text-xs font-medium text-[var(--ink)] mb-1">
                {language === 'sw' ? 'Kaunti' : 'County'}
              </label>
              <select
                id="sms-county"
                value={county}
                onChange={(e) => handleCountyChange(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                {KENYA_COUNTIES.map((c) => (
                  <option key={c.county} value={c.county}>
                    {c.county} ({c.region})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sms-subcounty" className="block text-xs font-medium text-[var(--ink)] mb-1">
                {language === 'sw' ? 'Wadi / Kaunti Ndogo' : 'Sub-County / Ward'}
              </label>
              <input
                id="sms-subcounty"
                type="text"
                maxLength={64}
                value={subCounty}
                onChange={(e) => setSubCounty(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              />
            </div>

            <div>
              <label htmlFor="sms-category" className="block text-xs font-medium text-[var(--ink)] mb-1">
                {language === 'sw' ? 'Mada' : 'Theme'}
              </label>
              <select
                id="sms-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
                className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="climate_water">Climate & Water</option>
                <option value="resource_grazing">Grazing & Land</option>
                <option value="intercommunal_dialogue">Inter-Faith / Dialogue</option>
                <option value="civic_election">Civic Cohesion</option>
                <option value="youth_inclusion">Youth Inclusion</option>
                <option value="cross_border">Cross-Border Trade</option>
              </select>
            </div>

            <div>
              <label htmlFor="sms-priority" className="block text-xs font-medium text-[var(--ink)] mb-1">
                {language === 'sw' ? 'Kipaumbele' : 'Care Priority'}
              </label>
              <select
                id="sms-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ReportPriority)}
                className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="observe">Community Watch</option>
                <option value="elevated">Elevated Dialogue Need</option>
                <option value="urgent">Priority Mediation</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sms-sender-phone" className="block text-xs font-medium text-[var(--ink)] mb-1">
                {language === 'sw' ? 'Nambari ya Mwangalizi (Itafichwa)' : 'Simulated Monitor MSISDN (Auto-Masked)'}
              </label>
              <input
                id="sms-sender-phone"
                type="text"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              />
            </div>

            <div>
              <label htmlFor="sms-shortcode" className="block text-xs font-medium text-[var(--ink)] mb-1">
                {language === 'sw' ? 'Kituo cha SMS / USSD' : 'Gateway Shortcode / USSD'}
              </label>
              <select
                id="sms-shortcode"
                value={shortcode}
                onChange={(e) => setShortcode(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="21092">SMS Shortcode 21092 (Kenya)</option>
                <option value="*384*92#">USSD *384*92# (Zero-Data)</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="sms-body-input" className="text-xs font-medium text-[var(--ink)]">
                {language === 'sw' ? 'Ujumbe wa SMS wa Nyanjani' : 'SMS / USSD Field Alert Body'}
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[var(--ink-muted)]">
                {smsBody.length}/480 chars · {smsSegments} SMS segment{smsSegments > 1 ? 's' : ''}
              </span>
            </div>
            <textarea
              id="sms-body-input"
              data-testid="sms-body-input"
              rows={3}
              maxLength={480}
              value={smsBody}
              onChange={(e) => setSmsBody(e.target.value)}
              placeholder="Enter concise SMS alert observation (Kenyan phone numbers, IDs, and names are masked automatically)..."
              className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] leading-relaxed"
            />
          </div>

          {/* Live Gateway & PII Protection Preview */}
          <div className="p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)] text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Zero-PII Gateway Preview · Alias {maskedAlias}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                {isOnline ? (
                  <>
                    <Radio className="w-3 h-3 text-[var(--accent)]" aria-hidden="true" />
                    <span>Live SMS Dispatch</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="w-3 h-3 text-[var(--ochre)]" aria-hidden="true" />
                    <span>IndexedDB Offline Queue</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[var(--ink)] font-mono text-[11px] leading-relaxed">
              {piiCheck.sanitizedText || 'Type an SMS message above to preview PII redaction.'}
            </p>
          </div>

          <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-[var(--ink-muted)]">
              {language === 'sw'
                ? 'Inaunganisha kiotomatiki na Operesheni za Huduma za Amani.'
                : 'Auto-pairs with nearest CSOs & coalition tasks upon submission.'}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>
                {language === 'sw' ? 'Funga' : 'Close'}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={submitting}
                data-testid="sms-submit-btn"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {submitting
                    ? language === 'sw'
                      ? 'Inatuma...'
                      : 'Dispatching...'
                    : language === 'sw'
                      ? 'Tuma Tahadhari ya SMS'
                      : 'Submit SMS Early Warning'}
                </span>
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
