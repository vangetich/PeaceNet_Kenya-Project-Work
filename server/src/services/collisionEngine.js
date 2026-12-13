import Organization from '../models/Organization.js';
import CoalitionProject from '../models/CoalitionProject.js';
import InclusiveForum from '../models/InclusiveForum.js';
import CollaborationTask from '../models/CollaborationTask.js';
import { resolveCountyMeta } from './piiScrubber.js';

export const PEACE_OPS_ENGINE_VERSION = '2.4.0-mern-mongo';

const CATEGORY_KEYWORDS = {
  resource_grazing: ['grazing', 'livestock', 'pastoral', 'herder', 'corridor', 'land', 'water'],
  intercommunal_dialogue: ['dialogue', 'inter-faith', 'elders', 'mediation', 'harmony', 'cohesion'],
  civic_election: ['election', 'civic', 'governance', 'media', 'budget', 'peace'],
  climate_water: ['water', 'borehole', 'climate', 'drought', 'river', 'rangeland'],
  youth_inclusion: ['youth', 'women', 'livelihood', 'cooperative', 'media', 'inclusion'],
  cross_border: ['cross-border', 'border', 'trade', 'early warning', 'pastoral'],
};

const EMERGENT_TYPE_BY_CATEGORY = {
  resource_grazing: 'shared_resource_corridor',
  climate_water: 'shared_resource_corridor',
  intercommunal_dialogue: 'community_peace_accord',
  civic_election: 'rapid_dialogue_taskforce',
  youth_inclusion: 'peace_dividend_brief',
  cross_border: 'rapid_dialogue_taskforce',
};

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

/**
 * MongoDB-backed 1+1=3 Collision Analysis Engine.
 * Matches an incoming FieldReport against verified Organizations, CoalitionProjects, and InclusiveForums
 * in MongoDB and generates actionable CollaborationTasks.
 */
