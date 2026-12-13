import { ALL_47_KENYA_COUNTIES, findKenyaCounty47, type KenyaCounty47 } from './kenya-counties-47';
import { computeReportCollisions, generateCollaborationTasks, haversineKm } from './collision-engine';
import type {
  CoalitionProject,
  CollaborationTask,
  FieldReport,
  InclusiveForum,
  Organization,
  ReportCategory,
  ReportPriority,
} from './types';

export type NerveCentreCategory =
  | 'tension'
  | 'rumour'
  | 'displacement'
  | 'peace_milestone'
  | 'gbv_security';

export type NerveVerificationStatus =
  | 'pending_verification'
  | 'cross_checked'
  | 'verified'
  | 'resolved_deescalation';

export type NerveMapLayer =
  | 'early_warnings'
  | 'peace_initiatives'
  | 'cso_presence'
  | 'resolved_deescalations';

export interface InterFaithActor {
  id: string;
  name: string;
  faithTradition: string;
  county: string;
  region: string;
  lat: number;
  lng: number;
  roleTitle: string;
  mediationFocus: string[];
  rapidDispatchWindow: string;
}

export interface MediationPlaybook {
  id: string;
  title: string;
  historicalPrecedent: string;
  categories: NerveCentreCategory[];
  durationWindow: string;
  steps: string[];
  safeguardingNote: string;
}

export interface PiiRedactionResult {
  sanitizedText: string;
  detectedTypes: string[];
  redactedCount: number;
  hadPii: boolean;
}

export interface NerveCentreAlert {
  id: string;
  channel: 'africastalking_sms' | 'ussd_gateway' | 'offline_pwa' | 'sms_simulator';
  gatewayMessageId?: string;
  senderAlias: string;
  county: string;
  constituency: string;
  lat: number;
  lng: number;
  category: NerveCentreCategory;
  urgency: ReportPriority;
  rawText: string;
  sanitizedText: string;
  piiStripped: boolean;
  piiDetectedTypes: string[];
  verificationStatus: NerveVerificationStatus;
  crossChecksCount: number;
  crossCheckNotes: string[];
  isPeaceFirstPositive: boolean;
  receivedAt: string;
  updatedAt: string;
  syncState?: 'synced' | 'queued';
}

export interface NerveCollisionPackage {
  alert: NerveCentreAlert;
  formulaBanner: string;
  synergyScore: number;
  nearbyCbos: Array<{ org: Organization; distanceKm: number; overlapTerms: string[] }>;
  interFaithLeaders: Array<{ actor: InterFaithActor; distanceKm: number }>;
  mediationPlaybooks: MediationPlaybook[];
  activeProjects: CoalitionProject[];
  emergentTasks: CollaborationTask[];
  emergentSummary: string;
}

export interface Kenya47CountySnapshot {
  countyDef: KenyaCounty47;
  activeEarlyWarnings: number;
  verifiedPeaceInitiatives: number;
  activeCsoCount: number;
  resolvedDeescalations: number;
  peaceMomentumScore: number;
  verifiedAlerts: NerveCentreAlert[];
  primaryStatus: 'early_warning' | 'peace_milestone' | 'resolved_deescalation' | 'steady_harmony';
}

export const NERVE_CATEGORY_META: Record<
  NerveCentreCategory,
  {
    labelEn: string;
    labelSw: string;
    isPositive: boolean;
    mappedReportCategory: ReportCategory;
    safeguardNote: string;
  }
> = {
  tension: {
    labelEn: 'Community Tension',
    labelSw: 'Mvutano wa Jamii',
    isPositive: false,
    mappedReportCategory: 'resource_grazing',
    safeguardNote: 'Pair with county elders and local peace committees before escalation.',
  },
  rumour: {
    labelEn: 'Rumour / Disinformation',
    labelSw: 'Uvumi / Habari Potofu',
    isPositive: false,
    mappedReportCategory: 'civic_election',
    safeguardNote: 'Cross-check with two neighboring monitors before issuing bilingual fact-check.',
  },
  displacement: {
    labelEn: 'Displacement Watch',
    labelSw: 'Uhamisho wa Familia',
    isPositive: false,
    mappedReportCategory: 'climate_water',
    safeguardNote: 'Activate humanitarian CSO and inter-faith shelter coordination immediately.',
  },
  peace_milestone: {
    labelEn: 'Peace Milestone',
    labelSw: 'Hatua ya Amani',
    isPositive: true,
    mappedReportCategory: 'intercommunal_dialogue',
    safeguardNote: 'Publish verified peace accord to amplify local Kenyan peacebuilding momentum.',
  },
  gbv_security: {
    labelEn: 'GBV / Security Concern',
    labelSw: 'Usalama / Ukatili wa Kijinsia',
    isPositive: false,
    mappedReportCategory: 'youth_inclusion',
    safeguardNote: 'Mandatory PII stripping and survivor-centred confidential women peace council referral.',
  },
};

