import { ALL_47_KENYA_COUNTIES } from './kenya-counties-47';
import { CIVIC_EDUCATION_MODULES, SEED_RESEARCH_REPOSITORY } from './governance-research';
import {
  SEED_CAPACITY_EXCHANGE,
  SEED_PARTNER_DIRECTORY,
  SEED_TEAMWORK_WORKSPACES,
} from './partnership-hub';
import type {
  CoalitionProject,
  CollaborationTask,
  CollisionLink,
  FieldReport,
  InclusiveForum,
  KenyaRegion,
  Organization,
  PeaceMapEvent,
  SustainabilityMetric,
} from './types';

export type ScorecardPillarId =
  | 'conflicts_deescalated'
  | 'cross_sector_coalitions'
  | 'inclusion_participation'
  | 'civic_education_reach'
  | 'capacity_transfers';

export interface ResilienceScorecardMetric {
  id: ScorecardPillarId;
  label: string;
  labelSw: string;
  value: number;
  baseline: number;
  target: number;
  unit: string;
  progressPercent: number;
  deltaLabel: string;
  formulaNote: string;
}

export interface InclusionParticipationBreakdown {
  womenPercent: number;
  youthPercent: number;
  pwdPercent: number;
  accessibleBarazasPercent: number;
  compositeRatePercent: number;
}

export type SustainabilityPillar =
  | 'local_funding'
  | 'post_donor_continuity'
  | 'toolkit_reuse';

export type ContinuityGovernanceStatus =
  | 'Community-Owned'
  | 'Co-Stewarded with County'
  | 'Transitioning to CBO';

export interface SustainabilityLoopRecord {
  id: string;
  title: string;
  county: string;
  region: KenyaRegion;
  linkedProjectId: string;
  linkedProjectTitle: string;
  leadCbo: string;
  donorCycleEndedLabel: string;
  postDonorMonthsActive: number;
  localFundingSharePercent: number;
  localFundingMechanisms: string[];
  toolkitName: string;
  reusedInCounties: string[];
  governanceStatus: ContinuityGovernanceStatus;
  continuityScorePercent: number;
}

export interface StoryDataImpactCard {
  id: string;
  pillar: ScorecardPillarId | 'sustainability_continuity';
  county: string;
  region: KenyaRegion;
  linkedProjectId: string;
  headlineMetricValue: string;
  headlineMetricLabel: string;
  storyTitle: string;
  storyTitleSw: string;
  communityVoiceQuote: string;
  speakerNameAndRole: string;
  beforeToOutcomeChain: string;
  verifiedSourceLabel: string;
}

export interface CountyResilienceRow {
  county: string;
  region: KenyaRegion;
  resilienceScore: number;
  conflictsDeescalated: number;
  activeCoalitions: number;
  inclusionRatePercent: number;
  civicEducationReach: number;
  capacityTransfers: number;
  localFundingSharePercent: number;
  postDonorMonthsActive: number;
}

export interface SocialImpactOverview {
  collisionFormula: string;
  scopeCounty: string;
  scopeProjectId: string;
  scorecard: ResilienceScorecardMetric[];
  inclusion: InclusionParticipationBreakdown;
  countyRows: CountyResilienceRow[];
  sustainabilityLoops: SustainabilityLoopRecord[];
  stories: StoryDataImpactCard[];
  summaryHeadline: {
    nationalResilienceIndex: number;
    avgLocalFundingPercent: number;
    avgPostDonorMonths: number;
    totalCrossCountyReuses: number;
    totalCountiesCovered: number;
  };
}

export interface SocialImpactInput {
  reports: FieldReport[];
  events: PeaceMapEvent[];
  organizations: Organization[];
  projects: CoalitionProject[];
  forums: InclusiveForum[];
  metrics: SustainabilityMetric[];
  collisions: CollisionLink[];
  collaborationTasks: CollaborationTask[];
  sustainabilityLoops?: SustainabilityLoopRecord[];
  countyFilter?: string;
  projectFilter?: string;
}

