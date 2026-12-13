import { getRegionForCounty } from './kenya-regions';
import { BLUEPRINT_LIMITS } from './rbac';
import type {
  BackendCollisionAnalysisResult,
  CoalitionProject,
  CollaborationTask,
  CollisionLink,
  CollisionRecommendation,
  EmergentType,
  FieldReport,
  InclusiveForum,
  Organization,
  PeaceMapEvent,
  ReportCategory,
  ReportChannel,
  ReportPriority,
  SustainabilityMetric,
} from './types';

export const PEACE_OPS_ENGINE_VERSION = '2.0.0-ts-backend';
const EARTH_RADIUS_KM = 6371;

const VALID_CATEGORIES: readonly ReportCategory[] = [
  'resource_grazing',
  'intercommunal_dialogue',
  'civic_election',
  'climate_water',
  'youth_inclusion',
  'cross_border',
];

const VALID_PRIORITIES: readonly ReportPriority[] = ['observe', 'elevated', 'urgent'];

const VALID_CHANNELS: readonly ReportChannel[] = [
  'sms_ussd',
  'offline_pwa',
  'voice_desk',
  'partner_portal',
];

/**
 * Computes great-circle distance in kilometers between two geographic coordinates.
 */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

const CATEGORY_FOCUS_KEYWORDS: Record<ReportCategory, string[]> = {
  resource_grazing: ['pastoral', 'grazing', 'livestock', 'land', 'corridor', 'water'],
  intercommunal_dialogue: ['dialogue', 'inter-faith', 'mediation', 'elders', 'cohesion'],
  civic_election: ['civic', 'election', 'peace', 'youth', 'governance', 'media'],
  climate_water: ['climate', 'water', 'drought', 'pastoral', 'livelihood', 'environment'],
  youth_inclusion: ['youth', 'women', 'livelihood', 'sports', 'education', 'inclusion'],
  cross_border: ['cross-border', 'border', 'trade', 'pastoral', 'mediation', 'early warning'],
};

function selectEmergentType(category: ReportCategory, hasForum: boolean): EmergentType {
  if (category === 'resource_grazing' || category === 'climate_water') {
    return 'shared_resource_corridor';
  }
  if (hasForum && category === 'intercommunal_dialogue') {
    return 'community_peace_accord';
  }
  if (category === 'youth_inclusion') {
    return 'peace_dividend_brief';
  }
  return 'rapid_dialogue_taskforce';
}