export const INTERFAITH_ACTORS: InterFaithActor[] = [
  {
    id: 'if_nakuru_council',
    name: 'Rev. Canon Peter Maina & Sheikh Ibrahim Noor',
    faithTradition: 'NCCK & SUPKEM Joint Rift Valley Desk',
    county: 'Nakuru',
    region: 'Rift Valley',
    lat: -0.295,
    lng: 36.071,
    roleTitle: 'Co-Chairs, Nakuru Inter-Faith Rapid Mediation Circle',
    mediationFocus: ['Election Rumour Verification', 'Molo & Kuresoi Dialogue', 'Elders Covenants'],
    rapidDispatchWindow: '2–4 hours',
  },
  {
    id: 'if_kerio_baringo',
    name: 'Fr. Augustine Kiprop & Elder Mama Chepkoech',
    faithTradition: 'Catholic Justice & Peace Commission (CJPC) & Women Elders',
    county: 'Baringo',
    region: 'Rift Valley',
    lat: 0.472,
    lng: 35.955,
    roleTitle: 'Kerio Valley Corridor Inter-Faith Convenors',
    mediationFocus: ['Grazing Corridors', 'Cattle Peace Return', 'School Safety'],
    rapidDispatchWindow: '3–6 hours',
  },
  {
    id: 'if_garissa_supkem',
    name: 'Sheikh Abdirahman Farah & Pastor Grace Mwende',
    faithTradition: 'North Eastern Inter-Faith Peace & Trade Council',
    county: 'Garissa',
    region: 'North Eastern',
    lat: -0.451,
    lng: 39.645,
    roleTitle: 'Cross-Border Market & Civic Peace Mediators',
    mediationFocus: ['Market Harmony', 'Youth Resilience', 'Displacement Support'],
    rapidDispatchWindow: '2–5 hours',
  },
  {
    id: 'if_coast_mombasa',
    name: 'Imam Rashid Mwinyi & Bishop Margaret Oloo',
    faithTradition: 'Coast Interfaith Council of Clerics (CICC)',
    county: 'Mombasa',
    region: 'Coast',
    lat: -4.041,
    lng: 39.669,
    roleTitle: 'Coastal Youth & Tana Corridor Peace Trustees',
    mediationFocus: ['Tana River Accord', 'Rumour De-escalation', 'Women Safe Spaces'],
    rapidDispatchWindow: '2–4 hours',
  },
  {
    id: 'if_kisumu_nyanza',
    name: 'Archbishop Stephen Ochieng & Mama Zainab Hassan',
    faithTradition: 'Lake Basin Inter-Religious Peace Forum',
    county: 'Kisumu',
    region: 'Nyanza',
    lat: -0.095,
    lng: 34.761,
    roleTitle: 'Nyanza & Western Civic Cohesion Mediators',
    mediationFocus: ['Civic Barazas', 'Youth Safe Corridors', 'GBV Referral Protection'],
    rapidDispatchWindow: '2–4 hours',
  },
  {
    id: 'if_nairobi_irc',
    name: 'Dr. Mercy Wanjiku & Sheikh Juma Bakari',
    faithTradition: 'Inter-Religious Council of Kenya (IRCK) — Nairobi Urban Hub',
    county: 'Nairobi',
    region: 'Nairobi',
    lat: -1.289,
    lng: 36.824,
    roleTitle: 'Nairobi Informal Settlements Rapid De-escalation Desk',
    mediationFocus: ['Rumour Fact-Check Broadcasts', 'Urban Ward Barazas', 'Survivor Protection'],
    rapidDispatchWindow: '1–3 hours',
  },
  {
    id: 'if_isiolo_eastern',
    name: 'Sheikh Guyo Dida & Rev. Catherine Kendi',
    faithTradition: 'Upper Eastern Inter-Faith Drought & Peace Council',
    county: 'Isiolo',
    region: 'Eastern',
    lat: 0.358,
    lng: 37.581,
    roleTitle: 'Waso Basin Resource & Pastoralist Peace Mediators',
    mediationFocus: ['Borehole Schedules', 'Cross-County Pastoralist Compacts', 'Displacement Aid'],
    rapidDispatchWindow: '3–6 hours',
  },
];