export async function analyzeReportCollision(report, options = {}) {
  const maxDistanceKm = Math.min(Math.max(Number(options.maxDistanceKm) || 350, 25), 1200);
  const persistTasks = options.persistTasks !== false;

  const [orgDocs, projectDocs, forumDocs] = await Promise.all([
    Organization.find({ visibility: 'public' }).lean(),
    CoalitionProject.find({ visibility: 'public' }).lean(),
    InclusiveForum.find({ visibility: 'public' }).lean(),
  ]);

  const organizations = orgDocs.map((o) => ({
    id: o.externalId || o._id.toString(),
    name: o.name,
    orgType: o.orgType,
    county: o.county,
    region: o.region,
    lat: o.lat,
    lng: o.lng,
    focusAreas: o.focusAreas || [],
    verified: o.verified,
    memberCount: o.memberCount,
    ownerId: o.ownerId,
    visibility: o.visibility,
    createdAt: o.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: o.updatedAt?.toISOString?.() || new Date().toISOString(),
  }));

  const projects = projectDocs.map((p) => ({
    id: p.externalId || p._id.toString(),
    title: p.title,
    description: p.description,
    county: p.county,
    leadOrgId: p.leadOrgId,
    partnerOrgIds: p.partnerOrgIds || [],
    status: p.status,
    beneficiaries: p.beneficiaries,
    sdgTags: p.sdgTags || [],
    authorId: p.authorId,
    visibility: p.visibility,
    createdAt: p.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: p.updatedAt?.toISOString?.() || new Date().toISOString(),
  }));

  const forums = forumDocs.map((f) => ({
    id: f.externalId || f._id.toString(),
    title: f.title,
    prompt: f.prompt,
    county: f.county,
    language: f.language,
    participantGroups: f.participantGroups || [],
    consensusSummary: f.consensusSummary,
    status: f.status,
    replyCount: f.replyCount,
    authorId: f.authorId,
    visibility: f.visibility,
    createdAt: f.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: f.updatedAt?.toISOString?.() || new Date().toISOString(),
  }));

  const keywords = CATEGORY_KEYWORDS[report.category] || ['peace', 'dialogue'];
  const reportText = `${report.title || ''} ${report.summary || ''}`.toLowerCase();
  const countyMeta = resolveCountyMeta(report.county);
  const reportLat = typeof report.lat === 'number' ? report.lat : countyMeta.lat;
  const reportLng = typeof report.lng === 'number' ? report.lng : countyMeta.lng;

  const scoredOrgs = organizations
    .map((org) => {
      const distanceKm = haversineKm(reportLat, reportLng, org.lat, org.lng);
      const overlapTerms = org.focusAreas.filter((area) => {
        const lower = area.toLowerCase();
        return keywords.some((kw) => lower.includes(kw)) || reportText.includes(lower.split(' ')[0]);
      });
      const sameCountyBoost = org.county.toLowerCase() === String(report.county).toLowerCase() ? 35 : 0;
      const proximityScore = Math.max(0, 45 - distanceKm * 0.12);
      const thematicScore = Math.min(30, overlapTerms.length * 10);
      const total = Math.min(99, Math.round(sameCountyBoost + proximityScore + thematicScore));
      return { org, distanceKm, overlapTerms, score: total };
    })
    .filter((entry) => entry.distanceKm <= maxDistanceKm || entry.org.county === report.county)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const matchedOrganizations =
    scoredOrgs.length > 0
      ? scoredOrgs
      : organizations.slice(0, 2).map((org) => ({
          org,
          distanceKm: haversineKm(reportLat, reportLng, org.lat, org.lng),
          overlapTerms: org.focusAreas.slice(0, 2),
          score: 72,
        }));

  const matchedProject =
    projects.find((p) => p.county.toLowerCase() === String(report.county).toLowerCase()) ||
    projects.find((p) =>
      matchedOrganizations.some(
        (m) => m.org.id === p.leadOrgId || p.partnerOrgIds.includes(m.org.id)
      )
    );

  const matchedForum = forums.find(
    (f) => f.county.toLowerCase() === String(report.county).toLowerCase()
  );

  const primaryOrg = matchedOrganizations[0]?.org;
  const emergentType = EMERGENT_TYPE_BY_CATEGORY[report.category] || 'rapid_dialogue_taskforce';
  const synergyScore = Math.min(
    98,
    Math.max(
      76,
      Math.round(
        (matchedOrganizations[0]?.score || 75) +
          (matchedProject ? 8 : 0) +
          (matchedForum ? 5 : 0)
      )
    )
  );

  const emergentTitle = `${report.county} Rapid ${
    emergentType === 'shared_resource_corridor'
      ? 'Resource Corridor & Elders Mediation'
      : emergentType === 'community_peace_accord'
        ? 'Community Peace Accord Circle'
        : 'De-escalation & Civic Taskforce'
  }`;

  const emergentTitleSw = `Timu ya Haraka ya Amani na Mazungumzo — Kaunti ya ${report.county}`;

  const recommendation = primaryOrg
    ? {
        id: `rec_${report.id || Date.now().toString(36)}`,
        sourceReport: report,
        matchedOrganizations: matchedOrganizations.map(({ org, distanceKm, overlapTerms }) => ({
          org,
          distanceKm,
          overlapTerms,
        })),
        matchedProject,
        matchedForum,
        emergentTitle,
        emergentTitleSw,
        emergentType,
        synergyScore,
        rationaleEn: `1+1=3 Collision: Pairing this ${report.county} (${report.subCounty || report.county}) ${report.priority} signal with ${primaryOrg.name} (${matchedOrganizations[0].distanceKm} km away)${matchedProject ? ` and "${matchedProject.title}"` : ''} enables immediate local de-escalation.`,
        rationaleSw: `Muunganiko wa 1+1=3: Kuunganisha ripoti ya ${report.county} na ${primaryOrg.name} kunawezesha upatanishi wa haraka wa jamii.`,
      }
    : null;

  const nowIso = new Date().toISOString();
  const dueHours = report.priority === 'urgent' ? 6 : report.priority === 'elevated' ? 24 : 72;
  const collaborationTasks = [];

  if (primaryOrg) {
    const dispatchTaskId = `task_${report.id}_dispatch`;
    const taskPayload = {
      externalId: dispatchTaskId,
      sourceReportId: report.id,
      county: report.county,
      region: countyMeta.region,
      title: `Convene ${primaryOrg.name} for ${report.subCounty || report.county} de-escalation`,
      titleSw: `Shirikisha ${primaryOrg.name} kwa upatanishi ${report.subCounty || report.county}`,
      description: `Dispatch ${primaryOrg.name} (${matchedOrganizations[0].distanceKm} km) to verify ground facts, engage local elders & women leaders, and update the ${report.county} peace corridor status.`,
      moduleBridge: 'cso_rapid_dispatch',
      assignedOrgId: primaryOrg.id,
      assignedOrgName: primaryOrg.name,
      linkedProjectId: matchedProject?.id,
      linkedProjectTitle: matchedProject?.title,
      priority: report.priority || 'elevated',
      dueWindowHours: dueHours,
      synergyScore,
      status: 'proposed',
      checklist: [
        { id: `chk_${Date.now().toString(36)}_1`, label: `Verify ground signal in ${report.subCounty || report.county}`, done: false },
        { id: `chk_${Date.now().toString(36)}_2`, label: `Brief ${primaryOrg.name} focal leads & elders`, done: false },
        { id: `chk_${Date.now().toString(36)}_3`, label: `Publish de-escalation update to ${report.county} Observatory`, done: false },
      ],
      generatedBy: 'backend_api',
      authorId: options.actorId || 'peacenet_collision_engine',
      visibility: 'public',
    };

    if (persistTasks) {
      const saved = await CollaborationTask.findOneAndUpdate(
        { externalId: dispatchTaskId },
        { $setOnInsert: taskPayload },
        { upsert: true, new: true }
      );
      collaborationTasks.push(saved.toClientJSON());
    } else {
      collaborationTasks.push({
        ...taskPayload,
        id: dispatchTaskId,
        syncState: 'synced',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  if (matchedProject && primaryOrg) {
    const projectTaskId = `task_${report.id}_bridge`;
    const bridgePayload = {
      externalId: projectTaskId,
      sourceReportId: report.id,
      county: report.county,
      region: countyMeta.region,
      title: `Bridge signal into "${matchedProject.title}"`,
      titleSw: `Unganisha ripoti na mradi wa "${matchedProject.title}"`,
      description: `Connect the ${report.county} field observation directly into the active coalition workspace (${matchedProject.sdgTags.join(', ')}) to mobilize shared mediation toolkits.`,
      moduleBridge: 'coalition_project_bridge',
      assignedOrgId: primaryOrg.id,
      assignedOrgName: primaryOrg.name,
      linkedProjectId: matchedProject.id,
      linkedProjectTitle: matchedProject.title,
      priority: report.priority || 'elevated',
      dueWindowHours: Math.min(dueHours * 2, 72),
      synergyScore: Math.max(75, synergyScore - 2),
      status: 'proposed',
      checklist: [
        { id: `chk_${Date.now().toString(36)}_4`, label: `Share sanitized brief in ${matchedProject.title} workspace`, done: false },
        { id: `chk_${Date.now().toString(36)}_5`, label: `Confirm local partner leads & bilingual materials`, done: false },
      ],
      generatedBy: 'backend_api',
      authorId: options.actorId || 'peacenet_collision_engine',
      visibility: 'public',
    };

    if (persistTasks) {
      const saved = await CollaborationTask.findOneAndUpdate(
        { externalId: projectTaskId },
        { $setOnInsert: bridgePayload },
        { upsert: true, new: true }
      );
      collaborationTasks.push(saved.toClientJSON());
    } else {
      collaborationTasks.push({
        ...bridgePayload,
        id: projectTaskId,
        syncState: 'synced',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  return {
    analysisId: `anl_${Date.now().toString(36)}`,
    analyzedAt: nowIso,
    engineVersion: PEACE_OPS_ENGINE_VERSION,
    reportId: report.id,
    county: report.county,
    region: countyMeta.region,
    recommendation,
    collaborationTasks,
    matchedOrgCount: matchedOrganizations.length,
    matchedProjectCount: matchedProject ? 1 : 0,
    source: 'backend_api',
  };
}
