import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeFieldReportBackend,
  computeNationalPeacePulse,
  computeReportCollisions,
  haversineKm,
  validateCollisionAnalysisPayload,
} from './collision-engine';
import {
  computeCountyIndicators,
  computeRegionalSummary,
  filterCountyIndicators,
  getRegionForCounty,
  KENYA_REGIONS,
} from './kenya-regions';
import {
  buildOutboxEntry,
  computeRetryDelayMs,
  idbGetSyncStats,
  idbListAudioClips,
  idbLoadAudioClip,
  idbLoadCollection,
  idbLoadOutbox,
  idbSaveAudioClip,
  idbSaveCollection,
  idbSaveOutbox,
  resolveSyncConflict,
} from './indexeddb-sync';
import {
  buildPeaceSummaryCsv,
  buildPeaceSummaryFilename,
  buildPeaceSummaryPdfBytes,
  escapeCsvCell,
  normalizeAudioMimeType,
} from './report-export';
import {
  filterSocialPosts,
  filterTeamMembers,
  getTeamDepartmentCounts,
  PEACENET_SOCIAL_CHANNELS,
  PEACENET_SOCIAL_POSTS,
  PEACENET_TEAM,
  TEAM_DEPARTMENTS,
} from './institutional-data';
import {
  SEED_COALITION_PROJECTS,
  SEED_COLLISION_LINKS,
  SEED_FIELD_REPORTS,
  SEED_FORUMS,
  SEED_METRICS,
  SEED_ORGANIZATIONS,
  SEED_PEACE_EVENTS,
} from './seed-data';
import { canPerformAction, getRoleNavigation, validateFieldReportDraft } from './rbac';
import {
  createOfflineQueueItem,
  enqueueMutation,
  getPendingCount,
  pruneSyncedItems,
  updateQueueItemStatus,
} from './offline-sync';
import { formatEastAfricaTime, formatNumber } from './utils';

test('haversineKm computes realistic distance between Nakuru and Kisumu', () => {
  const km = haversineKm(-0.3031, 36.08, -0.0917, 34.768);
  assert.ok(km > 140 && km < 155, `Expected ~148km, got ${km}km`);
  assert.equal(haversineKm(0.5, 35.9, 0.5, 35.9), 0);
});

test('Peace Service Operations matches Baringo water report to Kerio Valley Elders + diverse partner', () => {
  const baringoReport = SEED_FIELD_REPORTS.find((r) => r.id === 'rep_baringo_water_01');
  assert.ok(baringoReport, 'Seed Baringo report must exist');

  const rec = computeReportCollisions(
    baringoReport,
    SEED_ORGANIZATIONS,
    SEED_COALITION_PROJECTS,
    SEED_FORUMS
  );

  assert.ok(rec, 'Peace Service Operations recommendation must be produced');
  assert.equal(rec.emergentType, 'shared_resource_corridor');
  assert.ok(rec.synergyScore >= 70 && rec.synergyScore <= 99);
  assert.equal(rec.matchedOrganizations[0].org.county, 'Baringo');
  assert.ok(
    rec.matchedOrganizations.length === 2,
    'Should pair two distinct organizations for Peace Service Operations diversity'
  );
  assert.notEqual(
    rec.matchedOrganizations[0].org.orgType,
    rec.matchedOrganizations[1].org.orgType,
    'Second matched org should bring complementary actor type'
  );
  assert.equal(rec.matchedProject?.id, 'proj_kerio_water_peace');
  assert.equal(rec.matchedForum?.id, 'forum_baringo_water');
});

test('Backend Peace Service Operations analyzer validates input and generates cross-module collaboration tasks', () => {
  const invalid = validateCollisionAnalysisPayload({ title: 'x', lat: 99 });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 4);

  const baringoReport = SEED_FIELD_REPORTS[0];
  const valid = validateCollisionAnalysisPayload({ report: baringoReport, maxDistanceKm: 200 });
  assert.equal(valid.valid, true);
  assert.ok(valid.report);

  const analysis = analyzeFieldReportBackend(
    valid.report!,
    SEED_ORGANIZATIONS,
    SEED_COALITION_PROJECTS,
    SEED_FORUMS,
    { source: 'backend_api' }
  );
  assert.equal(analysis.source, 'backend_api');
  assert.equal(analysis.region, 'Rift Valley');
  assert.ok(analysis.matchedOrgCount >= 1);
  assert.equal(analysis.matchedProjectCount, 1);
  assert.equal(analysis.collaborationTasks.length, 3);
  assert.equal(analysis.collaborationTasks[0].moduleBridge, 'cso_rapid_dispatch');
  assert.equal(analysis.collaborationTasks[1].moduleBridge, 'coalition_project_bridge');
});