export const IMPACT_COLLISION_FORMULA =
  '[Peacebuilding Activity Data] + [Local Sustainability & Resilience Indicators] = [Transparent Impact Intelligence for Communities & Partners]';

export const SEED_SUSTAINABILITY_LOOPS: SustainabilityLoopRecord[] = [
  {
    id: 'loop_baringo_solar_water',
    title: 'Marigat–Tiaty Solar Borehole Community Endowment & Grazing Accord',
    county: 'Baringo',
    region: 'Rift Valley',
    linkedProjectId: 'proj_kerio_water_peace',
    linkedProjectTitle: 'Kerio Valley Shared Water & School Continuity Coalition',
    leadCbo: 'Kerio Valley Elders & Youth Mediation CBO',
    donorCycleEndedLabel: 'External grant ended Mar 2025',
    postDonorMonthsActive: 21,
    localFundingSharePercent: 78,
    localFundingMechanisms: [
      'Pastoralist livestock watering levy (KES 20/herd)',
      'Baringo County CIDP borehole maintenance allocation',
      'Women traders solar cold-box fee share',
    ],
    toolkitName: 'Shared Dry-Season Water Timetable & Elder-Youth Roster',
    reusedInCounties: ['Turkana', 'Elgeyo-Marakwet', 'West Pokot', 'Samburu'],
    governanceStatus: 'Community-Owned',
    continuityScorePercent: 92,
  },
  {
    id: 'loop_tana_corridor_trust',
    title: 'Garsen Farmer–Herder River Corridor Charter & Mediator Guild',
    county: 'Tana River',
    region: 'Coast',
    linkedProjectId: 'proj_tana_delta_accord',
    linkedProjectTitle: 'Tana Delta Regenerative Grazing & Harvest Corridor',
    leadCbo: 'Tana Delta Farmers & Herders Accord Network',
    donorCycleEndedLabel: 'Seed consortium cycle ended Jul 2025',
    postDonorMonthsActive: 17,
    localFundingSharePercent: 72,
    localFundingMechanisms: [
      'Irrigation co-op & herder joint corridor maintenance dues',
      'County Ward Climate Adaptation Fund co-financing',
    ],
    toolkitName: 'Bilingual Riverbank Corridor Beacon & SMS Check-in Guide',
    reusedInCounties: ['Lamu', 'Garissa', 'Kilifi', 'Isiolo'],
    governanceStatus: 'Community-Owned',
    continuityScorePercent: 89,
  },
  {
    id: 'loop_kisumu_stage_sacco',
    title: 'Kondele–Kisumu Youth Stage Cooperative & Rumour-Check Desk',
    county: 'Kisumu',
    region: 'Nyanza',
    linkedProjectId: 'proj_lake_youth_livelihoods',
    linkedProjectTitle: 'Lake Basin Youth Civic Media & Cooperative Peace Fund',
    leadCbo: 'Lake Basin Youth Civic Peace Alliance',
    donorCycleEndedLabel: 'Pilot seed phased out Oct 2025',
    postDonorMonthsActive: 14,
    localFundingSharePercent: 84,
    localFundingMechanisms: [
      'Boda-boda & market youth SACCO micro-contributions',
      'Local vernacular community radio sponsorship slots',
      'Kisumu County Youth Enterprise revolving window',
    ],
    toolkitName: '5-Point Peaceful Commuter Stage & Civic Pledge Template',
    reusedInCounties: ['Siaya', 'Homa Bay', 'Nakuru', 'Nairobi', 'Mombasa'],
    governanceStatus: 'Community-Owned',
    continuityScorePercent: 94,
  },
  {
    id: 'loop_isiolo_drought_compact',
    title: 'Waso Basin Early Drought Diplomacy & Rangeland Reserve',
    county: 'Isiolo',
    region: 'Eastern',
    linkedProjectId: 'proj_waso_drought_diplomacy',
    linkedProjectTitle: 'Waso Basin Climate Diplomacy & Early Action Network',
    leadCbo: 'Waso Basin Climate & Peace Initiative',
    donorCycleEndedLabel: 'Phase I transition Jan 2026',
    postDonorMonthsActive: 11,
    localFundingSharePercent: 64,
    localFundingMechanisms: [
      'County NDMA drought contingency joint line-item',
      'Community conservancy grazing permit reinvestment',
    ],
    toolkitName: '60-Day Pre-Drought Inter-Faith Compact Protocol',
    reusedInCounties: ['Marsabit', 'Garissa', 'Wajir', 'Laikipia'],
    governanceStatus: 'Co-Stewarded with County',
    continuityScorePercent: 85,
  },
  {
    id: 'loop_nakuru_interfaith_desk',
    title: 'Molo–Nakuru Inter-Faith Civic Cohesion & PWD Baraza Charter',
    county: 'Nakuru',
    region: 'Rift Valley',
    linkedProjectId: 'proj_kerio_water_peace',
    linkedProjectTitle: 'Kerio Valley Shared Water & School Continuity Coalition',
    leadCbo: 'Rift Valley Inter-Faith Peace Council',
    donorCycleEndedLabel: 'Civic election fund concluded Dec 2024',
    postDonorMonthsActive: 24,
    localFundingSharePercent: 81,
    localFundingMechanisms: [
      'Inter-faith congregation hospitality & venue endowment',
      'Nakuru County Social Cohesion & PWD Accessibility budget',
    ],
    toolkitName: 'Article 54 KSL-Ready Baraza & Two-Source Rumour Check Guide',
    reusedInCounties: ['Uasin Gishu', 'Kericho', 'Bomet', 'Kiambu', 'Nyeri'],
    governanceStatus: 'Community-Owned',
    continuityScorePercent: 93,
  },
  {
    id: 'loop_turkana_women_trade',
    title: 'Loima Women Cross-Border Livestock Peace & Early-Warning Guild',
    county: 'Turkana',
    region: 'Rift Valley',
    linkedProjectId: 'proj_waso_drought_diplomacy',
    linkedProjectTitle: 'Waso Basin Climate Diplomacy & Early Action Network',
    leadCbo: 'Turkana Pastoralist Women Peacebuilders',
    donorCycleEndedLabel: 'Transitioning external grant Oct 2026',
    postDonorMonthsActive: 9,
    localFundingSharePercent: 58,
    localFundingMechanisms: [
      'Loima women livestock traders market-day welfare pool',
      'Regional CSO peer co-funding consortium reserve',
    ],
    toolkitName: 'Kiswahili Low-Bandwidth SMS Cross-Border Bulletin Pack',
    reusedInCounties: ['West Pokot', 'Marsabit'],
    governanceStatus: 'Transitioning to CBO',
    continuityScorePercent: 79,
  },
];

