'use client';

import React, { useMemo, useState } from 'react';
import { Camera, Check, CloudOff, Mic, Plus, Radio, Search, ShieldCheck, Trash2, Volume2, X } from 'lucide-react';
import { TRANSLATIONS } from '@/lib/i18n';
import { formatEastAfricaTime } from '@/lib/utils';
import { canPerformAction, validateFieldReportDraft } from '@/lib/rbac';
import { sanitizeFieldPhotoFile, type ExifStripReport } from '@/lib/image-exif-strip';
import { KENYA_COUNTIES } from '@/lib/seed-data';
import type {
  FieldReport,
  LanguageCode,
  OfflineAudioClip,
  ReportCategory,
  ReportChannel,
  ReportPriority,
  ReportStatus,
  UserRole,
} from '@/lib/types';
import { Button, SectionHeader, SegmentedControl, Surface } from './ui/primitives';
import { VoiceIncidentRecorder } from './voice-incident-recorder';

export function FieldReportModal({
  open,
  onClose,
  language,
  isOnline,
  role = 'field_monitor',
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  isOnline: boolean;
  role?: UserRole;
  onSubmit: (input: {
    title: string;
    summary: string;
    county: string;
    subCounty: string;
    lat: number;
    lng: number;
    category: ReportCategory;
    priority: ReportPriority;
    channel: ReportChannel;
    photoDataUrl?: string;
    photoExifStripped?: boolean;
    photoStrippedSummary?: string;
  }) => Promise<FieldReport>;
}) {
  const t = TRANSLATIONS[language];
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [county, setCounty] = useState('Turkana');
  const [subCounty, setSubCounty] = useState('Loima');
  const [category, setCategory] = useState<ReportCategory>('resource_grazing');
  const [priority, setPriority] = useState<ReportPriority>('elevated');
  const [channel, setChannel] = useState<ReportChannel>(isOnline ? 'sms_ussd' : 'offline_pwa');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoExifReport, setPhotoExifReport] = useState<ExifStripReport | null>(null);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const countyInfo = KENYA_COUNTIES.find((c) => c.county === county) ?? KENYA_COUNTIES[0];
  const canUploadPhoto = canPerformAction(role, 'upload_field_photo');

  const handleCountyChange = (nextCounty: string) => {
    setCounty(nextCounty);
    const info = KENYA_COUNTIES.find((c) => c.county === nextCounty);
    if (info && info.subCounties.length > 0) {
      setSubCounty(info.subCounties[0]);
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);

    if (!canUploadPhoto) {
      setPhotoError('Your active role cannot attach field photos.');
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setPhotoError('Photo exceeds 12 MB limit. Please pick a smaller field image.');
      return;
    }

    setPhotoProcessing(true);
    try {
      const sanitized = await sanitizeFieldPhotoFile(file);
      setPhotoDataUrl(sanitized.dataUrl);
      setPhotoExifReport(sanitized.report);
    } catch {
      setPhotoError('Unable to decode or scrub EXIF metadata from the selected image.');
    } finally {
      setPhotoProcessing(false);
    }
  };

  const clearPhoto = () => {
    setPhotoDataUrl(undefined);
    setPhotoExifReport(null);
    setPhotoError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateFieldReportDraft({
      title,
      summary,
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
      const strippedSummary = photoExifReport
        ? `EXIF/GPS metadata scrubbed (${photoExifReport.strippedSegments.join(', ')}; ${photoExifReport.removedBytes} bytes metadata stripped)`
        : undefined;
      await onSubmit({
        title,
        summary,
        county,
        subCounty,
        lat: countyInfo.lat,
        lng: countyInfo.lng,
        category,
        priority,
        channel: isOnline ? channel : 'offline_pwa',
        photoDataUrl,
        photoExifStripped: Boolean(photoExifReport?.verifiedClean),
        photoStrippedSummary: strippedSummary,
      });
      setTitle('');
      setSummary('');
      clearPhoto();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="field-report-modal-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-lg bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 my-4 sm:my-8 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border)]">
          <div>
            <h2 id="field-report-modal-title" className="text-xl font-semibold text-[var(--ink)]">
              {language === 'sw' ? 'Wasilisha Ishara ya Nyanjani' : 'Log Field Early-Warning Signal'}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {isOnline
                ? language === 'sw'
                  ? 'Itaingizwa moja kwa moja kwenye Operesheni za Huduma za Amani na kuunda kazi za ushirikiano.'
                  : 'Automatically paired with nearby CSOs and coalition projects by the Peace Service Operations engine.'
                : language === 'sw'
                  ? 'Hali ya nje ya mtandao: Ripoti itahifadhiwa kwenye IndexedDB na kusawazishwa baadaye.'
                  : 'Offline mode active: Entry will queue safely in IndexedDB and sync once connectivity returns.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.actions.cancel}
            className="p-2 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {errors.length > 0 && (
            <div
              role="alert"
              className="p-3.5 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/40 text-xs text-[var(--ink)] space-y-1"
            >
              <p className="font-semibold text-[var(--ochre)]">
                {language === 'sw' ? 'Tafadhali kamilisha sehemu hizi:' : 'Please review the following fields:'}
              </p>
              <ul className="list-disc pl-4 space-y-0.5">
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <label htmlFor="report-title" className="block text-xs font-medium text-[var(--ink)] mb-1.5">
              {language === 'sw' ? 'Kichwa cha Ishara' : 'Signal Headline'}
            </label>
            <input
              id="report-title"
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                language === 'sw'
                  ? 'Mfano: Ombi la mazungumzo ya ratiba ya malisho Loima'
                  : 'e.g., Community elders requesting shared grazing schedule in Loima'
              }
              className="w-full px-3.5 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="report-county" className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                {language === 'sw' ? 'Kaunti' : 'County'}
              </label>
              <select
                id="report-county"
                value={county}
                onChange={(e) => handleCountyChange(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                {KENYA_COUNTIES.map((c) => (
                  <option key={c.county} value={c.county}>
                    {c.county} ({c.region})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-subcounty" className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                {language === 'sw' ? 'Kaunti Ndogo / Wadi' : 'Sub-County / Ward'}
              </label>
              <input
                id="report-subcounty"
                type="text"
                required
                maxLength={64}
                value={subCounty}
                onChange={(e) => setSubCounty(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="report-category" className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                {language === 'sw' ? 'Mada' : 'Theme'}
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
                className="w-full px-3 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="resource_grazing">Grazing & Land</option>
                <option value="climate_water">Climate & Water</option>
                <option value="intercommunal_dialogue">Inter-Faith / Dialogue</option>
                <option value="civic_election">Civic Cohesion</option>
                <option value="youth_inclusion">Youth Inclusion</option>
                <option value="cross_border">Cross-Border Trade</option>
              </select>
            </div>

            <div>
              <label htmlFor="report-priority" className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                {language === 'sw' ? 'Kipaumbele' : 'Care Priority'}
              </label>
              <select
                id="report-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ReportPriority)}
                className="w-full px-3 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="observe">{t.priorities.observe}</option>
                <option value="elevated">{t.priorities.elevated}</option>
                <option value="urgent">{t.priorities.urgent}</option>
              </select>
            </div>

            <div>
              <label htmlFor="report-channel" className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                {language === 'sw' ? 'Njia ya Ripoti' : 'Intake Channel'}
              </label>
              <select
                id="report-channel"
                value={isOnline ? channel : 'offline_pwa'}
                onChange={(e) => setChannel(e.target.value as ReportChannel)}
                className="w-full px-3 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="sms_ussd">SMS / USSD</option>
                <option value="offline_pwa">Offline PWA</option>
                <option value="voice_desk">Voice Desk</option>
                <option value="partner_portal">Partner Portal</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="report-summary" className="block text-xs font-medium text-[var(--ink)] mb-1.5">
              {language === 'sw' ? 'Maelezo ya Nyanjani' : 'Community Context & Observation'}
            </label>
            <textarea
              id="report-summary"
              rows={4}
              required
              maxLength={1200}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={
                language === 'sw'
                  ? 'Eleza hali ilivyo, wahusika wa kijamii, na msaada wa mazungumzo unaohitajika...'
                  : 'Describe what local monitors observed, community readiness for dialogue, and immediate peacebuilding needs...'
              }
              className="w-full px-3.5 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] leading-relaxed"
            />
          </div>

          {/* Automatic EXIF / GPS Metadata Scrubbing Photo Upload */}
          {canUploadPhoto && (
            <div className="p-3.5 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="field-photo-upload"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink)]"
                >
                  <Camera className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>
                    {language === 'sw'
                      ? 'Ambatanisha Picha ya Nyanjani (EXIF/GPS Hufutwa Kiotomatiki)'
                      : 'Attach Field Photo (Auto-Strips EXIF & GPS Metadata)'}
                  </span>
                </label>
                <span className="text-[11px] font-mono text-[var(--accent)]">
                  Monitor Safety Active
                </span>
              </div>

              <input
                id="field-photo-upload"
                data-testid="field-photo-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handlePhotoSelect(e)}
                className="block w-full text-xs text-[var(--ink-muted)] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[var(--border)] file:text-xs file:font-medium file:bg-[var(--surface)] file:text-[var(--ink)] hover:file:bg-[var(--surface-muted)] cursor-pointer"
              />

              {photoProcessing && (
                <p className="text-xs font-mono text-[var(--accent)]">
                  Scrubbing EXIF/GPS &amp; camera identifiers locally before storage...
                </p>
              )}

              {photoError && (
                <p role="alert" className="text-xs text-[var(--ochre)] font-medium">
                  {photoError}
                </p>
              )}

              {photoDataUrl && photoExifReport && (
                <div
                  data-testid="photo-exif-scrubbed-badge"
                  className="flex items-start gap-3 p-2.5 rounded bg-[var(--sage-soft)]/70 border border-[var(--accent)]/30"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoDataUrl}
                    alt="Sanitized field evidence preview"
                    className="w-16 h-16 rounded object-cover border border-[var(--border)] shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>EXIF, GPS &amp; Device Metadata Verified Clean</span>
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {photoExifReport.strippedSegments.join(' · ')} ·{' '}
                      {Math.round(photoExifReport.sanitizedBytes / 1024)} KB compressed
                    </p>
                    <button
                      type="button"
                      onClick={clearPhoto}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--ochre)] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Remove photo</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border)] flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={onClose}>
              {t.actions.cancel}
            </Button>
            <Button type="submit" variant="primary" disabled={submitting || photoProcessing}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Saving...' : t.actions.submit}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function FieldReportsPanel({
  reports,
  audioClips = [],
  role,
  language,
  isOnline = true,
  selectedCounty,
  onOpenModal,
  onQueueVoiceIncident,
  onUpdateStatus,
  compact = false,
  defaultVoiceOpen = false,
}: {
  reports: FieldReport[];
  audioClips?: OfflineAudioClip[];
  role: UserRole;
  language: LanguageCode;
  isOnline?: boolean;
  selectedCounty: string;
  onOpenModal: () => void;
  onQueueVoiceIncident?: (input: {
    title: string;
    summary: string;
    county: string;
    subCounty: string;
    lat: number;
    lng: number;
    category: ReportCategory;
    priority: ReportPriority;
    forceOfflineQueue?: boolean;
    audio?: {
      mimeType: string;
      dataUrl: string;
      durationSec: number;
      transcript: string;
      transcribedBy: OfflineAudioClip['transcribedBy'];
    };
  }) => Promise<FieldReport>;
  onUpdateStatus: (reportId: string, status: ReportStatus) => Promise<void>;
  compact?: boolean;
  defaultVoiceOpen?: boolean;
}) {
  const t = TRANSLATIONS[language];
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceRecorderOpen, setVoiceRecorderOpen] = useState(defaultVoiceOpen || !compact);

  const canSubmit = canPerformAction(role, 'submit_field_report');
  const canTriage = canPerformAction(role, 'triage_alert');

  const audioClipById = useMemo(
    () => new Map(audioClips.map((clip) => [clip.id, clip])),
    [audioClips]
  );

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (selectedCounty !== 'all' && r.county !== selectedCounty) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.county.toLowerCase().includes(q) ||
          r.subCounty.toLowerCase().includes(q) ||
          r.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reports, searchQuery, selectedCounty, statusFilter]);

  const displayed = compact ? filtered.slice(0, 4) : filtered;

  return (
    <div className="space-y-5">
      <SectionHeader
        title={t.sections.alertFeedTitle}
        description={t.sections.alertFeedDesc}
        action={
          canSubmit ? (
            <div className="flex flex-wrap items-center gap-2">
              {onQueueVoiceIncident && (
                <Button
                  variant={voiceRecorderOpen ? 'ochre' : 'secondary'}
                  size="sm"
                  onClick={() => setVoiceRecorderOpen((prev) => !prev)}
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {voiceRecorderOpen
                      ? language === 'sw'
                        ? 'Ficha Kirekodi Sauti'
                        : 'Hide Voice Recorder'
                      : language === 'sw'
                        ? 'Rekodi Sauti Haraka'
                        : 'Dictate Voice Log'}
                  </span>
                </Button>
              )}
              <Button variant="primary" size="sm" onClick={onOpenModal}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t.actions.logReport}</span>
              </Button>
            </div>
          ) : undefined
        }
      />

      {canSubmit && onQueueVoiceIncident && voiceRecorderOpen && (
        <VoiceIncidentRecorder
          language={language}
          isOnline={isOnline}
          defaultCounty={selectedCounty}
          onQueueVoiceIncident={onQueueVoiceIncident}
        />
      )}

      {!compact && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={language === 'sw' ? 'Tafuta ripoti za nyanjani' : 'Search field signals'}
              placeholder={
                language === 'sw' ? 'Tafuta kaunti au mada...' : 'Search county, ward, or signal...'
              }
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
            />
          </div>

          <SegmentedControl
            label="Filter reports by status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: language === 'sw' ? 'Zote' : 'All' },
              { value: 'new', label: t.statuses.new },
              { value: 'linked_taskforce', label: t.statuses.linked_taskforce },
              { value: 'resolved', label: t.statuses.resolved },
            ]}
          />
        </div>
      )}

      {displayed.length === 0 ? (
        <Surface className="p-8 text-center">
          <p className="text-sm font-medium text-[var(--ink)]">
            {language === 'sw'
              ? 'Hakuna ripoti zinazolingana na kichujio hiki.'
              : 'No field signals match the current filter.'}
          </p>
          {canSubmit && (
            <Button variant="secondary" size="sm" className="mt-4" onClick={onOpenModal}>
              {t.actions.logReport}
            </Button>
          )}
        </Surface>
      ) : (
        <Surface className="divide-y divide-[var(--border)]">
          {displayed.map((report) => {
            const isPriority = report.priority === 'urgent';
            return (
              <article
                key={report.id}
                className="p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)]">
                    <span
                      className={
                        isPriority
                          ? 'font-semibold text-[var(--ochre)]'
                          : report.priority === 'elevated'
                            ? 'font-medium text-[var(--slate-accent)]'
                            : 'font-medium text-[var(--accent)]'
                      }
                    >
                      {t.priorities[report.priority]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {report.county} / {report.subCounty}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Radio className="w-3 h-3" aria-hidden="true" />
                      {report.channel.replace('_', '/')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t.statuses[report.status]}</span>
                    {report.syncState === 'queued' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[var(--ochre)] font-medium">
                          <CloudOff className="w-3 h-3" aria-hidden="true" />
                          {language === 'sw' ? 'Foleni nje ya mtandao' : 'Queued offline'}
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-[var(--ink)] leading-snug">
                    {report.title}
                  </h3>
                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed max-w-3xl">
                    {report.summary}
                  </p>
                  {report.audioClipId && audioClipById.get(report.audioClipId) && (
                    <div className="pt-1.5 flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)]">
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {language === 'sw' ? 'Kumbukumbu ya Sauti' : 'Voice Audio Memo'} (
                        {audioClipById.get(report.audioClipId)?.durationSec ?? report.audioDurationSec ?? 1}s)
                      </span>
                      <audio
                        controls
                        src={audioClipById.get(report.audioClipId)?.dataUrl}
                        className="h-8 max-w-xs"
                      />
                    </div>
                  )}
                  {report.photoDataUrl && (
                    <div className="pt-1.5 flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={report.photoDataUrl}
                        alt={`Sanitized attachment for ${report.title}`}
                        className="w-16 h-12 rounded object-cover border border-[var(--border)] shrink-0"
                      />
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent)]">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {report.photoStrippedSummary ||
                            'Field photo verified clean (EXIF/GPS coordinates stripped)'}
                        </span>
                      </span>
                    </div>
                  )}
                  <div className="text-xs text-[var(--ink-muted)] font-mono tabular-nums pt-0.5">
                    {report.authorName ?? report.authorId} ·{' '}
                    {formatEastAfricaTime(report.createdAt)}
                  </div>
                </div>

                {canTriage && report.status !== 'resolved' && (
                  <div className="flex items-center gap-2 shrink-0 pt-1">
                    {report.status === 'new' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void onUpdateStatus(report.id, 'triaged')}
                      >
                        {language === 'sw' ? 'Kagua' : 'Triage'}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void onUpdateStatus(report.id, 'resolved')}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{language === 'sw' ? 'Suluhisha' : 'Resolve'}</span>
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </Surface>
      )}
    </div>
  );
}
