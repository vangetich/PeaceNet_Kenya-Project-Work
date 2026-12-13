import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkspaceFromMatch,
  computeCoalitionMatches,
  filterCapacityExchange,
  filterPartnerDirectory,
  MATCHMAKER_PRESETS,
  sanitizeSharedDocumentUpload,
  SEED_CAPACITY_EXCHANGE,
  SEED_PARTNER_DIRECTORY,
} from './partnership-hub';
import {
  buildPartnershipDirectoryPdfBytes,
  buildPartnershipPdfFilename,
} from './report-export';
import {
  appendWorkspaceRoomMessage,
  mergeWorkspaceMessagesIdempotent,
  messageToWorkspaceTask,
  validateWorkspaceChatInput,
} from './workspace-chat';

test('Living Network Directory filters accurately by county, thematic focus, capacity needs, and search', () => {
  const disabilityOrgs = filterPartnerDirectory(SEED_PARTNER_DIRECTORY, {
    theme: 'disability_inclusion',
  });
  assert.ok(disabilityOrgs.length >= 3, 'Should include multiple disability-inclusion organizations');
  assert.ok(
    disabilityOrgs.every((o) => o.thematicFocuses.includes('disability_inclusion'))
  );

  const baringoGrantOrgs = filterPartnerDirectory(SEED_PARTNER_DIRECTORY, {
    county: 'Baringo',
    capacityNeed: 'grant_cofunding',
  });
  assert.equal(baringoGrantOrgs.length, 1);
  assert.equal(baringoGrantOrgs[0].id, 'hub_org_kerio_cbo');

  const searchResults = filterPartnerDirectory(SEED_PARTNER_DIRECTORY, {
    search: 'inter-faith',
  });
  assert.ok(searchResults.length >= 2);
});

test('Living Network Directory supports multi-select filtering for specialized thematic areas (Any vs All)', () => {
  const anySpecialized = filterPartnerDirectory(SEED_PARTNER_DIRECTORY, {
    specializedAreas: ['youth_mentorship', 'gbv_prevention'],
    themeMatchMode: 'any',
  });
  assert.ok(anySpecialized.length >= 6);
  assert.ok(
    anySpecialized.every(
      (o) =>
        o.specializedAreas?.includes('youth_mentorship') ||
        o.specializedAreas?.includes('gbv_prevention')
    )
  );

  const allSpecialized = filterPartnerDirectory(SEED_PARTNER_DIRECTORY, {
    specializedAreas: ['interfaith_dialogues', 'gbv_prevention'],
    themeMatchMode: 'all',
  });
  assert.ok(allSpecialized.length >= 2);
  assert.ok(
    allSpecialized.every(
      (o) =>
        o.specializedAreas?.includes('interfaith_dialogues') &&
        o.specializedAreas?.includes('gbv_prevention')
    )
  );
});

test('Partnership Directory and 1+1=3 Coalition Matchmaker export produces formatted PDF 1.4 summary report', () => {
  const filtered = filterPartnerDirectory(SEED_PARTNER_DIRECTORY, {
    specializedAreas: ['interfaith_dialogues'],
  });
  const match = computeCoalitionMatches(MATCHMAKER_PRESETS[0].challenge, SEED_PARTNER_DIRECTORY);

  assert.equal(buildPartnershipPdfFilename('Baringo'), 'peacenet-partnerships-matchmaker-baringo.pdf');

  const bytes = buildPartnershipDirectoryPdfBytes({
    filteredDirectory: filtered,
    totalDirectoryCount: SEED_PARTNER_DIRECTORY.length,
    activeFilterSummary: 'Specialized: Inter-Faith Dialogues',
    selectedSpecializedAreas: ['interfaith_dialogues'],
    matchResult: match,
    generatedAtIso: '2026-12-12T06:40:00Z',
  });
  const pdfText = new TextDecoder().decode(bytes);
  assert.ok(pdfText.startsWith('%PDF-1.4\n'));
  assert.ok(pdfText.includes('xref\n'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));
  assert.ok(pdfText.includes('Active Partnership Coalition Matchmaker Recommendation'));
  assert.ok(pdfText.includes('Filtered Living Network Directory'));
  assert.ok(pdfText.includes('Rift Valley Inter-Faith Dialogue Council'));
});

