import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSocialImpactOverview,
  IMPACT_COLLISION_FORMULA,
  SEED_IMPACT_STORIES,
  SEED_SUSTAINABILITY_LOOPS,
} from './social-impact';
import {
  buildImpactBriefCsv,
  buildImpactBriefFilename,
  buildImpactBriefPdfBytes,
  buildPeaceSummaryFilename,
  buildPeaceSummaryPdfBytes,
} from './report-export';
import { PEACENET_HERITAGE_MILESTONES } from './institutional-data';
import { computeCountyIndicators, filterCountyIndicators } from './kenya-regions';
import {
  SEED_COALITION_PROJECTS,
  SEED_COLLABORATION_TASKS,
  SEED_COLLISION_LINKS,
  SEED_FIELD_REPORTS,
  SEED_FORUMS,
  SEED_METRICS,
  SEED_ORGANIZATIONS,
  SEED_PEACE_EVENTS,
} from './seed-data';

test('computeSocialImpactOverview computes all 5 scorecard pillars, inclusion breakdown, and sustainability loops', () => {
  const overview = computeSocialImpactOverview({
    reports: SEED_FIELD_REPORTS,
    events: SEED_PEACE_EVENTS,
    organizations: SEED_ORGANIZATIONS,
    projects: SEED_COALITION_PROJECTS,
    forums: SEED_FORUMS,
    metrics: SEED_METRICS,
    collisions: SEED_COLLISION_LINKS,
    collaborationTasks: SEED_COLLABORATION_TASKS,
  });

  assert.equal(overview.collisionFormula, IMPACT_COLLISION_FORMULA);
  assert.equal(overview.scorecard.length, 5);
  assert.deepEqual(
    overview.scorecard.map((s) => s.id),
    [
      'conflicts_deescalated',
      'cross_sector_coalitions',
      'inclusion_participation',
      'civic_education_reach',
      'capacity_transfers',
    ]
  );

  for (const metric of overview.scorecard) {
    assert.ok(metric.value > 0, `${metric.id} must compute positive value`);
    assert.ok(metric.progressPercent >= 0 && metric.progressPercent <= 100);
  }

  assert.ok(overview.inclusion.womenPercent >= 35);
  assert.ok(overview.inclusion.youthPercent >= 30);
  assert.ok(overview.inclusion.pwdPercent >= 8);
  assert.equal(overview.sustainabilityLoops.length, SEED_SUSTAINABILITY_LOOPS.length);
  assert.equal(overview.stories.length, SEED_IMPACT_STORIES.length);
  assert.ok(overview.countyRows.length >= 6);
  assert.ok(overview.summaryHeadline.avgLocalFundingPercent >= 60);
  assert.ok(overview.summaryHeadline.avgPostDonorMonths >= 10);
});

test('computeSocialImpactOverview filters cleanly by county and project scope', () => {
  const baringoOverview = computeSocialImpactOverview({
    reports: SEED_FIELD_REPORTS,
    events: SEED_PEACE_EVENTS,
    organizations: SEED_ORGANIZATIONS,
    projects: SEED_COALITION_PROJECTS,
    forums: SEED_FORUMS,
    metrics: SEED_METRICS,
    collisions: SEED_COLLISION_LINKS,
    collaborationTasks: SEED_COLLABORATION_TASKS,
    countyFilter: 'Baringo',
  });

  assert.equal(baringoOverview.scopeCounty, 'Baringo');
  assert.ok(baringoOverview.sustainabilityLoops.every((l) => l.county === 'Baringo'));
  assert.ok(baringoOverview.stories.every((s) => s.county === 'Baringo'));
  assert.equal(baringoOverview.countyRows.length, 1);
  assert.equal(baringoOverview.countyRows[0].county, 'Baringo');

  const tanaOverview = computeSocialImpactOverview({
    reports: SEED_FIELD_REPORTS,
    events: SEED_PEACE_EVENTS,
    organizations: SEED_ORGANIZATIONS,
    projects: SEED_COALITION_PROJECTS,
    forums: SEED_FORUMS,
    metrics: SEED_METRICS,
    collisions: SEED_COLLISION_LINKS,
    collaborationTasks: SEED_COLLABORATION_TASKS,
    projectFilter: 'proj_tana_delta_accord',
  });

  assert.equal(tanaOverview.scopeCounty, 'Tana River');
  assert.ok(
    tanaOverview.sustainabilityLoops.every((l) => l.linkedProjectId === 'proj_tana_delta_accord')
  );
});