export const MEDIATION_PLAYBOOKS: MediationPlaybook[] = [
  {
    id: 'pb_2007_rumour_check',
    title: 'Nerve Centre Rumour Verification & Calm Broadcast Protocol',
    historicalPrecedent: 'Adapted from PeaceNet Kenya’s 2007–2008 SMS Nerve Centre rapid verification workflow',
    categories: ['rumour', 'tension'],
    durationWindow: '0–4 hours',
    steps: [
      'Cross-verify the SMS claim with at least two independent monitors in neighboring wards.',
      'Strip informant phone numbers and names before circulating any county bulletin.',
      'Issue a concise bilingual (English/Kiswahili) factual counter-message through trusted inter-faith leaders and community radio.',
      'Convene a 45-minute ward peace committee check-in to confirm calm restoration.',
    ],
    safeguardingNote: 'Never rebroadcast unverified inflammatory quotes verbatim; publish verified facts and calm points of contact.',
  },
  {
    id: 'pb_resource_corridor',
    title: 'Shared Grazing, Water & Market De-escalation Compact',
    historicalPrecedent: 'Kerio Valley, Isiolo Waso Basin & Tana Delta community-led peace covenants',
    categories: ['tension', 'displacement'],
    durationWindow: '4–24 hours',
    steps: [
      'Alert registered county CBOs and inter-faith elders from both sides of the corridor.',
      'Establish a neutral meeting ground (school compound, market hall, or church/mosque courtyard).',
      'Draft a timed water-access or grazing rotation timetable co-signed by youth and women representatives.',
      'Log the resulting accord on the 47-County Map as a Verified Peace Initiative for ongoing follow-up.',
    ],
    safeguardingNote: 'Ensure women peacebuilders and youth herders co-sign timetables alongside elders so agreements hold.',
  },
  {
    id: 'pb_gbv_survivor_protection',
    title: 'Survivor-Centred GBV & Community Security Protection Protocol',
    historicalPrecedent: 'Kenya UNSCR 1325 Women Peacebuilders & County Safe Referral Network',
    categories: ['gbv_security', 'displacement'],
    durationWindow: 'Immediate (0–2 hours)',
    steps: [
      'Enforce mandatory PII redaction immediately so survivor and witness identities never enter public feeds.',
      'Route confidential referral directly to verified County Women Peace Council & legal/medical support partners.',
      'Deploy community safe-escort coordination for market paths, water points, and school routes.',
      'Record anonymized county protection trend only after safe referral is confirmed.',
    ],
    safeguardingNote: 'Strict confidentiality: never expose victim location details finer than sub-county/ward on public maps.',
  },
  {
    id: 'pb_peace_milestone_amplify',
    title: 'Community Peace Dividend & Accord Amplification Playbook',
    historicalPrecedent: 'PeaceNet Kenya Peace-First Positive Momentum Documentation Framework',
    categories: ['peace_milestone'],
    durationWindow: '24–72 hours',
    steps: [
      'Verify the community-led accord or joint cohesion milestone with local CBO and inter-faith co-hosts.',
      'Document measurable peace dividends (reopened markets, safe school attendance, shared water access).',
      'Highlight the county on the 47-County Map under Verified Peace Initiatives and Resolved De-escalations.',
      'Share lessons learned with neighboring counties facing similar seasonal pressures.',
    ],
    safeguardingNote: 'Credit local community mediators, women groups, and youth councils as primary owners of the peace gain.',
  },
];

