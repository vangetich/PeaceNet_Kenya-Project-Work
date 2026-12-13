import { findKenyaCounty47 } from './kenya-counties-47';
import type {
  CoalitionProject,
  CollisionLink,
  CountyPeaceIndicator,
  CountyStatusTier,
  FieldReport,
  KenyaRegion,
  MapIndicatorLayer,
  Organization,
  PeaceMapEvent,
} from './types';

export interface KenyaRegionMeta {
  id: KenyaRegion;
  code: string;
  labelEn: string;
  labelSw: string;
  centerLat: number;
  centerLng: number;
  summaryEn: string;
  summarySw: string;
}

export const KENYA_REGION_CODES: Record<KenyaRegion, string> = {
  'Rift Valley': 'RV',
  'North Eastern': 'NE',
  Coast: 'CST',
  Nyanza: 'NYZ',
  Western: 'WST',
  Eastern: 'EST',
  Central: 'CNT',
  Nairobi: 'NBI',
};

export const KENYA_REGIONS: KenyaRegionMeta[] = [
  {
    id: 'Rift Valley',
    code: 'RV',
    labelEn: 'Rift Valley',
    labelSw: 'Bonde la Ufa',
    centerLat: 0.7,
    centerLng: 35.8,
    summaryEn: 'Pastoral corridors, highlands civic cohesion, and shared borehole compacts',
    summarySw: 'Njia za malisho, mshikamano wa nyanda za juu, na mikataba ya visima',
  },
  {
    id: 'North Eastern',
    code: 'NE',
    labelEn: 'North Eastern',
    labelSw: 'Kaskazini Mashariki',
    centerLat: 1.4,
    centerLng: 40.1,
    summaryEn: 'Cross-border trade peace circles and inter-faith market mediation',
    summarySw: 'Duru za amani za biashara ya mipakani na upatanishi wa masoko',
  },
  {
    id: 'Coast',
    code: 'CST',
    labelEn: 'Coast',
    labelSw: 'Pwani',
    centerLat: -2.7,
    centerLng: 39.8,
    summaryEn: 'Tana Delta farmer-herder corridors and coastal inter-faith women networks',
    summarySw: 'Njia za wakulima na wafugaji Tana na mitandao ya wanawake Pwani',
  },
  {
    id: 'Nyanza',
    code: 'NYZ',
    labelEn: 'Nyanza',
    labelSw: 'Nyanza',
    centerLat: -0.45,
    centerLng: 34.7,
    summaryEn: 'Lake basin youth cooperatives, civic media, and cross-county boundary dialogue',
    summarySw: 'Vyama vya vijana wa Ziwa Victoria na mazungumzo ya mipaka',
  },
  {
    id: 'Western',
    code: 'WST',
    labelEn: 'Western',
    labelSw: 'Magharibi',
    centerLat: 0.45,
    centerLng: 34.65,
    summaryEn: 'Mt. Elgon community land harmony and cross-border youth peace scouts',
    summarySw: 'Ustawi wa ardhi Mlima Elgon na vijana wa amani mipakani',
  },
  {
    id: 'Eastern',
    code: 'EST',
    labelEn: 'Eastern',
    labelSw: 'Mashariki',
    centerLat: 0.9,
    centerLng: 37.8,
    summaryEn: 'Waso Basin drought diplomacy, rangeland compacts, and water peace committees',
    summarySw: 'Diplomasia ya ukame Bonde la Waso na kamati za amani za maji',
  },
  {
    id: 'Central',
    code: 'CNT',
    labelEn: 'Central',
    labelSw: 'Kati',
    centerLat: -0.65,
    centerLng: 36.95,
    summaryEn: 'Civic participation barazas, smallholder cooperative cohesion, and youth dialogues',
    summarySw: 'Mabaraza ya ushiriki wa kiraia na mshikamano wa vyama vya wakulima',
  },
  {
    id: 'Nairobi',
    code: 'NBI',
    labelEn: 'Nairobi',
    labelSw: 'Nairobi',
    centerLat: -1.2921,
    centerLng: 36.8219,
    summaryEn: 'National secretariat, urban ward peace hubs, and policy research coordination',
    summarySw: 'Makao makuu ya kitaifa, vituo vya amani mijini, na utafiti wa sera',
  },
];