test('Kenya 8-region county heatmap computes indicators, filters by region/layer, and aggregates regional summaries', () => {
  assert.equal(KENYA_REGIONS.length, 8);
  assert.equal(getRegionForCounty('Tana River'), 'Coast');
  assert.equal(getRegionForCounty('Bungoma'), 'Western');

  const indicators = computeCountyIndicators(
    SEED_FIELD_REPORTS,
    SEED_PEACE_EVENTS,
    SEED_ORGANIZATIONS,
    SEED_COALITION_PROJECTS,
    SEED_COLLISION_LINKS
  );
  assert.ok(indicators.length >= 20, 'Should span representative counties across all 8 regions');

  const coastCounties = filterCountyIndicators(indicators, 'Coast', 'all');
  assert.ok(coastCounties.every((c) => c.region === 'Coast'));
  assert.ok(coastCounties.some((c) => c.county === 'Tana River'));

  const earlyWarnings = filterCountyIndicators(indicators, 'all', 'early_warning');
  assert.ok(earlyWarnings.some((c) => c.county === 'Baringo'));

  const riftSummary = computeRegionalSummary(indicators, 'Rift Valley');
  assert.equal(riftSummary.regionLabel, 'Rift Valley Region');
  assert.ok(riftSummary.avgCohesionScore >= 42 && riftSummary.avgCohesionScore <= 98);
});

test('IndexedDB sync helpers compute bounded backoff, resolve conflicts, and persist via fallback store', async () => {
  assert.equal(computeRetryDelayMs(0), 1500);
  assert.equal(computeRetryDelayMs(2), 6000);
  assert.equal(computeRetryDelayMs(10), 60000);

  const merged = resolveSyncConflict(
    { id: 'r1', title: 'Local update', updatedAt: '2026-12-12T10:00:00Z' },
    { id: 'r1', title: 'Remote older', updatedAt: '2026-12-12T08:00:00Z' },
    'merge'
  );
  assert.equal(merged.winner, 'merged');
  assert.equal(merged.record.title, 'Local update');

  await idbSaveCollection('field_reports', [SEED_FIELD_REPORTS[0]]);
  const loaded = await idbLoadCollection('field_reports');
  assert.equal(loaded.length, 1);

  const entry = buildOutboxEntry('field_reports', 'rep_idb_1', 'create', { title: 'Rural alert' });
  await idbSaveOutbox([entry]);
  const outbox = await idbLoadOutbox();
  assert.equal(outbox.length, 1);
  assert.equal(outbox[0].docId, 'rep_idb_1');
});

test('computeNationalPeacePulse computes bounded cohesion index and accurate counts', () => {
  const pulse = computeNationalPeacePulse(
    SEED_FIELD_REPORTS,
    SEED_PEACE_EVENTS,
    SEED_COALITION_PROJECTS,
    SEED_COLLISION_LINKS,
    SEED_METRICS
  );
  assert.ok(pulse.cohesionIndex >= 45 && pulse.cohesionIndex <= 98);
  assert.equal(pulse.verifiedAccordsCount, 2);
  assert.equal(pulse.activeCollisionsCount, 3);
  assert.equal(pulse.openAlertsCount, 4);
  assert.ok(pulse.totalBeneficiaries > 60000);
  assert.ok(pulse.avgSustainabilityProgress > 50 && pulse.avgSustainabilityProgress <= 100);
});

test('RBAC enforces tailored permissions and navigation across all 4 roles', () => {
  assert.equal(canPerformAction('field_monitor', 'submit_field_report'), true);
  assert.equal(canPerformAction('public_visitor', 'submit_field_report'), false);
  assert.equal(canPerformAction('policy_researcher', 'export_research_data'), true);
  assert.equal(canPerformAction('policy_researcher', 'use_policy_assistant'), true);
  assert.equal(canPerformAction('field_monitor', 'export_research_data'), false);
  assert.equal(canPerformAction('cso_partner', 'manage_coalition'), true);

  assert.equal(getRoleNavigation('field_monitor')[1], 'field_reports');
  assert.equal(getRoleNavigation('policy_researcher')[1], 'policy_assistant');
  assert.equal(getRoleNavigation('cso_partner')[1], 'collisions');
  assert.equal(getRoleNavigation('public_visitor').includes('field_reports'), false);
});