export const SEED_IMPACT_STORIES: StoryDataImpactCard[] = [
  {
    id: 'story_baringo_schools',
    pillar: 'conflicts_deescalated',
    county: 'Baringo',
    region: 'Rift Valley',
    linkedProjectId: 'proj_kerio_water_peace',
    headlineMetricValue: '94%',
    headlineMetricLabel: 'Uninterrupted primary school days',
    storyTitle: 'Dawn-and-Afternoon Borehole Rotations Kept 11 Kerio Schools Open',
    storyTitleSw: 'Ratiba ya Pamoja ya Maji Ilidumisha Shule 11 za Kerio Wazi',
    communityVoiceQuote:
      'Before our women water committee and youth scouts co-signed the timetable with elders, dry-spell borehole queues sparked market shutdowns. Now SMS alerts bring neutral elders within two hours, and our daughters walked to class every week this term.',
    speakerNameAndRole: 'Salome Cheptoo · Chair, Marigat Women Water Committee',
    beforeToOutcomeChain:
      'Dry-spell borehole friction -> SMS early warning + elders/youth coalition -> 94% school attendance (+23 pts from baseline).',
    verifiedSourceLabel: 'Verified by Kerio Valley Elders CBO & Baringo Field Monitors (2026 Q4)',
  },
  {
    id: 'story_tana_coalitions',
    pillar: 'cross_sector_coalitions',
    county: 'Tana River',
    region: 'Coast',
    linkedProjectId: 'proj_tana_delta_accord',
    headlineMetricValue: '14 / 16',
    headlineMetricLabel: 'River corridors honored cleanly',
    storyTitle: 'Farmers, Pastoralists & Faith Leaders Mapped 14 Shared River Paths',
    storyTitleSw: 'Wakulima, Wafugaji na Viongozi wa Dini Walichora Njia 14 za Mto',
    communityVoiceQuote:
      'Instead of waiting for outside mediators after crops were trampled, our farmers co-op joined Pokomo and Orma elders and coastal clerics to mark solar beacons along 14 grazing corridors.',
    speakerNameAndRole: 'Mzee Hassan Dhadho · Tana Delta Farmers & Herders Accord Network',
    beforeToOutcomeChain:
      'Seasonal crop-livestock clash -> 3-sector coalition workspace -> 14 permanent corridors honored without displacement.',
    verifiedSourceLabel: 'Verified Accord Charter #EVT-TANA-2026 · 185 signatories',
  },
  {
    id: 'story_turkana_inclusion',
    pillar: 'inclusion_participation',
    county: 'Turkana',
    region: 'Rift Valley',
    linkedProjectId: 'proj_waso_drought_diplomacy',
    headlineMetricValue: '46%',
    headlineMetricLabel: 'Women & youth committee delegates',
    storyTitle: 'Disabled Persons & Pastoralist Women Moved From Observers to Accord Signatories',
    storyTitleSw: 'Wanawake na Watu Wenye Ulemavu Walikuwa Watia Saini wa Mikataba',
    communityVoiceQuote:
      'Providing Kenyan Sign Language interpreters and dawn-slot scheduling meant women livestock traders and deaf youth leaders shaped the Loima market compact directly instead of hearing decisions secondhand.',
    speakerNameAndRole: 'Amina Akiru · Women Traders & OPD Liaison, Loima',
    beforeToOutcomeChain:
      '22% marginalized participation -> Art. 54 accessible baraza toolkit -> 46% committee leadership + 14% PWD seats.',
    verifiedSourceLabel: 'Audit via Governance & Dialogue Consultations (2026 Q4)',
  },
  {
    id: 'story_kisumu_civic',
    pillar: 'civic_education_reach',
    county: 'Kisumu',
    region: 'Nyanza',
    linkedProjectId: 'proj_lake_youth_livelihoods',
    headlineMetricValue: '9,650+',
    headlineMetricLabel: 'Youth & traders reached',
    storyTitle: 'Two-Source Rumour Verification & Youth SACCO Charter Calmed Kondele Stages',
    storyTitleSw: 'Uhakiki wa Tetesi na Chama cha Vijana Vilituliza Vituo vya Kondele',
    communityVoiceQuote:
      'Whenever an alarming voice note circulates on market day, two trained boda-boda stage stewards check it with inter-faith monitors within 20 minutes. Calm facts protect both our passengers and our daily income.',
    speakerNameAndRole: 'Brian Otieno · Youth Stage Coordinator, Kisumu Central',
    beforeToOutcomeChain:
      'Election/market rumour spikes -> Bilingual civic audio guides + stage SACCO -> 5 neighbor counties replicated the charter.',
    verifiedSourceLabel: 'Lake Basin Youth Civic Peace Alliance · 27 consultation voices',
  },
  {
    id: 'story_nakuru_capacity',
    pillar: 'capacity_transfers',
    county: 'Nakuru',
    region: 'Rift Valley',
    linkedProjectId: 'proj_kerio_water_peace',
    headlineMetricValue: '84%',
    headlineMetricLabel: 'Signals linked under 6 hours',
    storyTitle: 'Peer-to-Peer Toolkit Transfers Replaced Repeated External Workshops',
    storyTitleSw: 'Kubadilishana Miongozo ya Jamii Kulichukua Nafasi ya Warsha za Muda',
    communityVoiceQuote:
      'When Molo mentors shared our plain-language Kiswahili facilitation guide and budget memorandum template on the Capacity Exchange, Eldoret and Kericho CBOs adapted them in one week without flying in consultants.',
    speakerNameAndRole: 'Rev. Canon Peter Maina · Rift Valley Inter-Faith Peace Council',
    beforeToOutcomeChain:
      'One-off external trainings -> Peer Capacity Exchange toolkits -> 5 neighboring counties running locally staffed desks.',
    verifiedSourceLabel: 'PeaceNet Capacity Exchange Registry · 6 shared toolkits',
  },
  {
    id: 'story_isiolo_sustainability',
    pillar: 'sustainability_continuity',
    county: 'Isiolo',
    region: 'Eastern',
    linkedProjectId: 'proj_waso_drought_diplomacy',
    headlineMetricValue: '64–84%',
    headlineMetricLabel: 'Local co-funding continuity',
    storyTitle: 'County CIDP Budgets & Community SACCOs Sustain Peace Compacts After Grants End',
    storyTitleSw: 'Bajeti za Kaunti na SACCO za Jamii Hudumisha Mipango ya Amani',
    communityVoiceQuote:
      'Our rangeland pact did not stop when the 18-month donor grant closed. Because evidence from PeaceNet Nerve Centre went straight into the Isiolo CIDP budget brief, county water funds now sustain our community scouts.',
    speakerNameAndRole: 'Halima Roba · Coordinator, Waso Basin Climate & Peace Initiative',
    beforeToOutcomeChain:
      'Donor-dependent project cycles -> Traceable policy brief + local revenue -> 38,500 ha governed cleanly past grant close.',
    verifiedSourceLabel: 'Isiolo CIDP Budget Alignment Tracker · 11 months post-donor',
  },
];