function buildEmergentSynthesis(
  report: FieldReport,
  primaryOrg: Organization,
  secondaryOrg: Organization | undefined,
  emergentType: EmergentType
): { titleEn: string; titleSw: string; rationaleEn: string; rationaleSw: string } {
  const partnerNames = secondaryOrg ? `${primaryOrg.name} & ${secondaryOrg.name}` : primaryOrg.name;

  switch (emergentType) {
    case 'shared_resource_corridor':
      return {
        titleEn: `${report.county} Joint Grazing & Water Corridor Taskforce`,
        titleSw: `Kikosi cha Pamoja cha Malisho na Maji — ${report.county}`,
        rationaleEn: `Peace Service Operations: Pairing the ${report.subCounty} field signal with ${partnerNames} creates a negotiated water-and-grazing timetable before seasonal tensions escalate.`,
        rationaleSw: `Operesheni za Huduma za Amani: Kuunganisha ripoti ya ${report.subCounty} na ${partnerNames} kunaunda ratiba ya pamoja ya maji na malisho kabla ya mvutano kuongezeka.`,
      };
    case 'community_peace_accord':
      return {
        titleEn: `${report.county} Inter-Faith & Elders Peace Accord Circle`,
        titleSw: `Baraza la Makubaliano ya Amani ya Dini Mbalimbali — ${report.county}`,
        rationaleEn: `Peace Service Operations: Linking field observations in ${report.subCounty} with ${partnerNames} and active community forums convenes an inclusive peace covenant.`,
        rationaleSw: `Operesheni za Huduma za Amani: Kuunganisha ripoti za ${report.subCounty} na ${partnerNames} pamoja na mabaraza ya jamii kunazindua mkataba jumuishi wa amani.`,
      };
    case 'peace_dividend_brief':
      return {
        titleEn: `${report.county} Youth & Livelihood Resilience Compact`,
        titleSw: `Mpango wa Ustahimilivu wa Vijana na Maisha — ${report.county}`,
        rationaleEn: `Peace Service Operations: Combining ${report.subCounty} youth inclusion feedback with ${partnerNames} channels early warnings directly into shared livelihood micro-grants.`,
        rationaleSw: `Operesheni za Huduma za Amani: Kuchanganya maoni ya vijana wa ${report.subCounty} na ${partnerNames} kunaelekeza ishara za mapema kwenye miradi ya pamoja ya maisha.`,
      };
    default:
      return {
        titleEn: `${report.county} Rapid Community Dialogue Taskforce`,
        titleSw: `Kikosi cha Haraka cha Mazungumzo ya Jamii — ${report.county}`,
        rationaleEn: `Peace Service Operations: Connecting this ${report.channel.replace('_', '/')} early warning in ${report.subCounty} to ${partnerNames} unlocks trusted local mediation within hours.`,
        rationaleSw: `Operesheni za Huduma za Amani: Kuunganisha tahadhari hii ya ${report.subCounty} na ${partnerNames} kunawezesha upatanishi wa kuaminika ndani ya saa chache.`,
      };
  }
}

/**
 * Core Peace Service Operations Engine:
 * Evaluates spatial proximity, thematic overlap, and actor diversity (NGO + CBO + Inter-Faith)
 * to turn isolated field signals into emergent multi-stakeholder peace actions.
 */
export function computeReportCollisions(
  report: FieldReport,
  organizations: Organization[],
  projects: CoalitionProject[],
  forums: InclusiveForum[],
  maxDistanceKm = 240
): CollisionRecommendation | null {
  if (organizations.length === 0) return null;

  const keywords = CATEGORY_FOCUS_KEYWORDS[report.category];

  const scoredOrgs = organizations
    .map((org) => {
      const distanceKm = haversineKm(report.lat, report.lng, org.lat, org.lng);
      const sameCounty = org.county.toLowerCase() === report.county.toLowerCase();
      const overlapTerms = org.focusAreas.filter((area) =>
        keywords.some((kw) => area.toLowerCase().includes(kw))
      );

      // Score components (max 100)
      const proximityScore = sameCounty
        ? 45
        : distanceKm <= 80
          ? 36
          : distanceKm <= 160
            ? 24
            : distanceKm <= maxDistanceKm
              ? 14
              : 0;

      const themeScore = Math.min(30, overlapTerms.length * 14 + (overlapTerms.length > 0 ? 6 : 4));
      const diversityBonus =
        org.orgType === 'interfaith' || org.orgType === 'women_peace_council' ? 12 : 8;
      const verifiedBonus = org.verified ? 8 : 0;

      return {
        org,
        distanceKm,
        overlapTerms,
        sameCounty,
        score: proximityScore + themeScore + diversityBonus + verifiedBonus,
      };
    })
    .filter((entry) => entry.sameCounty || entry.distanceKm <= maxDistanceKm)
    .sort((a, b) => b.score - a.score);

  if (scoredOrgs.length === 0) return null;

  // Prefer pairing distinct actor types (e.g., Inter-Faith + CBO/NGO) for multi-actor diversity
  const primary = scoredOrgs[0];
  const diverseSecond = scoredOrgs.find(
    (entry) => entry.org.id !== primary.org.id && entry.org.orgType !== primary.org.orgType
  );
  const secondary = diverseSecond ?? scoredOrgs[1];

  const matchedOrganizations = [primary, ...(secondary ? [secondary] : [])].map((item) => ({
    org: item.org,
    distanceKm: item.distanceKm,
    overlapTerms: item.overlapTerms,
  }));

  const matchedProject =
    projects.find((p) => p.county.toLowerCase() === report.county.toLowerCase() && p.status !== 'completed') ??
    projects.find(
      (p) =>
        p.status !== 'completed' &&
        (p.partnerOrgIds.includes(primary.org.id) ||
          p.leadOrgId === primary.org.id ||
          (secondary && (p.partnerOrgIds.includes(secondary.org.id) || p.leadOrgId === secondary.org.id)))
    );

  const matchedForum = forums.find(
    (f) => f.county.toLowerCase() === report.county.toLowerCase() && f.status !== 'accord_adopted'
  );

  const emergentType = selectEmergentType(report.category, Boolean(matchedForum));
  const synthesis = buildEmergentSynthesis(
    report,
    primary.org,
    secondary?.org,
    emergentType
  );

  const multiActorBonus =
    secondary && primary.org.orgType !== secondary.org.orgType ? 6 : 0;
  const projectForumBonus = (matchedProject ? 4 : 0) + (matchedForum ? 4 : 0);
  const rawSynergy = Math.min(99, Math.round(primary.score * 0.88 + multiActorBonus + projectForumBonus));

  return {
    id: `rec_${report.id}_${primary.org.id}`,
    sourceReport: report,
    matchedOrganizations,
    matchedProject,
    matchedForum,
    emergentTitle: synthesis.titleEn,
    emergentTitleSw: synthesis.titleSw,
    emergentType,
    synergyScore: Math.max(52, rawSynergy),
    rationaleEn: synthesis.rationaleEn,
    rationaleSw: synthesis.rationaleSw,
  };
}