test('Blueprint-synchronized field report validation rejects empty and out-of-bounds payloads', () => {
  const emptyErrors = validateFieldReportDraft({
    title: '',
    summary: 'too short',
    county: '',
    subCounty: '',
    lat: 45,
    lng: 12,
  });
  assert.ok(emptyErrors.length >= 4);

  const validErrors = validateFieldReportDraft({
    title: 'Shared grazing timetable request in Loima',
    summary: 'Pastoralist elders and women traders requested an early mediation circle before market day.',
    county: 'Turkana',
    subCounty: 'Loima',
    lat: 3.095,
    lng: 35.565,
  });
  assert.equal(validErrors.length, 0);
});

test('Offline Sync Queue enqueues, deduplicates, transitions status, and prunes synced records', () => {
  let queue = enqueueMutation(
    [],
    createOfflineQueueItem('field_reports', 'rep_offline_1', 'create', {
      title: 'Initial draft',
    })
  );
  assert.equal(getPendingCount(queue), 1);

  queue = enqueueMutation(
    queue,
    createOfflineQueueItem('field_reports', 'rep_offline_1', 'update', {
      priority: 'urgent',
    })
  );
  assert.equal(queue.length, 1);
  assert.equal(queue[0].payload.priority, 'urgent');

  const id = queue[0].id;
  queue = updateQueueItemStatus(queue, id, 'syncing');
  assert.equal(getPendingCount(queue), 0);

  queue = updateQueueItemStatus(queue, id, 'synced');
  queue = pruneSyncedItems(queue);
  assert.equal(queue.length, 0);
});

test('SSR-safe formatters produce deterministic numbers and East Africa Time (UTC+3)', () => {
  assert.equal(formatNumber(65150), '65,150');
  assert.equal(formatNumber(510), '510');
  assert.equal(formatNumber(1234567.5), '1,234,567.5');
  assert.equal(formatEastAfricaTime('2026-12-12T06:40:00Z'), '12 Dec, 09:40 EAT');
  assert.equal(formatEastAfricaTime('2026-12-12T22:15:00Z'), '13 Dec, 01:15 EAT');
});

test('CSV and PDF peace summary report exporter formats filtered heatmaps and neutralizes CSV formulas', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(escapeCsvCell('Baringo, Rift'), '"Baringo, Rift"');
  assert.equal(
    buildPeaceSummaryFilename('Coast', 'all', 'pdf'),
    'peacenet-kenya-summary-coast.pdf'
  );
  assert.equal(
    buildPeaceSummaryFilename('all', 'Tana River', 'csv'),
    'peacenet-kenya-summary-tana-river.csv'
  );

  const indicators = computeCountyIndicators(
    SEED_FIELD_REPORTS,
    SEED_PEACE_EVENTS,
    SEED_ORGANIZATIONS,
    SEED_COALITION_PROJECTS,
    SEED_COLLISION_LINKS
  );
  const coastIndicators = filterCountyIndicators(indicators, 'Coast', 'all');

  const csv = buildPeaceSummaryCsv({
    region: 'Coast',
    selectedCounty: 'all',
    indicatorLayer: 'all',
    indicators: coastIndicators,
    metrics: SEED_METRICS,
    generatedAtIso: '2026-12-12T06:40:00Z',
  });

  assert.ok(csv.includes('SECTION 1: COUNTY CONFLICT & PEACE HEATMAP INDICATORS'));
  assert.ok(csv.includes('SECTION 2: FILTERED SUSTAINABILITY & PEACE DIVIDEND METRICS'));
  assert.ok(csv.includes('Tana River'));
  assert.ok(csv.includes('Coast Region'));

  const pdfBytes = buildPeaceSummaryPdfBytes({
    region: 'all',
    selectedCounty: 'all',
    indicatorLayer: 'all',
    indicators,
    metrics: SEED_METRICS,
    generatedAtIso: '2026-12-12T06:40:00Z',
  });
  const pdfText = new TextDecoder().decode(pdfBytes);

  assert.ok(pdfText.startsWith('%PDF-1.4\n'), 'PDF must start with %PDF-1.4 header');
  assert.ok(pdfText.includes('xref\n'), 'PDF must include valid xref table');
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'), 'PDF must terminate with %%EOF');
  assert.ok(pdfText.includes('County Conflict & Peace Heatmap Summary Report'));
  assert.ok(pdfText.includes('Baringo'));
  assert.ok(pdfText.includes('Page 1 of '), 'PDF must include pagination footer');
});

