import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnonymizedNerveTrends,
  CIVIC_EDUCATION_MODULES,
  composeTraceablePolicyBrief,
  filterConsultationForums,
  filterResearchRepository,
  sanitizeGbvIntakeInput,
  sealGbvVaultEntry,
  SEED_RESEARCH_REPOSITORY,
  unsealGbvVaultEntry,
  VERIFIED_KENYA_GBV_DIRECTORY,
} from './governance-research';
import { SEED_NERVE_CENTRE_ALERTS } from './nerve-centre';
import { SEED_FIELD_REPORTS, SEED_FORUMS } from './seed-data';

test('Accessibility-First Civic Education provides bilingual EN/SW content, transcripts, and PWD guidance', () => {
  assert.equal(CIVIC_EDUCATION_MODULES.length, 3);
  for (const mod of CIVIC_EDUCATION_MODULES) {
    assert.ok(mod.plainSummaryEn.length > 40);
    assert.ok(mod.plainSummarySw.length > 40);
    assert.ok(mod.audioScriptEn.length > 40);
    assert.ok(mod.audioScriptSw.length > 40);
    assert.ok(mod.transcriptLines.length >= 2);
  }

  const pwdModule = CIVIC_EDUCATION_MODULES.find((m) => m.topic === 'constitutional_rights');
  assert.ok(pwdModule?.plainSummaryEn.includes('Article 54'));
  assert.ok(pwdModule?.plainSummarySw.includes('Ibara ya 54'));

  assert.ok(VERIFIED_KENYA_GBV_DIRECTORY.some((d) => d.phoneDisplay.includes('1195')));
  assert.ok(VERIFIED_KENYA_GBV_DIRECTORY.some((d) => d.name.includes('NCPWD')));
});

test('Consultation forum filters support disability inclusion, youth, and women safety queries', () => {
  const pwdForums = filterConsultationForums(SEED_FORUMS, 'disability_inclusion');
  const youthForums = filterConsultationForums(SEED_FORUMS, 'youth_dialogue');
  assert.ok(Array.isArray(pwdForums));
  assert.ok(youthForums.length >= 1);
  assert.equal(filterConsultationForums(SEED_FORUMS, 'all').length, SEED_FORUMS.length);
});

test('Trauma-informed GBV vault strips PII in anonymous mode and encrypts/decrypts via AES-GCM 256', async () => {
  const scrubbed = sanitizeGbvIntakeInput({
    incidentType: 'safe_route_harassment',
    county: 'Kisumu',
    assistanceNeeded: 'Call Jane Doe on 0722456789',
    confidentialNotes: 'Unsafe lighting along market footpath reported by 0711223344.',
    anonymous: true,
    optionalAlias: 'Jane',
  });

  assert.equal(scrubbed.optionalAlias, 'Anonymous Survivor / Ally');
  assert.equal(scrubbed.confidentialNotes.includes('0711223344'), false);
  assert.equal(scrubbed.assistanceNeeded.includes('0722456789'), false);

  const sealed = await sealGbvVaultEntry(
    {
      incidentType: 'safe_route_harassment',
      county: 'Kisumu',
      assistanceNeeded: '1195 Helpline referral',
      confidentialNotes: 'Solar lights requested along Sondu border path.',
      anonymous: true,
    },
    'NairobiPass!2026'
  );

  assert.equal(sealed.cryptoMode, 'aes_gcm_256');
  assert.equal(sealed.ciphertextBase64.includes('Sondu'), false);

  const unlocked = await unsealGbvVaultEntry(sealed, 'NairobiPass!2026');
  assert.equal(unlocked.ok, true);
  if (unlocked.ok) {
    assert.ok(unlocked.data.confidentialNotes.includes('Sondu border path'));
  }

  const wrongKey = await unsealGbvVaultEntry(sealed, 'WrongPassphrase');
  assert.equal(wrongKey.ok, false);
});

test('1+1=3 Policy Collision builds anonymized Nerve Centre trends (zero PII) and links dialogue insights into traceable briefs', () => {
  const trends = buildAnonymizedNerveTrends(SEED_NERVE_CENTRE_ALERTS, SEED_FIELD_REPORTS);
  assert.ok(trends.length >= 4);
  for (const t of trends) {
    assert.equal(t.piiRedactionStatus, '100% Anonymized (Zero PII)');
    assert.equal(t.sanitizedThemeExcerpt.includes('0722456789'), false);
    assert.equal(t.sanitizedThemeExcerpt.includes('30482911'), false);
    assert.equal(t.sanitizedThemeExcerpt.includes('+254711908765'), false);
  }

  const brief = composeTraceablePolicyBrief({
    title: 'County Gender Security & Youth Cohesion Reform Brief',
    targetLevel: 'County Assembly / Executive',
    targetCounty: 'Kisumu',
    researcherOrg: 'PeaceNet Policy Desk',
    attachedTrends: trends.slice(0, 2),
    attachedForums: SEED_FORUMS.slice(0, 2),
    language: 'en',
  });

  assert.ok(
    brief.collisionFormula.includes('[Inclusive Community Dialogue Forums] + [Structured Policy & Action Research]')
  );
  assert.ok(brief.traceableChains.length >= 2);
  assert.ok(brief.markdownDocument.includes('Traceable Evidence Chain: Grassroots Voice -> Nerve Centre Trend -> Policy Reform'));

  const conflictMaps = filterResearchRepository(SEED_RESEARCH_REPOSITORY, {
    docType: 'conflict_mapping',
  });
  assert.ok(conflictMaps.length >= 1);
  assert.equal(conflictMaps[0].county, 'Baringo');
});