export function stripMonitorPii(rawText: string): PiiRedactionResult {
  let sanitized = rawText;
  const detected = new Set<string>();
  let count = 0;

  const kenyaPhoneRegex = /(?:\+?254|0)[\s-]?(?:7\d{2}|1\d{2})[\s-]?\d{3}[\s-]?\d{3}\b/g;
  sanitized = sanitized.replace(kenyaPhoneRegex, () => {
    detected.add('Kenyan phone number');
    count += 1;
    return '[REDACTED-PHONE]';
  });

  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  sanitized = sanitized.replace(emailRegex, () => {
    detected.add('Email address');
    count += 1;
    return '[REDACTED-EMAIL]';
  });

  const nationalIdRegex = /\b(?:ID(?:\s*(?:No|Number|#))?[:\s-]*)(\d{7,9})\b/gi;
  sanitized = sanitized.replace(nationalIdRegex, () => {
    detected.add('National ID number');
    count += 1;
    return '[REDACTED-ID]';
  });

  const namedInformantRegex =
    /\b([Cc]all|[Cc]ontact|[Mm]y name is|[Rr]eported by|[Ii]nformant|[Ww]itness|[Ff]rom)\s+([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){1,2})\b/g;
  sanitized = sanitized.replace(namedInformantRegex, (_match, prefix: string) => {
    detected.add('Informant name');
    count += 1;
    return `${prefix} [PROTECTED-MONITOR]`;
  });

  return {
    sanitizedText: sanitized,
    detectedTypes: Array.from(detected),
    redactedCount: count,
    hadPii: count > 0,
  };
}

export function maskSenderAlias(rawSender?: string): string {
  const input = (rawSender ?? 'anonymous').trim();
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (Math.abs(hash) % 9000 + 1000).toString();
  return `MON-${code}`;
}

export interface SmsWebhookParseResult {
  valid: boolean;
  errors: string[];
  alert?: NerveCentreAlert;
  africasTalkingAck?: string;
}

const VALID_NERVE_CATEGORIES: readonly NerveCentreCategory[] = [
  'tension',
  'rumour',
  'displacement',
  'peace_milestone',
  'gbv_security',
];

const VALID_URGENCIES: readonly ReportPriority[] = ['observe', 'elevated', 'urgent'];

function inferCategoryFromText(text: string): NerveCentreCategory {
  const lower = text.toLowerCase();
  if (/(gbv|harass|assault|safe house|survivor|security threat|night attack)/.test(lower)) {
    return 'gbv_security';
  }
  if (/(displac|fleeing|evacuat|shelter|homeless|camp)/.test(lower)) {
    return 'displacement';
  }
  if (/(rumour|rumor|fake|whatsapp|disinfo|unverified|hoax|uvumi)/.test(lower)) {
    return 'rumour';
  }
  if (/(accord|peaceful|reopened|milestone|resolved|harmony|agreement|amani|suluhu)/.test(lower)) {
    return 'peace_milestone';
  }
  return 'tension';
}

function inferUrgencyFromText(text: string, category: NerveCentreCategory): ReportPriority {
  const lower = text.toLowerCase();
  if (category === 'peace_milestone') return 'observe';
  if (/(urgent|critical|immediate|emergency|haraka|gbv|fleeing|armed)/.test(lower)) {
    return 'urgent';
  }
  if (/(elevated|rising|tension|rumour|warning|tahadhari)/.test(lower)) {
    return 'elevated';
  }
  return 'observe';
}

function inferCountyFromText(text: string): KenyaCounty47 {
  const lower = text.toLowerCase();
  for (const c of ALL_47_KENYA_COUNTIES) {
    if (lower.includes(c.county.toLowerCase())) {
      return c;
    }
    for (const constituency of c.constituencies) {
      if (constituency.length >= 4 && lower.includes(constituency.toLowerCase())) {
        return c;
      }
    }
  }
  return ALL_47_KENYA_COUNTIES.find((c) => c.county === 'Nakuru') ?? ALL_47_KENYA_COUNTIES[0];
}

export function parseAfricasTalkingWebhook(
  payload: Record<string, unknown>,
  nowIso: string = new Date().toISOString()
): SmsWebhookParseResult {
  const errors: string[] = [];

  const rawTextCandidate =
    typeof payload.text === 'string'
      ? payload.text
      : typeof payload.message === 'string'
        ? payload.message
        : '';
  const cleanedText = rawTextCandidate.replace(/[<>]/g, '').trim();

  if (cleanedText.length < 8) {
    errors.push('SMS/USSD message text must be at least 8 characters.');
  }
  if (cleanedText.length > 1000) {
    errors.push('SMS/USSD message text must not exceed 1000 characters.');
  }

  const requestedCounty = typeof payload.county === 'string' ? payload.county.trim() : '';
  const countyObj = requestedCounty
    ? findKenyaCounty47(requestedCounty)
    : inferCountyFromText(cleanedText);

  if (requestedCounty && !countyObj) {
    errors.push(`Unrecognized Kenyan county "${requestedCounty}".`);
  }

  const requestedCategory =
    typeof payload.category === 'string' ? payload.category.trim().toLowerCase() : '';
  if (
    requestedCategory &&
    !VALID_NERVE_CATEGORIES.includes(requestedCategory as NerveCentreCategory)
  ) {
    errors.push('Invalid Nerve Centre category.');
  }

  const requestedUrgency =
    typeof payload.urgency === 'string' ? payload.urgency.trim().toLowerCase() : '';
  if (requestedUrgency && !VALID_URGENCIES.includes(requestedUrgency as ReportPriority)) {
    errors.push('Invalid urgency level.');
  }

  if (errors.length > 0 || !countyObj) {
    return { valid: false, errors };
  }

  const category: NerveCentreCategory = requestedCategory
    ? (requestedCategory as NerveCentreCategory)
    : inferCategoryFromText(cleanedText);
  const urgency: ReportPriority = requestedUrgency
    ? (requestedUrgency as ReportPriority)
    : inferUrgencyFromText(cleanedText, category);

  const rawConstituency =
    typeof payload.constituency === 'string' && payload.constituency.trim().length >= 2
      ? payload.constituency.trim().slice(0, 64)
      : countyObj.constituencies[0];

  const senderRaw =
    typeof payload.from === 'string'
      ? payload.from
      : typeof payload.phoneNumber === 'string'
        ? payload.phoneNumber
        : 'simulator';

  const channelRaw = typeof payload.channel === 'string' ? payload.channel : '';
  const isUssd = Boolean(payload.sessionId || payload.serviceCode || channelRaw === 'ussd_gateway');
  const channel: NerveCentreAlert['channel'] =
    channelRaw === 'sms_simulator'
      ? 'sms_simulator'
      : channelRaw === 'offline_pwa'
        ? 'offline_pwa'
        : isUssd
          ? 'ussd_gateway'
          : 'africastalking_sms';

  const piiScan = stripMonitorPii(cleanedText);
  const idSeed =
    typeof payload.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(payload.id)
      ? `nc_${payload.id}`
      : `nc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const alert: NerveCentreAlert = {
    id: idSeed,
    channel,
    gatewayMessageId:
      typeof payload.id === 'string' ? payload.id.slice(0, 64) : `AT-${Date.now().toString(36).toUpperCase()}`,
    senderAlias: maskSenderAlias(senderRaw),
    county: countyObj.county,
    constituency: rawConstituency,
    lat: countyObj.lat,
    lng: countyObj.lng,
    category,
    urgency,
    rawText: cleanedText,
    sanitizedText: piiScan.sanitizedText,
    piiStripped: !piiScan.hadPii,
    piiDetectedTypes: piiScan.detectedTypes,
    verificationStatus: 'pending_verification',
    crossChecksCount: 0,
    crossCheckNotes: [],
    isPeaceFirstPositive: NERVE_CATEGORY_META[category].isPositive,
    receivedAt: nowIso,
    updatedAt: nowIso,
    syncState: 'synced',
  };

  const ack = isUssd
    ? `END PeaceNet Kenya Nerve Centre: Asante. Signal logged for ${alert.county} (${alert.constituency}). Ref ${alert.id.slice(0, 10)}.`
    : `PeaceNet Kenya Nerve Centre: Received for ${alert.county} (${alert.constituency}). Monitor ID ${alert.senderAlias} protected.`;

  return {
    valid: true,
    errors: [],
    alert,
    africasTalkingAck: ack,
  };
}

export function nerveAlertToFieldReport(alert: NerveCentreAlert): FieldReport {
  const catMeta = NERVE_CATEGORY_META[alert.category];
  return {
    id: alert.id,
    title: `${catMeta.labelEn} — ${alert.constituency}, ${alert.county}`,
    summary: alert.piiStripped ? alert.sanitizedText : stripMonitorPii(alert.rawText).sanitizedText,
    county: alert.county,
    subCounty: alert.constituency,
    lat: alert.lat,
    lng: alert.lng,
    category: catMeta.mappedReportCategory,
    priority: alert.urgency,
    channel: alert.channel === 'offline_pwa' ? 'offline_pwa' : 'sms_ussd',
    status:
      alert.verificationStatus === 'resolved_deescalation'
        ? 'resolved'
        : alert.verificationStatus === 'verified'
          ? 'triaged'
          : 'new',
    authorId: alert.senderAlias.toLowerCase().replace(/[^a-z0-9_-]/g, '_'),
    authorName: `Protected Monitor (${alert.senderAlias})`,
    visibility: alert.category === 'gbv_security' ? 'restricted' : 'public',
    createdAt: alert.receivedAt,
    updatedAt: alert.updatedAt,
    syncState: alert.syncState ?? 'synced',
  };
}

export function buildNerveCollisionPackage(
  alert: NerveCentreAlert,
  organizations: Organization[],
  projects: CoalitionProject[],
  forums: InclusiveForum[],
  nowIso: string = new Date().toISOString()
): NerveCollisionPackage {
  const report = nerveAlertToFieldReport(alert);
  const rec = computeReportCollisions(report, organizations, projects, forums, 360);

  const nearbyCbos = organizations
    .map((org) => ({
      org,
      distanceKm: haversineKm(alert.lat, alert.lng, org.lat, org.lng),
      overlapTerms: org.focusAreas.slice(0, 3),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 4);

  const interFaithLeaders = INTERFAITH_ACTORS.map((actor) => ({
    actor,
    distanceKm: haversineKm(alert.lat, alert.lng, actor.lat, actor.lng),
  }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);

  const mediationPlaybooks = MEDIATION_PLAYBOOKS.filter((pb) =>
    pb.categories.includes(alert.category)
  );

  const countyMeta = findKenyaCounty47(alert.county);
  const activeProjects = projects
    .filter((p) => p.status !== 'completed')
    .sort((a, b) => {
      const aExact = a.county.toLowerCase() === alert.county.toLowerCase() ? 1 : 0;
      const bExact = b.county.toLowerCase() === alert.county.toLowerCase() ? 1 : 0;
      return bExact - aExact;
    })
    .slice(0, 2);

  const emergentTasks = rec
    ? generateCollaborationTasks(report, rec, 'backend_api', nowIso)
    : [];

  const leadCbo = nearbyCbos[0]?.org.name ?? 'County Peace Committee';
  const leadFaith = interFaithLeaders[0]?.actor.name ?? 'Inter-Faith Council Desk';
  const leadPlaybook = mediationPlaybooks[0]?.title ?? 'Rapid Dialogue Protocol';

  const emergentSummary = alert.isPeaceFirstPositive
    ? `1+1=3 Peace Amplification: Pairing this verified ${alert.constituency} peace milestone with ${leadCbo} and ${leadFaith} documents community-led gains across ${countyMeta?.region ?? alert.county}.`
    : `1+1=3 Coordinated De-escalation: Pairing this ${alert.constituency} (${alert.county}) SMS/offline signal with ${leadCbo}, ${leadFaith}, and "${leadPlaybook}" unlocks trusted local mediation within ${interFaithLeaders[0]?.actor.rapidDispatchWindow ?? '2–4 hours'}.`;

  return {
    alert,
    formulaBanner:
      '[Ground-Level SMS/Offline Field Reports] + [Interactive Kenya County Conflict & Peace Map] = [Coordinated Local De-escalation & Early Response]',
    synergyScore: rec?.synergyScore ?? 84,
    nearbyCbos,
    interFaithLeaders,
    mediationPlaybooks:
      mediationPlaybooks.length > 0 ? mediationPlaybooks : [MEDIATION_PLAYBOOKS[0]],
    activeProjects,
    emergentTasks,
    emergentSummary,
  };
}

export function computeKenya47Snapshots(
  nerveAlerts: NerveCentreAlert[],
  organizations: Organization[],
  fieldReports: FieldReport[]
): Kenya47CountySnapshot[] {
  return ALL_47_KENYA_COUNTIES.map((countyDef) => {
    const key = countyDef.county.toLowerCase();
    const countyNerve = nerveAlerts.filter((a) => a.county.toLowerCase() === key);
    const verifiedAlerts = countyNerve.filter(
      (a) => a.verificationStatus === 'verified' || a.verificationStatus === 'resolved_deescalation'
    );
    const openReports = fieldReports.filter(
      (r) => r.county.toLowerCase() === key && r.status !== 'resolved'
    );
    const dynamicOrgCount = organizations.filter((o) => o.county.toLowerCase() === key).length;

    const activeEarlyWarnings =
      countyNerve.filter(
        (a) =>
          !a.isPeaceFirstPositive &&
          a.verificationStatus !== 'resolved_deescalation' &&
          (a.verificationStatus === 'verified' || a.urgency === 'urgent')
      ).length + openReports.filter((r) => r.priority === 'urgent').length;

    const verifiedPeaceInitiatives =
      countyDef.baselinePeaceInitiatives +
      countyNerve.filter(
        (a) => a.isPeaceFirstPositive && a.verificationStatus === 'verified'
      ).length;

    const resolvedDeescalations =
      countyDef.baselineResolvedDeescalations +
      countyNerve.filter((a) => a.verificationStatus === 'resolved_deescalation').length;

    const activeCsoCount = Math.max(countyDef.baselineCsoCount, dynamicOrgCount + countyDef.baselineCsoCount - 1);

    const peaceMomentumScore = Math.max(
      48,
      Math.min(
        99,
        Math.round(
          74 +
            verifiedPeaceInitiatives * 2.5 +
            resolvedDeescalations * 3 -
            activeEarlyWarnings * 9
        )
      )
    );

    let primaryStatus: Kenya47CountySnapshot['primaryStatus'] = 'steady_harmony';
    if (activeEarlyWarnings > 0) {
      primaryStatus = 'early_warning';
    } else if (countyNerve.some((a) => a.verificationStatus === 'resolved_deescalation')) {
      primaryStatus = 'resolved_deescalation';
    } else if (
      countyNerve.some((a) => a.isPeaceFirstPositive && a.verificationStatus === 'verified') ||
      verifiedPeaceInitiatives >= 4
    ) {
      primaryStatus = 'peace_milestone';
    }

    return {
      countyDef,
      activeEarlyWarnings,
      verifiedPeaceInitiatives,
      activeCsoCount,
      resolvedDeescalations,
      peaceMomentumScore,
      verifiedAlerts,
      primaryStatus,
    };
  });
}

/**
 * DEMONSTRATION SEED DATA NOTICE:
 * Sample Nerve Centre SMS/USSD/PWA alerts below use clearly fictionalized
 * monitor aliases, masked phone numbers, and scenarios so operators can test
 * PII redaction, cross-checking, and 1+1=3 taskforce mobilization safely.
 */
export const NERVE_SEED_DISCLAIMER =
  'Fictionalized sample SMS/USSD alerts for end-to-end Nerve Centre demonstration and training.';

export const SEED_NERVE_CENTRE_ALERTS: NerveCentreAlert[] = [
  {
    id: 'nc_nakuru_molo_01',
    channel: 'africastalking_sms',
    gatewayMessageId: 'AT-KE-88412',
    senderAlias: 'MON-4192',
    county: 'Nakuru',
    constituency: 'Molo',
    lat: -0.248,
    lng: 35.734,
    category: 'rumour',
    urgency: 'urgent',
    rawText:
      'Urgent from Molo market: WhatsApp voice notes claiming market closure tomorrow are circulating near Elburgon road. Call John Kamau on 0722456789 for update.',
    sanitizedText:
      'Urgent from Molo market: WhatsApp voice notes claiming market closure tomorrow are circulating near Elburgon road. Call [PROTECTED-MONITOR] on [REDACTED-PHONE] for update.',
    piiStripped: false,
    piiDetectedTypes: ['Kenyan phone number', 'Informant name'],
    verificationStatus: 'pending_verification',
    crossChecksCount: 1,
    crossCheckNotes: [
      'Neighboring Njoro monitor confirmed market stall chairs have NOT called any closure; rumour traced to forwarded audio clip.',
    ],
    isPeaceFirstPositive: false,
    receivedAt: '2026-12-12T06:40:00Z',
    updatedAt: '2026-12-12T07:10:00Z',
    syncState: 'synced',
  },
  {
    id: 'nc_baringo_tiaty_02',
    channel: 'ussd_gateway',
    gatewayMessageId: 'AT-USSD-39104',
    senderAlias: 'MON-7731',
    county: 'Baringo',
    constituency: 'Tiaty',
    lat: 0.918,
    lng: 35.992,
    category: 'tension',
    urgency: 'urgent',
    rawText:
      'Dry-season borehole queue pressure rising near Chemolingot watering point as pastoralist herds converge from two wards. Elders requesting mediation before dusk.',
    sanitizedText:
      'Dry-season borehole queue pressure rising near Chemolingot watering point as pastoralist herds converge from two wards. Elders requesting mediation before dusk.',
    piiStripped: true,
    piiDetectedTypes: [],
    verificationStatus: 'verified',
    crossChecksCount: 2,
    crossCheckNotes: [
      'Marigat monitor confirmed two youth herder groups agreed to wait for elders’ timetable.',
      'Baringo South peace committee notified and ready for joint session.',
    ],
    isPeaceFirstPositive: false,
    receivedAt: '2026-12-12T05:15:00Z',
    updatedAt: '2026-12-12T06:50:00Z',
    syncState: 'synced',
  },
  {
    id: 'nc_tana_garsen_03',
    channel: 'offline_pwa',
    gatewayMessageId: 'PWA-TR-9021',
    senderAlias: 'MON-2084',
    county: 'Tana River',
    constituency: 'Garsen',
    lat: -2.273,
    lng: 40.111,
    category: 'peace_milestone',
    urgency: 'observe',
    rawText:
      'Community Peace Milestone: Farmers and pastoralist committees in Garsen jointly reopened two riverbank access corridors with 140 elders, women, and youth co-signing the seasonal rotation calendar.',
    sanitizedText:
      'Community Peace Milestone: Farmers and pastoralist committees in Garsen jointly reopened two riverbank access corridors with 140 elders, women, and youth co-signing the seasonal rotation calendar.',
    piiStripped: true,
    piiDetectedTypes: [],
    verificationStatus: 'verified',
    crossChecksCount: 3,
    crossCheckNotes: [
      'Verified by Tana Delta Farmers & Herders Accord Network and Coast Interfaith Council.',
    ],
    isPeaceFirstPositive: true,
    receivedAt: '2026-12-11T14:20:00Z',
    updatedAt: '2026-12-12T06:00:00Z',
    syncState: 'synced',
  },
  {
    id: 'nc_garissa_dadaab_04',
    channel: 'africastalking_sms',
    gatewayMessageId: 'AT-KE-88290',
    senderAlias: 'MON-5510',
    county: 'Garissa',
    constituency: 'Garissa Township',
    lat: -0.4536,
    lng: 39.6401,
    category: 'tension',
    urgency: 'elevated',
    rawText:
      'Resolved De-escalation: Inter-faith clerics and market women committees mediated a 3-day market stall dispute peacefully; full trade resumed this morning with joint youth stewards.',
    sanitizedText:
      'Resolved De-escalation: Inter-faith clerics and market women committees mediated a 3-day market stall dispute peacefully; full trade resumed this morning with joint youth stewards.',
    piiStripped: true,
    piiDetectedTypes: [],
    verificationStatus: 'resolved_deescalation',
    crossChecksCount: 2,
    crossCheckNotes: [
      'Confirmed by North Eastern Inter-Faith Harmony Forum; zero displacement and market operating normally.',
    ],
    isPeaceFirstPositive: true,
    receivedAt: '2026-12-11T09:10:00Z',
    updatedAt: '2026-12-12T05:30:00Z',
    syncState: 'synced',
  },
  {
    id: 'nc_kisumu_nyakach_05',
    channel: 'africastalking_sms',
    gatewayMessageId: 'AT-KE-88450',
    senderAlias: 'MON-6319',
    county: 'Kisumu',
    constituency: 'Nyakach',
    lat: -0.327,
    lng: 34.978,
    category: 'gbv_security',
    urgency: 'urgent',
    rawText:
      'Security & safe-route concern reported along evening footpath near Sondu market border. Witness ID 30482911 asked for women safe-escort lighting and referral via +254711908765.',
    sanitizedText:
      'Security & safe-route concern reported along evening footpath near Sondu market border. Witness [REDACTED-ID] asked for women safe-escort lighting and referral via [REDACTED-PHONE].',
    piiStripped: false,
    piiDetectedTypes: ['National ID number', 'Kenyan phone number'],
    verificationStatus: 'pending_verification',
    crossChecksCount: 0,
    crossCheckNotes: [],
    isPeaceFirstPositive: false,
    receivedAt: '2026-12-12T07:25:00Z',
    updatedAt: '2026-12-12T07:25:00Z',
    syncState: 'synced',
  },
  {
    id: 'nc_nairobi_kibra_06',
    channel: 'offline_pwa',
    gatewayMessageId: 'PWA-NB-1120',
    senderAlias: 'MON-1904',
    county: 'Nairobi',
    constituency: 'Kibra',
    lat: -1.313,
    lng: 36.787,
    category: 'peace_milestone',
    urgency: 'observe',
    rawText:
      'Youth Boda-Boda & Women Traders Cohesion Pact signed in Kibra with IRCK clerics: 220 youth volunteers trained as verified rumour-check ambassadors ahead of civic forums.',
    sanitizedText:
      'Youth Boda-Boda & Women Traders Cohesion Pact signed in Kibra with IRCK clerics: 220 youth volunteers trained as verified rumour-check ambassadors ahead of civic forums.',
    piiStripped: true,
    piiDetectedTypes: [],
    verificationStatus: 'verified',
    crossChecksCount: 2,
    crossCheckNotes: ['Co-verified by Nairobi Urban Wards Peace Hub & IRCK.'],
    isPeaceFirstPositive: true,
    receivedAt: '2026-12-11T16:45:00Z',
    updatedAt: '2026-12-12T04:20:00Z',
    syncState: 'synced',
  },
  {
    id: 'nc_isiolo_merti_07',
    channel: 'africastalking_sms',
    gatewayMessageId: 'AT-KE-88371',
    senderAlias: 'MON-9045',
    county: 'Isiolo',
    constituency: 'Merti',
    lat: 1.064,
    lng: 38.672,
    category: 'displacement',
    urgency: 'elevated',
    rawText:
      'Seasonal flash-flooding along Ewaso Nyiro banks prompted 18 pastoralist households near Merti to move to higher grazing ground; community elders requesting temporary water trucking coordination.',
    sanitizedText:
      'Seasonal flash-flooding along Ewaso Nyiro banks prompted 18 pastoralist households near Merti to move to higher grazing ground; community elders requesting temporary water trucking coordination.',
    piiStripped: true,
    piiDetectedTypes: [],
    verificationStatus: 'verified',
    crossChecksCount: 2,
    crossCheckNotes: ['Waso Basin Climate & Peace Initiative confirmed safe relocation site.'],
    isPeaceFirstPositive: false,
    receivedAt: '2026-12-12T04:10:00Z',
    updatedAt: '2026-12-12T06:15:00Z',
    syncState: 'synced',
  },
];
