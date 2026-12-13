import { stripMonitorPii } from './nerve-centre';
import { canPerformAction } from './rbac';
import type { ReportPriority, UserRole } from './types';

export type SmsDeliveryStatus =
  | 'Delivered'
  | 'Sent'
  | 'Buffered'
  | 'Sandbox_Preview'
  | 'Queued_Offline'
  | 'Failed';

export interface SmsTaskforcePreset {
  id: string;
  label: string;
  county: string;
  description: string;
  recipientCount: number;
  maskedRecipients: string[];
  defaultContacts: string[];
}

export interface SmsDeliveryReceipt {
  recipientMasked: string;
  status: SmsDeliveryStatus;
  statusCode: number;
  costKes: string;
  messageId: string;
  deliveredAt: string;
}

export interface SmsDispatchRecord {
  id: string;
  county: string;
  constituency: string;
  urgency: ReportPriority;
  taskforceLabel: string;
  messageBody: string;
  piiStripped: boolean;
  senderRole: UserRole;
  senderAlias: string;
  channel: 'africastalking_live' | 'africastalking_sandbox' | 'offline_pwa_outbox';
  segmentCount: number;
  estimatedCostKes: number;
  recipientCount: number;
  receipts: SmsDeliveryReceipt[];
  dispatchedAt: string;
  updatedAt: string;
  syncState: 'synced' | 'queued';
}

export const KENYA_TASKFORCE_PRESETS: SmsTaskforcePreset[] = [
  {
    id: 'tf_baringo_elders',
    label: 'Kerio Valley Water & Elders Peace Desk',
    county: 'Baringo',
    description: 'Chemolingot & Marigat borehole stewards, CJPC clerics, women water chairs',
    recipientCount: 4,
    maskedRecipients: ['+2547•••4812', '+2547•••9034', '+2547•••2150', '+2547•••6641'],
    defaultContacts: ['+254722104812', '+254710449034', '+254733802150', '+254701556641'],
  },
  {
    id: 'tf_nakuru_interfaith',
    label: 'Nakuru Molo & Njoro Inter-Faith Rapid Desk',
    county: 'Nakuru',
    description: 'NCCK/SUPKEM co-chairs, market stall stewards, youth rumour-check leads',
    recipientCount: 3,
    maskedRecipients: ['+2547•••7710', '+2547•••3391', '+2547•••1184'],
    defaultContacts: ['+254722887710', '+254714223391', '+254790111184'],
  },
  {
    id: 'tf_turkana_women',
    label: 'Turkana Loima Cross-Border Women Scouts',
    county: 'Turkana',
    description: 'Turkana Pastoralist Women Peacebuilders & Loima grazing monitors',
    recipientCount: 3,
    maskedRecipients: ['+2547•••5502', '+2547•••8429', '+2547•••0931'],
    defaultContacts: ['+254720445502', '+254719888429', '+254734900931'],
  },
  {
    id: 'tf_tana_corridor',
    label: 'Tana River Delta Corridor Mediation Circle',
    county: 'Tana River',
    description: 'Garsen farmers/herders committee co-chairs & Coast Interfaith Clerics',
    recipientCount: 3,
    maskedRecipients: ['+2547•••6204', '+2547•••1748', '+2547•••9382'],
    defaultContacts: ['+254721776204', '+254712331748', '+254708449382'],
  },
  {
    id: 'tf_garissa_market',
    label: 'Garissa & North Eastern Market Peace Council',
    county: 'Garissa',
    description: 'Market women committee, SUPKEM peace clerics, youth trade stewards',
    recipientCount: 3,
    maskedRecipients: ['+2547•••4011', '+2547•••2890', '+2547•••7315'],
    defaultContacts: ['+254722604011', '+254715902890', '+254736117315'],
  },
  {
    id: 'tf_nairobi_urban',
    label: 'Nairobi IRCK Urban Wards Rumour Desk',
    county: 'Nairobi',
    description: 'Kibra & Mathare boda-boda peace ambassadors & IRCK rapid coordinators',
    recipientCount: 4,
    maskedRecipients: ['+2547•••5190', '+2547•••8834', '+2547•••6211', '+2547•••3042'],
    defaultContacts: ['+254722905190', '+254711778834', '+254733666211', '+254702113042'],
  },
];