test('One-Click Impact Brief Generator exports formatted CSV and valid PDF bytes', () => {
  const overview = computeSocialImpactOverview({
    reports: SEED_FIELD_REPORTS,
    events: SEED_PEACE_EVENTS,
    organizations: SEED_ORGANIZATIONS,
    projects: SEED_COALITION_PROJECTS,
    forums: SEED_FORUMS,
    metrics: SEED_METRICS,
    collisions: SEED_COLLISION_LINKS,
    collaborationTasks: SEED_COLLABORATION_TASKS,
    countyFilter: 'Baringo',
  });

  assert.equal(
    buildImpactBriefFilename('Baringo', 'all', 'pdf'),
    'peacenet-impact-brief-baringo.pdf'
  );
  assert.equal(
    buildImpactBriefFilename('all', 'proj_kerio_water_peace', 'csv'),
    'peacenet-impact-brief-proj-kerio-water-peace.csv'
  );

  const csv = buildImpactBriefCsv({
    overview,
    audience: 'County Assembly / CIDP Hearing',
    generatedAtIso: '2026-12-12T10:00:00Z',
  });
  assert.ok(csv.includes('SECTION 1: COUNTY & NATIONAL PEACE RESILIENCE SCORECARD'));
  assert.ok(csv.includes('SECTION 2: SUSTAINABILITY LOOP TRACKER'));
  assert.ok(csv.includes('Baringo County'));
  assert.ok(csv.includes('County Assembly / CIDP Hearing'));

  const pdfBytes = buildImpactBriefPdfBytes({
    overview,
    audience: 'Community Accountability Baraza',
    generatedAtIso: '2026-12-12T10:00:00Z',
  });
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.startsWith('%PDF-1.4\n'));
  assert.ok(pdfText.includes('xref\n'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));
  assert.ok(pdfText.includes('County & National Peace Resilience Scorecard'));
  assert.ok(pdfText.includes('Sustainability Loop Tracker'));
});

test('PEACENET_HERITAGE_MILESTONES includes all 6 historical eras and founding partners', () => {
  assert.equal(PEACENET_HERITAGE_MILESTONES.length, 6);
  const years = PEACENET_HERITAGE_MILESTONES.map((m) => m.year);
  assert.deepEqual(years, ['1992', '1993', '1995', 'August 2005', '2007–2008', 'Present']);

  const allText = PEACENET_HERITAGE_MILESTONES.map((m) => `${m.titleEn} ${m.summaryEn}`).join(' ');
  assert.ok(allText.includes('Oxfam GB'));
  assert.ok(allText.includes('Mennonite Central Committee'));
  assert.ok(allText.includes('Anglican Development Desk'));
  assert.ok(allText.includes('Ethnic Clashes Network (ECN)'));
  assert.ok(allText.includes('PeaceNet'));
  assert.ok(allText.includes('Peace and Development Network Trust'));
  assert.ok(allText.includes('SMS "Nerve Centre"'));
  assert.ok(allText.includes('47 counties'));
});

test('buildPeaceSummaryPdfBytes generates valid formatted PDF for filtered county heatmaps and peace metrics', () => {
  const allIndicators = computeCountyIndicators(
    SEED_FIELD_REPORTS,
    SEED_PEACE_EVENTS,
    SEED_ORGANIZATIONS,
    SEED_COALITION_PROJECTS,
    SEED_COLLISION_LINKS
  );
  const riftIndicators = filterCountyIndicators(allIndicators, 'Rift Valley', 'all');
  assert.ok(riftIndicators.length >= 2);
  assert.equal(
    buildPeaceSummaryFilename('Rift Valley', 'Baringo', 'pdf'),
    'peacenet-kenya-summary-baringo.pdf'
  );

  const pdfBytes = buildPeaceSummaryPdfBytes({
    region: 'Rift Valley',
    selectedCounty: 'Baringo',
    indicatorLayer: 'all',
    indicators: riftIndicators,
    metrics: SEED_METRICS,
    generatedAtIso: '2026-12-12T10:00:00Z',
  });
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.startsWith('%PDF-1.4\n'));
  assert.ok(pdfText.includes('County Conflict & Peace Heatmap Matrix'));
  assert.ok(pdfText.includes('Filtered Sustainability & Peace Dividend Metrics'));
  assert.ok(pdfText.includes('Baringo'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));
});