export interface KenyaCountyDefinition {
  county: string;
  region: KenyaRegion;
  lat: number;
  lng: number;
  subCounties: string[];
}

/**
 * Representative national county directory spanning all 8 Kenyan regions.
 */
export const KENYA_REGIONAL_COUNTIES: KenyaCountyDefinition[] = [
  // Rift Valley
  { county: 'Nakuru', region: 'Rift Valley', lat: -0.3031, lng: 36.08, subCounties: ['Molo', 'Naivasha', 'Njoro', 'Kuresoi North'] },
  { county: 'Turkana', region: 'Rift Valley', lat: 3.119, lng: 35.597, subCounties: ['Turkana South', 'Turkana Central', 'Loima', 'Kibish'] },
  { county: 'Baringo', region: 'Rift Valley', lat: 0.4667, lng: 35.9667, subCounties: ['Tiaty', 'Baringo South', 'Marigat', 'Baringo North'] },
  { county: 'Uasin Gishu', region: 'Rift Valley', lat: 0.5143, lng: 35.2698, subCounties: ['Eldoret West', 'Soy', 'Ainabkoi', 'Kesses'] },
  { county: 'Laikipia', region: 'Rift Valley', lat: 0.2667, lng: 36.7833, subCounties: ['Laikipia North', 'Laikipia West', 'Nanyuki'] },
  { county: 'West Pokot', region: 'Rift Valley', lat: 1.621, lng: 35.111, subCounties: ['Kapenguria', 'Sigor', 'Kacheliba', 'Pokot South'] },
  { county: 'Samburu', region: 'Rift Valley', lat: 1.215, lng: 36.945, subCounties: ['Samburu North', 'Samburu Central', 'Samburu East'] },
  // North Eastern
  { county: 'Garissa', region: 'North Eastern', lat: -0.4536, lng: 39.6401, subCounties: ['Garissa Township', 'Lagdera', 'Dadaab', 'Balambala'] },
  { county: 'Wajir', region: 'North Eastern', lat: 1.7471, lng: 40.0573, subCounties: ['Wajir East', 'Wajir West', 'Eldas', 'Tarbaj'] },
  { county: 'Mandera', region: 'North Eastern', lat: 3.9366, lng: 41.867, subCounties: ['Mandera East', 'Banissa', 'Lafey', 'Mandera South'] },
  // Coast
  { county: 'Tana River', region: 'Coast', lat: -1.5, lng: 40.0333, subCounties: ['Garsen', 'Galole', 'Bura'] },
  { county: 'Mombasa', region: 'Coast', lat: -4.0435, lng: 39.6682, subCounties: ['Mvita', 'Likoni', 'Kisauni', 'Changamwe'] },
  { county: 'Kilifi', region: 'Coast', lat: -3.5107, lng: 39.9093, subCounties: ['Malindi', 'Kilifi North', 'Magarini', 'Kaloleni'] },
  // Nyanza
  { county: 'Kisumu', region: 'Nyanza', lat: -0.0917, lng: 34.768, subCounties: ['Kisumu Central', 'Muhoroni', 'Nyakach', 'Seme'] },
  { county: 'Migori', region: 'Nyanza', lat: -1.0634, lng: 34.4731, subCounties: ['Suna East', 'Kuria West', 'Kuria East', 'Rongo'] },
  // Western
  { county: 'Kakamega', region: 'Western', lat: 0.2827, lng: 34.7519, subCounties: ['Lurambi', 'Mumias East', 'Malava', 'Likuyani'] },
  { county: 'Bungoma', region: 'Western', lat: 0.5635, lng: 34.5606, subCounties: ['Mt. Elgon', 'Kanduyi', 'Webuye East', 'Sirisia'] },
  // Eastern
  { county: 'Isiolo', region: 'Eastern', lat: 0.3556, lng: 37.5833, subCounties: ['Isiolo North', 'Garbatulla', 'Merti'] },
  { county: 'Marsabit', region: 'Eastern', lat: 2.3284, lng: 37.9899, subCounties: ['Saku', 'Moyale', 'North Horr', 'Laisamis'] },
  { county: 'Meru', region: 'Eastern', lat: 0.0463, lng: 37.6559, subCounties: ['Igembe North', 'Tigania East', 'Imenti North'] },
  // Central
  { county: 'Nyeri', region: 'Central', lat: -0.4167, lng: 36.95, subCounties: ['Nyeri Town', 'Kieni West', 'Tetu', 'Othaya'] },
  // Nairobi
  { county: 'Nairobi', region: 'Nairobi', lat: -1.2921, lng: 36.8219, subCounties: ['Kibra', 'Mathare', 'Kamukunji', 'Westlands'] },
];