/**
 * Generates concrete cross-module collaboration tasks bridging an incoming Field Report
 * with matched CSOs, active Coalition Projects, and County Peace Map verification.
 */
export function generateCollaborationTasks(
  report: FieldReport,
  recommendation: CollisionRecommendation,
  source: 'backend_api' | 'offline_engine' = 'backend_api',
  nowIso: string = new Date().toISOString()
): CollaborationTask[] {
  const region = getRegionForCounty(report.county);
  const primary = recommendation.matchedOrganizations[0];
  const secondary = recommendation.matchedOrganizations[1];
  const dueHours = report.priority === 'urgent' ? 6 : report.priority === 'elevated' ? 24 : 48;

  const tasks: CollaborationTask[] = [];

  // Task 1: Rapid CSO/Inter-Faith Dispatch
  tasks.push({
    id: `task_${report.id}_dispatch`,
    sourceReportId: report.id,
    county: report.county,
    region,
    title: `Convene ${primary.org.name} for ${report.subCounty} rapid mediation`,
    titleSw: `Shirikisha ${primary.org.name} kwa upatanishi wa haraka ${report.subCounty}`,
    description: `Dispatch ${primary.org.name} (${primary.distanceKm} km from signal)${
      secondary ? ` alongside ${secondary.org.name} (${secondary.distanceKm} km)` : ''
    } to verify conditions and initiate community dialogue within ${dueHours} hours.`,
    moduleBridge: 'cso_rapid_dispatch',
    assignedOrgId: primary.org.id,
    assignedOrgName: primary.org.name,
    linkedProjectId: recommendation.matchedProject?.id,
    linkedProjectTitle: recommendation.matchedProject?.title,
    priority: report.priority,
    dueWindowHours: dueHours,
    synergyScore: recommendation.synergyScore,
    status: 'proposed',
    checklist: [
      { id: `${report.id}_c1`, label: `Confirm field monitor signal in ${report.subCounty}`, done: false },
      { id: `${report.id}_c2`, label: `Alert ${primary.org.name} county coordinator`, done: false },
      { id: `${report.id}_c3`, label: 'Log initial dialogue window on Kenya Peace Map', done: false },
    ],
    generatedBy: source,
    authorId: report.authorId,
    visibility: 'public',
    createdAt: nowIso,
    updatedAt: nowIso,
    syncState: source === 'backend_api' ? 'synced' : 'queued',
  });

  // Task 2: Active Coalition Project Bridge (when a coalition project matches)
  if (recommendation.matchedProject) {
    tasks.push({
      id: `task_${report.id}_coalition`,
      sourceReportId: report.id,
      county: report.county,
      region,
      title: `Align "${recommendation.matchedProject.title}" resources to ${report.subCounty}`,
      titleSw: `Oanisha rasilimali za "${recommendation.matchedProject.title}" na ${report.subCounty}`,
      description: `Bridge the ${report.category.replace(/_/g, ' ')} field report into the active coalition project (${recommendation.matchedProject.sdgTags.join(', ')}) to deliver shared peace-dividend support.`,
      moduleBridge: 'coalition_project_bridge',
      assignedOrgId: secondary?.org.id ?? primary.org.id,
      assignedOrgName: secondary?.org.name ?? primary.org.name,
      linkedProjectId: recommendation.matchedProject.id,
      linkedProjectTitle: recommendation.matchedProject.title,
      priority: report.priority === 'urgent' ? 'elevated' : report.priority,
      dueWindowHours: dueHours * 2,
      synergyScore: recommendation.synergyScore,
      status: 'proposed',
      checklist: [
        { id: `${report.id}_p1`, label: 'Brief Coalition Project lead partner on ward needs', done: false },
        { id: `${report.id}_p2`, label: 'Allocate shared mediation or resource-corridor toolkit', done: false },
      ],
      generatedBy: source,
      authorId: report.authorId,
      visibility: 'public',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncState: source === 'backend_api' ? 'synced' : 'queued',
    });
  }

  // Task 3: Inclusive Forum / Peace Map Verification
  tasks.push({
    id: `task_${report.id}_forum_map`,
    sourceReportId: report.id,
    county: report.county,
    region,
    title: recommendation.matchedForum
      ? `Cross-post ${report.subCounty} consensus prompt in ${report.county} Inclusive Forum`
      : `Verify ${report.subCounty} peace corridor status & publish bilingual update`,
    titleSw: recommendation.matchedForum
      ? `Wasilisha hoja ya ${report.subCounty} katika Baraza Jumuishi la ${report.county}`
      : `Thibitisha hali ya njia ya amani ${report.subCounty} kwa lugha mbili`,
    description: recommendation.matchedForum
      ? `Feed field signal evidence into "${recommendation.matchedForum.title}" so women peacebuilders, elders, and youth co-author a binding community schedule.`
      : `Open a bilingual English/Kiswahili community verification thread and update the ${report.county} County peace heatmap once local partners confirm stability.`,
    moduleBridge: recommendation.matchedForum ? 'inclusive_forum_dialogue' : 'peace_map_verification',
    assignedOrgId: primary.org.id,
    assignedOrgName: primary.org.name,
    linkedProjectId: recommendation.matchedProject?.id,
    linkedProjectTitle: recommendation.matchedProject?.title,
    priority: 'observe',
    dueWindowHours: 72,
    synergyScore: recommendation.synergyScore,
    status: 'proposed',
    checklist: [
      { id: `${report.id}_f1`, label: 'Draft bilingual (EN/SW) community summary', done: false },
      { id: `${report.id}_f2`, label: 'Confirm county heatmap status with field monitor', done: false },
    ],
    generatedBy: source,
    authorId: report.authorId,
    visibility: 'public',
    createdAt: nowIso,
    updatedAt: nowIso,
    syncState: source === 'backend_api' ? 'synced' : 'queued',
  });

  return tasks;
}