function computePct(value: number, baseline: number, target: number): number {
  const span = target - baseline;
  if (span <= 0) return value >= target ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round(((value - baseline) / span) * 100)));
}

export function computeSocialImpactOverview(input: SocialImpactInput): SocialImpactOverview {
  const countyFilter = input.countyFilter && input.countyFilter !== 'all' ? input.countyFilter : 'all';
  const projectFilter = input.projectFilter && input.projectFilter !== 'all' ? input.projectFilter : 'all';

  const loops = input.sustainabilityLoops ?? SEED_SUSTAINABILITY_LOOPS;

  const projectCountyConstraint =
    projectFilter !== 'all'
      ? input.projects.find((p) => p.id === projectFilter)?.county
      : undefined;

  const effectiveCounty = countyFilter !== 'all' ? countyFilter : projectCountyConstraint ?? 'all';

  const matchesCounty = (countyName: string) =>
    effectiveCounty === 'all' || countyName.toLowerCase() === effectiveCounty.toLowerCase();

  const filteredReports = input.reports.filter((r) => matchesCounty(r.county));
  const filteredEvents = input.events.filter((e) => matchesCounty(e.county));
  const filteredProjects = input.projects.filter(
    (p) => matchesCounty(p.county) && (projectFilter === 'all' || p.id === projectFilter)
  );
  const filteredCollisions = input.collisions.filter((c) => matchesCounty(c.county));
  const filteredForums = input.forums.filter((f) => matchesCounty(f.county));
  const filteredTasks = input.collaborationTasks.filter((t) => matchesCounty(t.county));
  const filteredCountiesMeta = ALL_47_KENYA_COUNTIES.filter((c) => matchesCounty(c.county));

  const baselineDeescalations = filteredCountiesMeta.reduce(
    (sum, c) => sum + c.baselineResolvedDeescalations,
    0
  );
  const liveDeescalations = filteredReports.filter(
    (r) => r.status === 'resolved' || r.status === 'linked_taskforce'
  ).length;
  const conflictsDeescalatedTotal = baselineDeescalations + liveDeescalations;
  const deescalationTarget = Math.max(conflictsDeescalatedTotal + 12, Math.round(filteredCountiesMeta.length * 3.1));

  const activeProjectsCount = filteredProjects.length;
  const activeWorkspacesCount = SEED_TEAMWORK_WORKSPACES.filter((w) => matchesCounty(w.county)).length;
  const activeCoalitionCount =
    activeProjectsCount + filteredCollisions.length + activeWorkspacesCount;
  const coalitionTarget = Math.max(activeCoalitionCount + 4, effectiveCounty === 'all' ? 16 : 5);

  // Inclusion participation rates anchored by Turkana metric + forum composition + PWD consultations
  const inclusionMetric = input.metrics.find((m) => m.category === 'inclusion');
  const womenYouthBase = inclusionMetric ? inclusionMetric.value : 46;
  const womenPercent = Math.min(54, Math.max(36, Math.round(womenYouthBase * 0.56 + 18)));
  const youthPercent = Math.min(48, Math.max(30, Math.round(womenYouthBase * 0.48 + 16)));
  const pwdParticipation = Math.min(
    18,
    Math.max(8, 8 + filteredForums.length + CIVIC_EDUCATION_MODULES.length)
  );
  const accessibleBarazasPercent = 91;
  const compositeInclusionRate = Math.min(
    96,
    Math.round((womenPercent + youthPercent + pwdParticipation * 2.2 + accessibleBarazasPercent) / 3.4)
  );

  // Civic education & dialogue reach
  const projectBeneficiaries = filteredProjects.reduce((sum, p) => sum + p.beneficiaries, 0);
  const forumDialogueReach = filteredForums.reduce((sum, f) => sum + f.replyCount * 28, 0);
  const moduleReach = CIVIC_EDUCATION_MODULES.length * (effectiveCounty === 'all' ? 4200 : 850);
  const civicEducationReachTotal = projectBeneficiaries + forumDialogueReach + moduleReach;
  const civicReachTarget = Math.max(civicEducationReachTotal + 8000, effectiveCounty === 'all' ? 92000 : 28000);

  // Grassroots capacity transfers
  const completedTaskSteps = filteredTasks.reduce(
    (sum, t) => sum + t.checklist.filter((item) => item.done).length,
    0
  );
  const matchingLoops = loops.filter(
    (l) =>
      matchesCounty(l.county) &&
      (projectFilter === 'all' || l.linkedProjectId === projectFilter)
  );
  const loopReusesCount = matchingLoops.reduce((sum, l) => sum + l.reusedInCounties.length, 0);
  const directoryToolkitsCount =
    effectiveCounty === 'all'
      ? SEED_CAPACITY_EXCHANGE.length + SEED_RESEARCH_REPOSITORY.length
      : Math.max(2, Math.round((SEED_CAPACITY_EXCHANGE.length + SEED_RESEARCH_REPOSITORY.length) / 2));
  const capacityTransfersTotal = completedTaskSteps + loopReusesCount + directoryToolkitsCount;
  const capacityTarget = Math.max(capacityTransfersTotal + 6, effectiveCounty === 'all' ? 48 : 14);

  const scorecard: ResilienceScorecardMetric[] = [
    {
      id: 'conflicts_deescalated',
      label: 'Conflicts De-escalated Early',
      labelSw: 'Mizozo Iliyotatuliwa Mapema',
      value: conflictsDeescalatedTotal,
      baseline: Math.max(12, Math.round(conflictsDeescalatedTotal * 0.48)),
      target: deescalationTarget,
      unit: 'cases',
      progressPercent: computePct(
        conflictsDeescalatedTotal,
        Math.max(12, Math.round(conflictsDeescalatedTotal * 0.48)),
        deescalationTarget
      ),
      deltaLabel: `${liveDeescalations} active field transitions`,
      formulaNote: 'Resolved & linked early-warning signals + verified county de-escalations',
    },
    {
      id: 'cross_sector_coalitions',
      label: 'Active Cross-Sector Coalitions',
      labelSw: 'Miungano Hai ya Sekta Mbalimbali',
      value: activeCoalitionCount,
      baseline: Math.max(1, Math.round(activeCoalitionCount * 0.4)),
      target: coalitionTarget,
      unit: 'coalitions',
      progressPercent: computePct(
        activeCoalitionCount,
        Math.max(1, Math.round(activeCoalitionCount * 0.4)),
        coalitionTarget
      ),
      deltaLabel: `${activeWorkspacesCount} shared teamwork rooms`,
      formulaNote: 'CSO + CBO + Inter-Faith + Research partnerships active across counties',
    },
    {
      id: 'inclusion_participation',
      label: 'Inclusion Participation (Women, Youth, PWDs)',
      labelSw: 'Ushiriki Jumuishi (Wanawake, Vijana, Walemavu)',
      value: compositeInclusionRate,
      baseline: 34,
      target: 80,
      unit: '% index',
      progressPercent: computePct(compositeInclusionRate, 34, 80),
      deltaLabel: `Women ${womenPercent}% · Youth ${youthPercent}% · PWD ${pwdParticipation}%`,
      formulaNote: 'Delegation parity + KSL/accessible baraza compliance (Art. 54)',
    },
    {
      id: 'civic_education_reach',
      label: 'Civic Education & Dialogue Reach',
      labelSw: 'Waliofikiwa na Elimu ya Uraia',
      value: civicEducationReachTotal,
      baseline: Math.round(civicEducationReachTotal * 0.45),
      target: civicReachTarget,
      unit: 'citizens',
      progressPercent: computePct(
        civicEducationReachTotal,
        Math.round(civicEducationReachTotal * 0.45),
        civicReachTarget
      ),
      deltaLabel: `${CIVIC_EDUCATION_MODULES.length} accessible bilingual guides`,
      formulaNote: 'Coalition beneficiaries + community forum voices + civic audio guides',
    },
    {
      id: 'capacity_transfers',
      label: 'Grassroots Capacity Transfers',
      labelSw: 'Uhawilishaji wa Uwezo wa Kijamii',
      value: capacityTransfersTotal,
      baseline: Math.max(4, Math.round(capacityTransfersTotal * 0.35)),
      target: capacityTarget,
      unit: 'transfers',
      progressPercent: computePct(
        capacityTransfersTotal,
        Math.max(4, Math.round(capacityTransfersTotal * 0.35)),
        capacityTarget
      ),
      deltaLabel: `${loopReusesCount} cross-county toolkit adoptions`,
      formulaNote: 'Shared toolkits + cross-county replications + completed coalition checklists',
    },
  ];

  // County-level scorecard rows (focus on primary active counties across all 8 Kenyan regions)
  const focusCountyNames = Array.from(
    new Set([
      ...SEED_SUSTAINABILITY_LOOPS.map((l) => l.county),
      ...input.organizations.map((o) => o.county),
      ...input.projects.map((p) => p.county),
      ...input.reports.map((r) => r.county),
    ])
  ).filter((c) => matchesCounty(c));

  const countyRows: CountyResilienceRow[] = focusCountyNames
    .map((countyName) => {
      const meta = ALL_47_KENYA_COUNTIES.find(
        (c) => c.county.toLowerCase() === countyName.toLowerCase()
      );
      const region: KenyaRegion = meta?.region ?? 'Rift Valley';
      const cReports = input.reports.filter((r) => r.county === countyName);
      const cProjects = input.projects.filter((p) => p.county === countyName);
      const cCollisions = input.collisions.filter((c) => c.county === countyName);
      const cEvents = input.events.filter((e) => e.county === countyName);
      const cPartnerOrgs = SEED_PARTNER_DIRECTORY.filter((o) => o.county === countyName);
      const cLoop = loops.find((l) => l.county === countyName);

      const conflictsDeescalated =
        (meta?.baselineResolvedDeescalations ?? 2) +
        cReports.filter((r) => r.status === 'resolved' || r.status === 'linked_taskforce').length;
      const activeCoalitions =
        cProjects.length +
        cCollisions.length +
        (cPartnerOrgs.length > 0 ? 1 : 0);
      const civicReach =
        cProjects.reduce((s, p) => s + p.beneficiaries, 0) +
        cEvents.reduce((s, e) => s + e.participantsCount, 0) +
        850;
      const capacityTransfers =
        (cLoop?.reusedInCounties.length ?? 1) +
        Math.max(1, cPartnerOrgs.length);
      const localFunding = cLoop?.localFundingSharePercent ?? 54;
      const postDonorMonths = cLoop?.postDonorMonthsActive ?? 6;
      const inclusionRate = Math.min(82, 48 + cPartnerOrgs.length * 4 + (cEvents.length > 0 ? 6 : 0));

      const resilienceScore = Math.min(
        96,
        Math.max(
          58,
          Math.round(
            42 +
              conflictsDeescalated * 3 +
              activeCoalitions * 4 +
              localFunding * 0.25 +
              Math.min(12, postDonorMonths * 0.5)
          )
        )
      );

      return {
        county: countyName,
        region,
        resilienceScore,
        conflictsDeescalated,
        activeCoalitions,
        inclusionRatePercent: inclusionRate,
        civicEducationReach: civicReach,
        capacityTransfers,
        localFundingSharePercent: localFunding,
        postDonorMonthsActive: postDonorMonths,
      };
    })
    .sort((a, b) => b.resilienceScore - a.resilienceScore);

  const filteredLoops = loops.filter(
    (l) =>
      matchesCounty(l.county) &&
      (projectFilter === 'all' || l.linkedProjectId === projectFilter)
  );
  const filteredStories = SEED_IMPACT_STORIES.filter(
    (s) =>
      matchesCounty(s.county) &&
      (projectFilter === 'all' || s.linkedProjectId === projectFilter)
  );

  const avgLocalFunding =
    filteredLoops.length === 0
      ? 0
      : Math.round(
          filteredLoops.reduce((s, l) => s + l.localFundingSharePercent, 0) / filteredLoops.length
        );
  const avgPostDonorMonths =
    filteredLoops.length === 0
      ? 0
      : Math.round(
          filteredLoops.reduce((s, l) => s + l.postDonorMonthsActive, 0) / filteredLoops.length
        );
  const totalCrossCountyReuses = filteredLoops.reduce(
    (s, l) => s + l.reusedInCounties.length,
    0
  );
  const nationalResilienceIndex =
    countyRows.length === 0
      ? 78
      : Math.round(
          countyRows.reduce((s, r) => s + r.resilienceScore, 0) / countyRows.length
        );

  return {
    collisionFormula: IMPACT_COLLISION_FORMULA,
    scopeCounty: effectiveCounty,
    scopeProjectId: projectFilter,
    scorecard,
    inclusion: {
      womenPercent,
      youthPercent,
      pwdPercent: pwdParticipation,
      accessibleBarazasPercent,
      compositeRatePercent: compositeInclusionRate,
    },
    countyRows,
    sustainabilityLoops: filteredLoops,
    stories: filteredStories,
    summaryHeadline: {
      nationalResilienceIndex,
      avgLocalFundingPercent: avgLocalFunding,
      avgPostDonorMonths,
      totalCrossCountyReuses,
      totalCountiesCovered: effectiveCounty === 'all' ? ALL_47_KENYA_COUNTIES.length : 1,
    },
  };
}
