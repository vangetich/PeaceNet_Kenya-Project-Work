import crypto from 'node:crypto';

const KENYA_PHONE_REGEX = /(?:\+?254|0)(?:7\d{2}|1\d{2})[\s-]?\d{3}[\s-]?\d{3}\b/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const NATIONAL_ID_REGEX = /\b(?:ID|Id|id|Nat(?:ional)?\s*ID)\s*[:#-]?\s*\d{7,9}\b/g;
const WITNESS_NAME_REGEX =
  /\b(?:contact|call|witness|informant|from|ask for)\s+([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)/gi;

export const KENYA_COUNTY_COORDS = {
  Mombasa: { lat: -4.0435, lng: 39.6682, region: 'Coast' },
  Kwale: { lat: -4.1816, lng: 39.4606, region: 'Coast' },
  Kilifi: { lat: -3.6305, lng: 39.8499, region: 'Coast' },
  'Tana River': { lat: -1.4998, lng: 40.0334, region: 'Coast' },
  Lamu: { lat: -2.2717, lng: 40.902, region: 'Coast' },
  'Taita Taveta': { lat: -3.3161, lng: 38.485, region: 'Coast' },
  Garissa: { lat: -0.4532, lng: 39.6461, region: 'North Eastern' },
  Wajir: { lat: 1.7471, lng: 40.0573, region: 'North Eastern' },
  Mandera: { lat: 3.9373, lng: 41.8569, region: 'North Eastern' },
  Marsabit: { lat: 2.3284, lng: 37.9899, region: 'Eastern' },
  Isiolo: { lat: 0.3546, lng: 37.5822, region: 'Eastern' },
  Meru: { lat: 0.0463, lng: 37.6559, region: 'Eastern' },
  'Tharaka-Nithi': { lat: -0.2965, lng: 37.7238, region: 'Eastern' },
  Embu: { lat: -0.5388, lng: 37.4596, region: 'Eastern' },
  Kitui: { lat: -1.367, lng: 38.0106, region: 'Eastern' },
  Machakos: { lat: -1.5177, lng: 37.2634, region: 'Eastern' },
  Makueni: { lat: -1.8041, lng: 37.6203, region: 'Eastern' },
  Nyandarua: { lat: -0.1804, lng: 36.523, region: 'Central' },
  Nyeri: { lat: -0.4197, lng: 36.9553, region: 'Central' },
  Kirinyaga: { lat: -0.4989, lng: 37.2803, region: 'Central' },
  "Murang'a": { lat: -0.7839, lng: 37.04, region: 'Central' },
  Kiambu: { lat: -1.1714, lng: 36.8356, region: 'Central' },
  Turkana: { lat: 3.1166, lng: 35.5966, region: 'Rift Valley' },
  'West Pokot': { lat: 1.2389, lng: 35.1119, region: 'Rift Valley' },
  Samburu: { lat: 1.0967, lng: 36.698, region: 'Rift Valley' },
  'Trans Nzoia': { lat: 1.0187, lng: 35.0023, region: 'Rift Valley' },
  'Uasin Gishu': { lat: 0.5143, lng: 35.2698, region: 'Rift Valley' },
  'Elgeyo-Marakwet': { lat: 0.6736, lng: 35.5082, region: 'Rift Valley' },
  Nandi: { lat: 0.1836, lng: 35.1269, region: 'Rift Valley' },
  Baringo: { lat: 0.4667, lng: 35.9667, region: 'Rift Valley' },
  Laikipia: { lat: 0.0297, lng: 37.0728, region: 'Rift Valley' },
  Nakuru: { lat: -0.3031, lng: 36.08, region: 'Rift Valley' },
  Narok: { lat: -1.0875, lng: 35.8605, region: 'Rift Valley' },
  Kajiado: { lat: -1.8524, lng: 36.7768, region: 'Rift Valley' },
  Kericho: { lat: -0.3677, lng: 35.2831, region: 'Rift Valley' },
  Bomet: { lat: -0.7813, lng: 35.3416, region: 'Rift Valley' },
  Kakamega: { lat: 0.2827, lng: 34.7519, region: 'Western' },
  Vihiga: { lat: 0.083, lng: 34.7073, region: 'Western' },
  Bungoma: { lat: 0.5635, lng: 34.5606, region: 'Western' },
  Busia: { lat: 0.4608, lng: 34.1115, region: 'Western' },
  Siaya: { lat: 0.0607, lng: 34.2881, region: 'Nyanza' },
  Kisumu: { lat: -0.0917, lng: 34.768, region: 'Nyanza' },
  'Homa Bay': { lat: -0.5273, lng: 34.4571, region: 'Nyanza' },
  Migori: { lat: -1.0634, lng: 34.4731, region: 'Nyanza' },
  Kisii: { lat: -0.6817, lng: 34.7667, region: 'Nyanza' },
  Nyamira: { lat: -0.5633, lng: 34.9358, region: 'Nyanza' },
  Nairobi: { lat: -1.2921, lng: 36.8219, region: 'Nairobi' },
};

export function resolveCountyMeta(countyName) {
  const clean = String(countyName || '').trim();
  const direct = KENYA_COUNTY_COORDS[clean];
  if (direct) return { county: clean, ...direct };
  const lower = clean.toLowerCase();
  for (const [key, value] of Object.entries(KENYA_COUNTY_COORDS)) {
    if (key.toLowerCase() === lower) {
      return { county: key, ...value };
    }
  }
  return { county: clean || 'Nairobi', lat: -1.2921, lng: 36.8219, region: 'Nairobi' };
}

export function stripMonitorPii(input) {
  let text = String(input || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let phoneCount = 0;
  let emailCount = 0;
  let idCount = 0;
  let nameCount = 0;

  text = text.replace(KENYA_PHONE_REGEX, () => {
    phoneCount += 1;
    return '[REDACTED_PHONE]';
  });

  text = text.replace(EMAIL_REGEX, () => {
    emailCount += 1;
    return '[REDACTED_EMAIL]';
  });

  text = text.replace(NATIONAL_ID_REGEX, () => {
    idCount += 1;
    return '[REDACTED_ID]';
  });

  text = text.replace(WITNESS_NAME_REGEX, (full, namePart) => {
    nameCount += 1;
    return full.replace(namePart, '[REDACTED_CONTACT]');
  });

  const totalRedacted = phoneCount + emailCount + idCount + nameCount;
  const summaryParts = [];
  if (phoneCount) summaryParts.push(`${phoneCount} phone(s)`);
  if (emailCount) summaryParts.push(`${emailCount} email(s)`);
  if (idCount) summaryParts.push(`${idCount} ID(s)`);
  if (nameCount) summaryParts.push(`${nameCount} contact name(s)`);

  return {
    sanitizedText: text,
    piiWasStripped: totalRedacted > 0,
    totalRedacted,
    summary:
      totalRedacted > 0
        ? `Redacted ${summaryParts.join(', ')} automatically.`
        : 'Verified clean of direct phone/ID/email PII.',
  };
}

export function maskSenderAlias(rawSender) {
  const input = String(rawSender || 'monitor').trim();
  const hash = crypto.createHash('sha256').update(input).digest('hex');
  const code = parseInt(hash.slice(0, 6), 16) % 9000 + 1000;
  return `MON-${code}`;
}

export function normalizeKenyaMsisdn(raw) {
  const cleaned = String(raw || '').replace(/[\s\-().]/g, '');
  if (/^\+254(?:7|1)\d{8}$/.test(cleaned)) return cleaned;
  if (/^254(?:7|1)\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^0(?:7|1)\d{8}$/.test(cleaned)) return `+254${cleaned.slice(1)}`;
  return null;
}

export function maskKenyaMsisdn(msisdn) {
  const norm = normalizeKenyaMsisdn(msisdn) || String(msisdn || '');
  if (norm.length < 8) return '+2547•••0000';
  return `${norm.slice(0, 5)}•••${norm.slice(-4)}`;
}

export function parseRecipientsList(input) {
  const tokens = String(input || '')
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const valid = [];
  const invalid = [];
  const seen = new Set();

  for (const token of tokens) {
    const normalized = normalizeKenyaMsisdn(token);
    if (!normalized) {
      invalid.push(token);
      continue;
    }
    if (!seen.has(normalized)) {
      seen.add(normalized);
      valid.push(normalized);
    }
  }

  return { valid, invalid };
}

export function computeSmsSegmentCount(message) {
  const len = String(message || '').length;
  if (len <= 160) return 1;
  return Math.ceil(len / 153);
}

export function buildSandboxSmsReceipts(recipients, segmentCount, timestampIso, offlineQueued = false) {
  const cost = `KES ${(segmentCount * 0.8).toFixed(2)}`;
  return recipients.map((msisdn, idx) => ({
    recipientMasked: maskKenyaMsisdn(msisdn),
    status: offlineQueued ? 'Queued_Offline' : idx % 5 === 4 ? 'Buffered' : 'Delivered',
    statusCode: offlineQueued ? 102 : 101,
    costKes: cost,
    messageId: `PNK_${Date.now().toString(36)}_${idx}`,
    deliveredAt: timestampIso,
  }));
}

export function parseSmsWebhookPayload(payload) {
  const errors = [];
  const rawFrom = String(payload.from || payload.phoneNumber || '+254700000000').trim();
  const rawText = String(payload.text || payload.message || '').trim();
  const rawChannel = String(payload.channel || '').trim();

  if (rawText.length < 8) {
    errors.push('Field report text must be at least 8 characters.');
  }

  // Optional structured SMS tag: [COUNTY CONSTITUENCY URGENCY CATEGORY] message
  let county = String(payload.county || '').trim();
  let constituency = String(payload.constituency || '').trim();
  let urgency = String(payload.urgency || 'elevated').trim().toLowerCase();
  let category = String(payload.category || 'tension').trim().toLowerCase();
  let bodyText = rawText;

  const bracketMatch = rawText.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (bracketMatch) {
    const parts = bracketMatch[1].trim().split(/\s+/);
    if (!county && parts[0]) county = parts[0];
    if (!constituency && parts[1]) constituency = parts[1];
    if (parts[2] && ['observe', 'elevated', 'urgent'].includes(parts[2].toLowerCase())) {
      urgency = parts[2].toLowerCase();
    }
    if (
      parts[3] &&
      ['tension', 'rumour', 'displacement', 'peace_milestone', 'gbv_security'].includes(
        parts[3].toLowerCase()
      )
    ) {
      category = parts[3].toLowerCase();
    }
    bodyText = bracketMatch[2] || rawText;
  }

  const validCategories = ['tension', 'rumour', 'displacement', 'peace_milestone', 'gbv_security'];
  const validUrgencies = ['observe', 'elevated', 'urgent'];
  const validChannels = ['africastalking_sms', 'ussd_gateway', 'offline_pwa', 'sms_simulator'];

  if (!validCategories.includes(category)) category = 'tension';
  if (!validUrgencies.includes(urgency)) urgency = 'elevated';

  const channel = validChannels.includes(rawChannel)
    ? rawChannel
    : payload.sessionId || payload.serviceCode
      ? 'ussd_gateway'
      : 'africastalking_sms';

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const countyMeta = resolveCountyMeta(county || 'Nairobi');
  const piiResult = stripMonitorPii(bodyText);

  return {
    valid: true,
    errors: [],
    alertData: {
      externalId: `nerve_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      channel,
      senderAlias: maskSenderAlias(rawFrom),
      county: countyMeta.county,
      constituency: constituency || countyMeta.county,
      region: countyMeta.region,
      lat: countyMeta.lat,
      lng: countyMeta.lng,
      category,
      urgency,
      sanitizedText: piiResult.sanitizedText.slice(0, 1000),
      piiStripped: true,
      piiRedactionSummary: piiResult.summary,
      verificationStatus: 'pending_verification',
      visibility: category === 'gbv_security' ? 'restricted' : 'public',
    },
    africasTalkingAck:
      channel === 'ussd_gateway'
        ? `END Asante! PeaceNet Kenya Nerve Centre logged your ${countyMeta.county} report (${maskSenderAlias(rawFrom)}) with PII scrubbed.`
        : `PeaceNet Kenya Nerve Centre: Received & scrubbed ${countyMeta.county} signal (${maskSenderAlias(rawFrom)}).`,
  };
}