const COUNTY_REGION_LOOKUP = new Map<string, KenyaRegion>(
  KENYA_REGIONAL_COUNTIES.map((c) => [c.county.toLowerCase(), c.region])
);

export function getRegionForCounty(county: string): KenyaRegion {
  const from47 = findKenyaCounty47(county);
  if (from47) return from47.region;
  return COUNTY_REGION_LOOKUP.get(county.trim().toLowerCase()) ?? 'Rift Valley';
}

/**
 * Computes real-time peace & conflict indicators per county from live multi-module records.
 */
export function computeCountyIndicators(
  reports: FieldReport[],
  events: PeaceMapEvent[],
  organizations: Organization[],
  projects: CoalitionProject[],
  collisions: CollisionLink[]
): CountyPeaceIndicator[] {
  return KENYA_REGIONAL_COUNTIES.map((def) => {
    const key = def.county.toLowerCase();
    const countyReports = reports.filter((r) => r.county.toLowerCase() === key);
    const openReports = countyReports.filter((r) => r.status !== 'resolved');
    const urgentSignalsCount = openReports.filter((r) => r.priority === 'urgent').length;
    const elevatedSignalsCount = openReports.filter((r) => r.priority === 'elevated').length;

    const countyEvents = events.filter((e) => e.county.toLowerCase() === key);
    const verifiedAccordsCount = countyEvents.filter((e) => e.status === 'verified_accord').length;
    const activeDialoguesCount = countyEvents.filter(
      (e) => e.eventType === 'dialogue_session' || e.eventType === 'resource_sharing'
    ).length;
    const hasEarlyWarningEvent = countyEvents.some(
      (e) => e.eventType === 'early_warning' && e.status !== 'archived'
    );

    const organizationsCount = organizations.filter((o) => o.county.toLowerCase() === key).length;
    const coalitionProjectsCount = projects.filter(
      (p) => p.county.toLowerCase() === key && p.status !== 'completed'
    ).length;
    const activeCollisionsCount = collisions.filter(
      (c) => c.county.toLowerCase() === key && (c.status === 'activated' || c.status === 'completed')
    ).length;

    const alertPressure = Math.min(
      100,
      urgentSignalsCount * 34 + elevatedSignalsCount * 18 + (hasEarlyWarningEvent ? 16 : 0)
    );

    const cohesionLift =
      verifiedAccordsCount * 12 +
      activeDialoguesCount * 6 +
      activeCollisionsCount * 7 +
      organizationsCount * 4 +
      coalitionProjectsCount * 5;

    const cohesionScore = Math.max(
      42,
      Math.min(98, Math.round(70 + cohesionLift - alertPressure * 0.35))
    );

    let statusTier: CountyStatusTier = 'stable_watch';
    if (urgentSignalsCount > 0 || hasEarlyWarningEvent) {
      statusTier = 'early_warning';
    } else if (verifiedAccordsCount > 0) {
      statusTier = 'peace_accord';
    } else if (activeDialoguesCount > 0 || openReports.length > 0 || activeCollisionsCount > 0) {
      statusTier = 'active_dialogue';
    }

    const county47 = findKenyaCounty47(def.county);

    return {
      county: def.county,
      countyCode: county47?.code,
      region: def.region,
      regionCode: KENYA_REGION_CODES[def.region],
      lat: def.lat,
      lng: def.lng,
      subCounties: def.subCounties,
      cohesionScore,
      alertPressure,
      openSignalsCount: openReports.length,
      urgentSignalsCount,
      verifiedAccordsCount,
      activeDialoguesCount,
      organizationsCount,
      coalitionProjectsCount,
      activeCollisionsCount,
      statusTier,
    };
  });
}