/**
 * Normalizes Kenyan phone numbers into strict E.164 format (+254XXXXXXXXX).
 * Returns null if the number does not match Kenyan 9-digit mobile numbering.
 */
export function normalizeKenyaMsisdn(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, '');
  if (/^\+254(?:7|1)\d{8}$/.test(digits)) {
    return digits;
  }
  if (/^254(?:7|1)\d{8}$/.test(digits)) {
    return `+${digits}`;
  }
  if (/^0(?:7|1)\d{8}$/.test(digits)) {
    return `+254${digits.slice(1)}`;
  }
  return null;
}

export function maskKenyaMsisdn(msisdn: string): string {
  const normalized = normalizeKenyaMsisdn(msisdn);
  if (!normalized) return '+2547•••0000';
  return `${normalized.slice(0, 5)}•••${normalized.slice(-4)}`;
}

export function parseRecipientList(rawInput: string): {
  validNumbers: string[];
  invalidEntries: string[];
} {
  const tokens = rawInput
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const validSet = new Set<string>();
  const invalidEntries: string[] = [];

  for (const token of tokens) {
    const normalized = normalizeKenyaMsisdn(token);
    if (normalized) {
      validSet.add(normalized);
    } else {
      invalidEntries.push(token);
    }
  }

  return {
    validNumbers: Array.from(validSet),
    invalidEntries,
  };
}

export function computeSmsSegments(message: string): number {
  const len = message.trim().length;
  if (len === 0) return 0;
  if (len <= 160) return 1;
  return Math.ceil(len / 153);
}

export interface SmsDispatchValidation {
  ok: boolean;
  errors: string[];
  sanitizedMessage: string;
  piiWasStripped: boolean;
  recipients: string[];
  segmentCount: number;
}

export function validateSmsDispatchRequest(input: {
  role: string;
  county: string;
  constituency?: string;
  urgency: string;
  message: string;
  recipientsInput: string;
  taskforcePresetId?: string;
}): SmsDispatchValidation {
  const errors: string[] = [];
  const allowedRole =
    input.role === 'field_monitor' || input.role === 'cso_partner';

  if (!allowedRole || !canPerformAction(input.role as UserRole, 'triage_alert')) {
    errors.push(
      'RBAC Denial: Only authorized Field Monitors and CSO Partners can broadcast emergency SMS dispatches.'
    );
  }

  const rawMsg = (input.message ?? '').replace(/[<>]/g, '').trim();
  if (rawMsg.length < 12 || rawMsg.length > 480) {
    errors.push('Emergency SMS alert text must be between 12 and 480 characters (max 3 GSM segments).');
  }

  if (!input.county || input.county.trim().length < 2) {
    errors.push('Please select a target Kenyan county.');
  }

  const validUrgency = ['observe', 'elevated', 'urgent'].includes(input.urgency);
  if (!validUrgency) {
    errors.push('Urgency level must be observe, elevated, or urgent.');
  }

  let recipients: string[] = [];
  const parsed = parseRecipientList(input.recipientsInput ?? '');
  if (parsed.invalidEntries.length > 0) {
    errors.push(
      `Invalid Kenyan phone number(s): ${parsed.invalidEntries.slice(0, 3).join(', ')}. Use +2547XXXXXXXX or 07XXXXXXXX.`
    );
  }
  recipients = parsed.validNumbers;

  if (recipients.length === 0 && input.taskforcePresetId) {
    const preset = KENYA_TASKFORCE_PRESETS.find((p) => p.id === input.taskforcePresetId);
    if (preset) {
      recipients = [...preset.defaultContacts];
    }
  }

  if (recipients.length === 0) {
    errors.push('Provide at least one valid +254 recipient or select a county taskforce preset.');
  } else if (recipients.length > 50) {
    errors.push('Single emergency broadcast is capped at 50 taskforce numbers per batch.');
  }

  const piiScan = stripMonitorPii(rawMsg);
  const segmentCount = computeSmsSegments(piiScan.sanitizedText);

  return {
    ok: errors.length === 0,
    errors,
    sanitizedMessage: piiScan.sanitizedText,
    piiWasStripped: piiScan.hadPii,
    recipients,
    segmentCount,
  };
}