test('Real-time Workspace messaging validates inputs, deduplicates clientMessageId, and promotes steps to tasks', () => {
  const bad = validateWorkspaceChatInput('ws_kerio_corridor', {
    senderName: 'A',
    senderOrg: '',
    body: 'ok',
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 2);

  const valid = validateWorkspaceChatInput('ws_kerio_corridor', {
    senderName: 'Grace Chebet',
    senderOrg: 'Kerio Valley Elders & Youth Mediation CBO',
    senderSector: 'cbo',
    channelTag: 'deescalation_step',
    body: 'Confirmed elders and youth herders are meeting at Chemolingot watering point at 4 PM.',
    clientMessageId: 'msg_dedupe_test_01',
  });
  assert.equal(valid.ok, true);
  assert.ok(valid.normalized);

  const first = appendWorkspaceRoomMessage('ws_test_room_1', valid.normalized!);
  assert.equal(first.deduplicated, false);

  const dup = appendWorkspaceRoomMessage('ws_test_room_1', valid.normalized!);
  assert.equal(dup.deduplicated, true);
  assert.equal(dup.message.id, first.message.id);

  const merged = mergeWorkspaceMessagesIdempotent([first.message], [dup.message]);
  assert.equal(merged.length, 1);

  const task = messageToWorkspaceTask(first.message);
  assert.equal(task.assignedOrg, 'Kerio Valley Elders & Youth Mediation CBO');
  assert.equal(task.status, 'in_progress');
});

test('1+1=3 Coalition Matchmaker pairs a Rift Valley CBO with an inter-faith council and national policy research partner', () => {
  const riftPreset = MATCHMAKER_PRESETS[0].challenge;
  const match = computeCoalitionMatches(riftPreset, SEED_PARTNER_DIRECTORY);

  assert.equal(match.region, 'Rift Valley');
  assert.equal(match.partners.length, 3);
  assert.ok(match.synergyScore >= 85, `Expected high synergy score, got ${match.synergyScore}`);
  assert.ok(match.sectorCount >= 3, `Expected >=3 distinct sectors, got ${match.sectorCount}`);

  const sectors = new Set(match.partners.map((p) => p.org.sector));
  assert.ok(sectors.has('interfaith'), 'Should recommend an inter-faith dialogue council');
  assert.ok(sectors.has('policy_research'), 'Should recommend a national policy research partner');

  assert.ok(
    match.partners.every((p) => p.org.name !== riftPreset.postingOrgName)
  );
});

test('buildWorkspaceFromMatch creates a Shared Teamwork Workspace with transparent roles, tasks, milestones, and starter charter', () => {
  const match = computeCoalitionMatches(MATCHMAKER_PRESETS[1].challenge, SEED_PARTNER_DIRECTORY);
  const workspace = buildWorkspaceFromMatch(match);

  assert.equal(workspace.county, 'Kisumu');
  assert.equal(workspace.roles.length, match.partners.length + 1);
  assert.ok(workspace.tasks.length >= 2);
  assert.ok(workspace.milestones.length >= 3);
  assert.ok(workspace.meetingNotes.length >= 1);
  assert.ok(workspace.documents.length >= 1);
  assert.ok(workspace.documents[0].filename.endsWith('.md'));
});

test('Grassroots Capacity Exchange filters by resource type (co-funding, mediation guide, toolkit) and theme', () => {
  const coFunding = filterCapacityExchange(SEED_CAPACITY_EXCHANGE, {
    resourceType: 'co_funding',
  });
  assert.ok(coFunding.length >= 2);
  assert.ok(coFunding.every((item) => item.resourceType === 'co_funding'));

  const gbvToolkits = filterCapacityExchange(SEED_CAPACITY_EXCHANGE, {
    theme: 'women_gbv',
    resourceType: 'training_toolkit',
  });
  assert.ok(gbvToolkits.length >= 1);
});

test('sanitizeSharedDocumentUpload accepts safe documents and blocks executables or oversized files', () => {
  const valid = sanitizeSharedDocumentUpload({
    filename: 'Baringo Accord Charter (Final).pdf',
    sizeBytes: 245000,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.extension, 'PDF');
    assert.equal(valid.sizeLabel, '239 KB');
  }

  const badExt = sanitizeSharedDocumentUpload({
    filename: 'malware.exe',
    sizeBytes: 4000,
  });
  assert.equal(badExt.ok, false);

  const tooBig = sanitizeSharedDocumentUpload({
    filename: 'huge-report.pdf',
    sizeBytes: 9 * 1024 * 1024,
  });
  assert.equal(tooBig.ok, false);
});