export function filterCountyIndicators(
  indicators: CountyPeaceIndicator[],
  region: KenyaRegion | 'all',
  layer: MapIndicatorLayer,
  searchQuery: string = ''
): CountyPeaceIndicator[] {
  const q = searchQuery.trim().toLowerCase();
  return indicators.filter((item) => {
    if (region !== 'all' && item.region !== region) return false;
    if (q) {
      const regionCode = (item.regionCode ?? KENYA_REGION_CODES[item.region] ?? '').toLowerCase();
      const countyCode = (item.countyCode ?? findKenyaCounty47(item.county)?.code ?? '').toLowerCase();
      const matchesQuery =
        item.county.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q) ||
        regionCode.includes(q) ||
        countyCode.includes(q) ||
        item.subCounties.some((sc) => sc.toLowerCase().includes(q));
      if (!matchesQuery) return false;
    }
    switch (layer) {
      case 'early_warning':
        return item.statusTier === 'early_warning' || item.openSignalsCount > 0;
      case 'peace_accord':
        return item.verifiedAccordsCount > 0;
      case 'dialogue_active':
        return item.activeDialoguesCount > 0 || item.activeCollisionsCount > 0;
      case 'coalition_hubs':
        return item.organizationsCount > 0 || item.coalitionProjectsCount > 0;
      default:
        return true;
    }
  });
}

export interface RegionalAggregateSummary {
  regionLabel: string;
  regionCode: string;
  countiesCount: number;
  avgCohesionScore: number;
  avgAlertPressure: number;
  openSignalsCount: number;
  urgentSignalsCount: number;
  verifiedAccordsCount: number;
  activeDialoguesCount: number;
  organizationsCount: number;
  coalitionProjectsCount: number;
  activeCollisionsCount: number;
}

export function computeRegionalSummary(
  indicators: CountyPeaceIndicator[],
  region: KenyaRegion | 'all'
): RegionalAggregateSummary {
  const scoped =
    region === 'all' ? indicators : indicators.filter((item) => item.region === region);
  const countiesCount = scoped.length;
  const avgCohesionScore =
    countiesCount === 0
      ? 0
      : Math.round(scoped.reduce((sum, c) => sum + c.cohesionScore, 0) / countiesCount);
  const avgAlertPressure =
    countiesCount === 0
      ? 0
      : Math.round(scoped.reduce((sum, c) => sum + c.alertPressure, 0) / countiesCount);

  return {
    regionLabel: region === 'all' ? 'All 8 Kenyan Regions' : `${region} Region`,
    regionCode: region === 'all' ? 'KE-ALL' : KENYA_REGION_CODES[region],
    countiesCount,
    avgCohesionScore,
    avgAlertPressure,
    openSignalsCount: scoped.reduce((sum, c) => sum + c.openSignalsCount, 0),
    urgentSignalsCount: scoped.reduce((sum, c) => sum + c.urgentSignalsCount, 0),
    verifiedAccordsCount: scoped.reduce((sum, c) => sum + c.verifiedAccordsCount, 0),
    activeDialoguesCount: scoped.reduce((sum, c) => sum + c.activeDialoguesCount, 0),
    organizationsCount: scoped.reduce((sum, c) => sum + c.organizationsCount, 0),
    coalitionProjectsCount: scoped.reduce((sum, c) => sum + c.coalitionProjectsCount, 0),
    activeCollisionsCount: scoped.reduce((sum, c) => sum + c.activeCollisionsCount, 0),
  };
}

export interface RegionalMetricDifferential {
  id: string;
  metricLabel: string;
  unit: string;
  leftValue: number;
  rightValue: number;
  delta: number;
  higherIsHealthier: boolean;
}

export interface RegionalComparisonResult {
  leftRegion: KenyaRegion;
  rightRegion: KenyaRegion;
  leftSummary: RegionalAggregateSummary;
  rightSummary: RegionalAggregateSummary;
  leftTopCounty: CountyPeaceIndicator | null;
  rightTopCounty: CountyPeaceIndicator | null;
  differentials: RegionalMetricDifferential[];
  insightSummary: string;
}

/**
 * Compares two Kenyan regions side-by-side so policy researchers can evaluate
 * peace cohesion, early-warning pressure, verified accords, and CSO capacity differentials.
 */