export function buildSandboxSmsReceipts(
  recipients: string[],
  segmentCount: number,
  dispatchedAtIso: string,
  offline = false
): SmsDeliveryReceipt[] {
  const cost = (0.8 * Math.max(1, segmentCount)).toFixed(2);
  return recipients.map((msisdn, idx) => ({
    recipientMasked: maskKenyaMsisdn(msisdn),
    status: offline ? 'Queued_Offline' : idx % 5 === 4 ? 'Sent' : 'Delivered',
    statusCode: offline ? 102 : idx % 5 === 4 ? 100 : 101,
    costKes: `KES ${cost}`,
    messageId: `ATXid_${Date.now().toString(36)}_${idx + 1}`,
    deliveredAt: dispatchedAtIso,
  }));
}

export const SEED_SMS_DISPATCH_HISTORY: SmsDispatchRecord[] = [
  {
    id: 'sms_hist_baringo_01',
    county: 'Baringo',
    constituency: 'Tiaty',
    urgency: 'urgent',
    taskforceLabel: 'Kerio Valley Water & Elders Peace Desk',
    messageBody:
      'PEACENET ALERT [Baringo/Tiaty]: Borehole queue pressure reported near Chemolingot. Elders & Women Water Chairs convening 4PM dialogue circle. Keep youth corridors calm.',
    piiStripped: true,
    senderRole: 'field_monitor',
    senderAlias: 'MON-7731',
    channel: 'africastalking_sandbox',
    segmentCount: 2,
    estimatedCostKes: 6.4,
    recipientCount: 4,
    receipts: [
      {
        recipientMasked: '+2547•••4812',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 1.60',
        messageId: 'ATXid_ke_88401_1',
        deliveredAt: '2026-12-12T06:51:10Z',
      },
      {
        recipientMasked: '+2547•••9034',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 1.60',
        messageId: 'ATXid_ke_88401_2',
        deliveredAt: '2026-12-12T06:51:12Z',
      },
      {
        recipientMasked: '+2547•••2150',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 1.60',
        messageId: 'ATXid_ke_88401_3',
        deliveredAt: '2026-12-12T06:51:14Z',
      },
      {
        recipientMasked: '+2547•••6641',
        status: 'Sent',
        statusCode: 100,
        costKes: 'KES 1.60',
        messageId: 'ATXid_ke_88401_4',
        deliveredAt: '2026-12-12T06:51:15Z',
      },
    ],
    dispatchedAt: '2026-12-12T06:51:00Z',
    updatedAt: '2026-12-12T06:51:15Z',
    syncState: 'synced',
  },
  {
    id: 'sms_hist_nakuru_02',
    county: 'Nakuru',
    constituency: 'Molo',
    urgency: 'elevated',
    taskforceLabel: 'Nakuru Molo & Njoro Inter-Faith Rapid Desk',
    messageBody:
      'PEACENET CALM FACT-CHECK [Nakuru/Molo]: Market stall chairs confirm Molo market remains OPEN tomorrow. Disregard unverified voice clips; verify with local inter-faith desk.',
    piiStripped: true,
    senderRole: 'cso_partner',
    senderAlias: 'MON-4192',
    channel: 'africastalking_sandbox',
    segmentCount: 2,
    estimatedCostKes: 4.8,
    recipientCount: 3,
    receipts: [
      {
        recipientMasked: '+2547•••7710',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 1.60',
        messageId: 'ATXid_ke_88390_1',
        deliveredAt: '2026-12-12T07:14:04Z',
      },
      {
        recipientMasked: '+2547•••3391',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 1.60',
        messageId: 'ATXid_ke_88390_2',
        deliveredAt: '2026-12-12T07:14:05Z',
      },
      {
        recipientMasked: '+2547•••1184',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 1.60',
        messageId: 'ATXid_ke_88390_3',
        deliveredAt: '2026-12-12T07:14:07Z',
      },
    ],
    dispatchedAt: '2026-12-12T07:14:00Z',
    updatedAt: '2026-12-12T07:14:07Z',
    syncState: 'synced',
  },
];
