export type AuditActionType =
  | 'field_report_created'
  | 'field_report_status_updated'
  | 'photo_exif_stripped'
  | 'nerve_pii_redacted'
  | 'sms_emergency_dispatched'
  | 'sms_queued_offline'
  | 'gbv_vault_saved'
  | 'gbv_quick_exit_triggered'
  | 'coalition_task_updated'
  | 'offline_sync_flushed'
  | 'role_context_switched'
  | 'rbac_access_denied';

export type AuditSeverity = 'info' | 'safeguard' | 'warning';

export interface SecurityAuditEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorRole: string;
  action: AuditActionType;
  targetCollection: string;
  targetId: string;
  county?: string;
  severity: AuditSeverity;
  summary: string;
  metadata?: Record<string, string | number | boolean>;
}

const AUDIT_STORAGE_KEY = 'peacenet_security_audit_log_v1';
const MAX_AUDIT_ENTRIES = 250;

/**
 * Masks raw actor identifiers or phone numbers before persisting an audit entry
 * so audit trails remain verifiable without leaking sensitive field monitor PII.
 */
export function sanitizeAuditSummary(summary: string): string {
  return summary
    .replace(/(?:\+?254|0)[\s-]?(?:7\d{2}|1\d{2})[\s-]?\d{3}[\s-]?\d{3}\b/g, '[REDACTED-PHONE]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED-EMAIL]')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 320);
}

export function createAuditEntry(input: {
  actorId: string;
  actorRole: string;
  action: AuditActionType;
  targetCollection: string;
  targetId: string;
  county?: string;
  severity?: AuditSeverity;
  summary: string;
  metadata?: Record<string, string | number | boolean>;
  timestamp?: string;
}): SecurityAuditEntry {
  const safeId = (input.targetId || 'record').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const safeActor = (input.actorId || 'local_monitor').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);

  return {
    id: `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: input.timestamp ?? new Date().toISOString(),
    actorId: safeActor,
    actorRole: input.actorRole,
    action: input.action,
    targetCollection: input.targetCollection.slice(0, 64),
    targetId: safeId,
    county: input.county?.slice(0, 64),
    severity: input.severity ?? 'info',
    summary: sanitizeAuditSummary(input.summary),
    metadata: input.metadata,
  };
}

export function appendAuditEntries(
  existing: SecurityAuditEntry[],
  entry: SecurityAuditEntry
): SecurityAuditEntry[] {
  return [entry, ...existing].slice(0, MAX_AUDIT_ENTRIES);
}

export function loadAuditEntriesFromStorage(): SecurityAuditEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SecurityAuditEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_AUDIT_ENTRIES) : [];
  } catch {
    return [];
  }
}

export function saveAuditEntriesToStorage(entries: SecurityAuditEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      AUDIT_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_AUDIT_ENTRIES))
    );
  } catch {
    // Ignore quota exhaustion in restricted mobile browsers
  }
}

export const SEED_AUDIT_ENTRIES: SecurityAuditEntry[] = [
  {
    id: 'aud_seed_01',
    timestamp: '2026-12-12T07:12:00Z',
    actorId: 'mon_nakuru_4192',
    actorRole: 'field_monitor',
    action: 'nerve_pii_redacted',
    targetCollection: 'nerve_centre_alerts',
    targetId: 'nc_nakuru_molo_01',
    county: 'Nakuru',
    severity: 'safeguard',
    summary: 'Automatic intake scrubber redacted Kenyan phone number and informant name before verification queue display.',
    metadata: { redactedFields: 2 },
  },
  {
    id: 'aud_seed_02',
    timestamp: '2026-12-12T06:52:00Z',
    actorId: 'mon_baringo_7731',
    actorRole: 'field_monitor',
    action: 'sms_emergency_dispatched',
    targetCollection: 'sms_dispatches',
    targetId: 'sms_baringo_02',
    county: 'Baringo',
    severity: 'info',
    summary: 'Broadcasted Kerio Valley borehole timetable alert to 3 verified County Peace Committee coordinators.',
    metadata: { recipientCount: 3, gatewayMode: 'sandbox_preview' },
  },
  {
    id: 'aud_seed_03',
    timestamp: '2026-12-12T06:15:00Z',
    actorId: 'mon_kisumu_6319',
    actorRole: 'field_monitor',
    action: 'photo_exif_stripped',
    targetCollection: 'field_reports',
    targetId: 'rep_kisumu_youth_05',
    county: 'Kisumu',
    severity: 'safeguard',
    summary: 'Stripped EXIF APP1 GPS coordinates and camera device tags from uploaded field photo prior to local queuing.',
    metadata: { gpsRemoved: true, bytesStripped: 1428 },
  },
];