export function compareRegionsSideBySide(
  indicators: CountyPeaceIndicator[],
  leftRegion: KenyaRegion,
  rightRegion: KenyaRegion
): RegionalComparisonResult {
  const leftSummary = computeRegionalSummary(indicators, leftRegion);
  const rightSummary = computeRegionalSummary(indicators, rightRegion);

  const leftCounties = indicators
    .filter((i) => i.region === leftRegion)
    .sort((a, b) => b.cohesionScore - a.cohesionScore);
  const rightCounties = indicators
    .filter((i) => i.region === rightRegion)
    .sort((a, b) => b.cohesionScore - a.cohesionScore);

  const differentials: RegionalMetricDifferential[] = [
    {
      id: 'cohesion',
      metricLabel: 'Average Cohesion Score',
      unit: '/100',
      leftValue: leftSummary.avgCohesionScore,
      rightValue: rightSummary.avgCohesionScore,
      delta: leftSummary.avgCohesionScore - rightSummary.avgCohesionScore,
      higherIsHealthier: true,
    },
    {
      id: 'alert_pressure',
      metricLabel: 'Average Alert Pressure',
      unit: '%',
      leftValue: leftSummary.avgAlertPressure,
      rightValue: rightSummary.avgAlertPressure,
      delta: leftSummary.avgAlertPressure - rightSummary.avgAlertPressure,
      higherIsHealthier: false,
    },
    {
      id: 'open_signals',
      metricLabel: 'Open Early-Warning Signals',
      unit: 'signals',
      leftValue: leftSummary.openSignalsCount,
      rightValue: rightSummary.openSignalsCount,
      delta: leftSummary.openSignalsCount - rightSummary.openSignalsCount,
      higherIsHealthier: false,
    },
    {
      id: 'verified_accords',
      metricLabel: 'Verified Peace Accords',
      unit: 'accords',
      leftValue: leftSummary.verifiedAccordsCount,
      rightValue: rightSummary.verifiedAccordsCount,
      delta: leftSummary.verifiedAccordsCount - rightSummary.verifiedAccordsCount,
      higherIsHealthier: true,
    },
    {
      id: 'cso_density',
      metricLabel: 'Registered CSO & CBO Partners',
      unit: 'orgs',
      leftValue: leftSummary.organizationsCount,
      rightValue: rightSummary.organizationsCount,
      delta: leftSummary.organizationsCount - rightSummary.organizationsCount,
      higherIsHealthier: true,
    },
    {
      id: 'active_collisions',
      metricLabel: 'Active 1+1=3 Operations',
      unit: 'links',
      leftValue: leftSummary.activeCollisionsCount,
      rightValue: rightSummary.activeCollisionsCount,
      delta: leftSummary.activeCollisionsCount - rightSummary.activeCollisionsCount,
      higherIsHealthier: true,
    },
  ];

  const cohesionGap = leftSummary.avgCohesionScore - rightSummary.avgCohesionScore;
  const cohesionLeader =
    cohesionGap === 0
      ? `${leftRegion} and ${rightRegion} show equal cohesion (${leftSummary.avgCohesionScore}/100)`
      : cohesionGap > 0
        ? `${leftRegion} (${leftSummary.regionCode}) leads ${rightRegion} (${rightSummary.regionCode}) by +${cohesionGap} cohesion pts`
        : `${rightRegion} (${rightSummary.regionCode}) leads ${leftRegion} (${leftSummary.regionCode}) by +${Math.abs(cohesionGap)} cohesion pts`;

  const pressureGap = leftSummary.avgAlertPressure - rightSummary.avgAlertPressure;
  const pressureNote =
    pressureGap === 0
      ? 'both regions carry matching alert pressure.'
      : pressureGap > 0
        ? `${leftRegion} carries +${pressureGap}% higher alert pressure and merits rapid mediation pairing.`
        : `${rightRegion} carries +${Math.abs(pressureGap)}% higher alert pressure and merits rapid mediation pairing.`;

  return {
    leftRegion,
    rightRegion,
    leftSummary,
    rightSummary,
    leftTopCounty: leftCounties[0] ?? null,
    rightTopCounty: rightCounties[0] ?? null,
    differentials,
    insightSummary: `${cohesionLeader}; ${pressureNote}`,
  };
}