test('Audio MIME normalization and IndexedDB offline audio clip store behave deterministically', async () => {
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('audio/x-wav'), 'audio/wav');
  assert.equal(normalizeAudioMimeType('audio/mp3'), 'audio/mpeg');
  assert.equal(normalizeAudioMimeType('text/html'), null);

  await idbSaveAudioClip({
    id: 'clip_test_baringo',
    reportId: 'rep_voice_test_1',
    county: 'Baringo',
    subCounty: 'Marigat',
    mimeType: 'audio/webm',
    dataUrl: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/////////',
    durationSec: 12,
    transcript: 'Elders at Marigat borehole requesting peaceful evening rotation.',
    transcribedBy: 'live_speech',
    createdAt: '2026-12-12T09:15:00Z',
  });

  const loaded = await idbLoadAudioClip('clip_test_baringo');
  assert.ok(loaded);
  assert.equal(loaded?.county, 'Baringo');
  assert.equal(loaded?.durationSec, 12);

  const list = await idbListAudioClips();
  assert.ok(list.some((c) => c.id === 'clip_test_baringo'));

  const stats = await idbGetSyncStats();
  assert.ok(stats.cachedAudioClipsCount >= 1);
});

test('PeaceNet institutional directory covers all 8 Team departments and all 4 Social channels', () => {
  assert.equal(TEAM_DEPARTMENTS.length, 8);
  const expectedDepts = [
    'board_members',
    'ceo',
    'financial_administrators',
    'project_manager',
    'head_of_programmes',
    'programme_officers',
    'ict_administrator',
    'interns',
  ];
  assert.deepEqual(
    TEAM_DEPARTMENTS.map((d) => d.id),
    expectedDepts
  );

  const counts = getTeamDepartmentCounts(PEACENET_TEAM);
  for (const deptId of expectedDepts) {
    assert.ok(counts[deptId as keyof typeof counts] >= 1, `Department ${deptId} must have at least 1 member`);
  }
  assert.equal(PEACENET_TEAM.length, 18);
  for (const member of PEACENET_TEAM) {
    assert.ok(member.gender === 'female' || member.gender === 'male', `${member.name} must define gender`);
    assert.ok(member.photoUrl.startsWith('/images/team/'), `${member.name} must have a team passport photoUrl`);
  }

  const ictMatches = filterTeamMembers(PEACENET_TEAM, 'ict_administrator', '');
  assert.equal(ictMatches.length, 1);
  assert.equal(ictMatches[0].departmentLabel, 'ICT Administrator');

  const internsSearch = filterTeamMembers(PEACENET_TEAM, 'all', 'gis');
  assert.ok(internsSearch.some((m) => m.department === 'interns'));

  assert.deepEqual(
    PEACENET_SOCIAL_CHANNELS.map((c) => c.id),
    ['x', 'instagram', 'facebook', 'linkedin']
  );
  const xChannel = PEACENET_SOCIAL_CHANNELS.find((c) => c.id === 'x');
  assert.equal(xChannel?.url, 'https://x.com/PeaceNet_Kenya');
  assert.equal(xChannel?.handle, '@PeaceNet_Kenya');
  const igChannel = PEACENET_SOCIAL_CHANNELS.find((c) => c.id === 'instagram');
  assert.equal(
    igChannel?.url,
    'https://www.instagram.com/bestofpeacenet_kenya?gwpx=OW0wOGx3Z3kwdXVp'
  );
  assert.equal(igChannel?.handle, '@bestofpeacenet_kenya');
  for (const channel of PEACENET_SOCIAL_CHANNELS) {
    assert.ok(channel.url.startsWith('https://'), `${channel.name} must use https URL`);
    const posts = filterSocialPosts(PEACENET_SOCIAL_POSTS, channel.id);
    assert.ok(posts.length >= 2, `${channel.name} should have at least 2 curated dispatches`);
  }
});