/**
 * Validates untrusted API input payloads for the backend Peace Service Operations engine.
 */
export function validateCollisionAnalysisPayload(body: unknown): {
  valid: boolean;
  errors: string[];
  report?: FieldReport;
  maxDistanceKm?: number;
} {
  const errors: string[] = [];
  if (!body || typeof body !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const raw = body as Record<string, unknown>;
  const r = (raw.report && typeof raw.report === 'object' ? raw.report : raw) as Record<string, unknown>;

  const title = typeof r.title === 'string' ? r.title.trim() : '';
  const summary = typeof r.summary === 'string' ? r.summary.trim() : '';
  const county = typeof r.county === 'string' ? r.county.trim() : '';
  const subCounty = typeof r.subCounty === 'string' ? r.subCounty.trim() : '';
  const lat = Number(r.lat);
  const lng = Number(r.lng);
  const category = r.category as ReportCategory;
  const priority = r.priority as ReportPriority;
  const channel = (r.channel ?? 'offline_pwa') as ReportChannel;

  if (title.length < BLUEPRINT_LIMITS.REPORT_TITLE_MIN || title.length > BLUEPRINT_LIMITS.REPORT_TITLE_MAX) {
    errors.push(`Field report title must be ${BLUEPRINT_LIMITS.REPORT_TITLE_MIN}–${BLUEPRINT_LIMITS.REPORT_TITLE_MAX} characters.`);
  }
  if (summary.length < BLUEPRINT_LIMITS.REPORT_SUMMARY_MIN || summary.length > BLUEPRINT_LIMITS.REPORT_SUMMARY_MAX) {
    errors.push(`Field report summary must be ${BLUEPRINT_LIMITS.REPORT_SUMMARY_MIN}–${BLUEPRINT_LIMITS.REPORT_SUMMARY_MAX} characters.`);
  }
  if (county.length < BLUEPRINT_LIMITS.COUNTY_MIN || county.length > BLUEPRINT_LIMITS.COUNTY_MAX) {
    errors.push('Valid Kenyan county is required.');
  }
  if (subCounty.length < BLUEPRINT_LIMITS.COUNTY_MIN || subCounty.length > BLUEPRINT_LIMITS.COUNTY_MAX) {
    errors.push('Valid sub-county or ward name is required.');
  }
  if (
    !Number.isFinite(lat) ||
    lat < BLUEPRINT_LIMITS.KENYA_LAT_MIN ||
    lat > BLUEPRINT_LIMITS.KENYA_LAT_MAX ||
    !Number.isFinite(lng) ||
    lng < BLUEPRINT_LIMITS.KENYA_LNG_MIN ||
    lng > BLUEPRINT_LIMITS.KENYA_LNG_MAX
  ) {
    errors.push('Coordinates must be finite numbers inside Kenya geographic bounds.');
  }
  if (!VALID_CATEGORIES.includes(category)) {
    errors.push('Invalid report category.');
  }
  if (!VALID_PRIORITIES.includes(priority)) {
    errors.push('Invalid report priority.');
  }
  if (!VALID_CHANNELS.includes(channel)) {
    errors.push('Invalid report intake channel.');
  }

  const maxDistanceKm =
    raw.maxDistanceKm !== undefined
      ? Math.max(25, Math.min(500, Number(raw.maxDistanceKm) || 240))
      : 240;

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const nowIso = new Date().toISOString();
  const idRaw = typeof r.id === 'string' && BLUEPRINT_LIMITS.ID_PATTERN.test(r.id)
    ? r.id
    : `rep_${Date.now().toString(36)}`;

  const normalizedReport: FieldReport = {
    id: idRaw,
    title,
    summary,
    county,
    subCounty,
    lat,
    lng,
    category,
    priority,
    channel,
    status: 'new',
    authorId:
      typeof r.authorId === 'string' && BLUEPRINT_LIMITS.ID_PATTERN.test(r.authorId)
        ? r.authorId
        : 'field_monitor_api',
    authorName: typeof r.authorName === 'string' ? r.authorName.slice(0, 80) : undefined,
    visibility: 'public',
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : nowIso,
    updatedAt: nowIso,
    syncState: 'synced',
  };

  return { valid: true, errors: [], report: normalizedReport, maxDistanceKm };
}

/**
 * Full Backend Peace Service Operations analyzer invoked by /api/collisions/analyze
 * (and locally as deterministic fallback when rural monitors operate offline).
 */
export function analyzeFieldReportBackend(
  report: FieldReport,
  organizations: Organization[],
  projects: CoalitionProject[],
  forums: InclusiveForum[],
  options?: {
    maxDistanceKm?: number;
    source?: 'backend_api' | 'offline_engine';
    analyzedAt?: string;
  }
): BackendCollisionAnalysisResult {
  const analyzedAt = options?.analyzedAt ?? new Date().toISOString();
  const source = options?.source ?? 'backend_api';
  const maxDistanceKm = options?.maxDistanceKm ?? 240;

  const recommendation = computeReportCollisions(
    report,
    organizations,
    projects,
    forums,
    maxDistanceKm
  );

  const collaborationTasks = recommendation
    ? generateCollaborationTasks(report, recommendation, source, analyzedAt)
    : [];

  return {
    analysisId: `pso_${report.id}_${Date.now().toString(36)}`,
    analyzedAt,
    engineVersion: PEACE_OPS_ENGINE_VERSION,
    reportId: report.id,
    county: report.county,
    region: getRegionForCounty(report.county),
    recommendation,
    collaborationTasks,
    matchedOrgCount: recommendation?.matchedOrganizations.length ?? 0,
    matchedProjectCount: recommendation?.matchedProject ? 1 : 0,
    source,
  };
}

export interface NationalPeacePulse {
  cohesionIndex: number;
  activeCollisionsCount: number;
  verifiedAccordsCount: number;
  openAlertsCount: number;
  linkedCoveragePercent: number;
  totalBeneficiaries: number;
  avgSustainabilityProgress: number;
}

/**
 * Aggregates live peace metrics across modules for the PeaceNet Kenya dashboard.
 */
export function computeNationalPeacePulse(
  reports: FieldReport[],
  events: PeaceMapEvent[],
  projects: CoalitionProject[],
  collisions: CollisionLink[],
  metrics: SustainabilityMetric[]
): NationalPeacePulse {
  const openAlerts = reports.filter((r) => r.status !== 'resolved');
  const linkedOrResolved = reports.filter(
    (r) => r.status === 'linked_taskforce' || r.status === 'resolved'
  );
  const linkedCoveragePercent =
    reports.length === 0 ? 100 : Math.round((linkedOrResolved.length / reports.length) * 100);

  const verifiedAccordsCount = events.filter((e) => e.status === 'verified_accord').length;
  const activeCollisionsCount = collisions.filter(
    (c) => c.status === 'activated' || c.status === 'completed'
  ).length;
  const totalBeneficiaries = projects.reduce((sum, p) => sum + p.beneficiaries, 0);

  const metricProgressValues = metrics.map((m) => {
    const span = m.target - m.baseline;
    if (span === 0) return 100;
    const pct = ((m.value - m.baseline) / span) * 100;
    return Math.max(0, Math.min(100, pct));
  });
  const avgSustainabilityProgress =
    metricProgressValues.length === 0
      ? 0
      : Math.round(
          metricProgressValues.reduce((sum, v) => sum + v, 0) / metricProgressValues.length
        );

  const urgentPenalty = openAlerts.filter((r) => r.priority === 'urgent').length * 3;
  const collisionLift = Math.min(18, activeCollisionsCount * 3 + verifiedAccordsCount * 4);
  const cohesionIndex = Math.max(
    45,
    Math.min(98, Math.round(62 + linkedCoveragePercent * 0.18 + collisionLift - urgentPenalty))
  );

  return {
    cohesionIndex,
    activeCollisionsCount,
    verifiedAccordsCount,
    openAlertsCount: openAlerts.length,
    linkedCoveragePercent,
    totalBeneficiaries,
    avgSustainabilityProgress,
  };
}
