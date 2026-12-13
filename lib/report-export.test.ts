import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPeaceSummaryCsv,
  buildPeaceSummaryPdfBytes,
  buildSmsDispatchCsv,
  buildSmsDispatchFilename,
  escapeCsvCell,
} from './report-export';
import { computeCountyIndicators } from './kenya-regions';
import { SEED_SMS_DISPATCH_HISTORY } from './sms-dispatch';
import {
  SEED_COALITION_PROJECTS,
  SEED_COLLISION_LINKS,
  SEED_FIELD_REPORTS,
  SEED_METRICS,
  SEED_ORGANIZATIONS,
  SEED_PEACE_EVENTS,
} from './seed-data';

describe('CSV & PDF Report Exporters', () => {
  it('neutralizes CSV spreadsheet formula injection payloads cleanly', () => {
    assert.equal(escapeCsvCell('=cmd|"/C calc"!A0'), '"\'=cmd|""/C calc""!A0"');
    assert.equal(escapeCsvCell('+254722104812'), "'+254722104812");
    assert.equal(escapeCsvCell('Normal County, Name'), '"Normal County, Name"');
  });

  it('exports filtered county peace metrics and incident queue in CSV summary', () => {
    const indicators = computeCountyIndicators(
      SEED_FIELD_REPORTS,
      SEED_PEACE_EVENTS,
      SEED_ORGANIZATIONS,
      SEED_COALITION_PROJECTS,
      SEED_COLLISION_LINKS
    );
    const baringoIndicators = indicators.filter((i) => i.county === 'Baringo');
    const csv = buildPeaceSummaryCsv({
      region: 'Rift Valley',
      selectedCounty: 'Baringo',
      indicatorLayer: 'all',
      indicators: baringoIndicators,
      metrics: SEED_METRICS,
      reports: SEED_FIELD_REPORTS,
    });

    assert.ok(csv.includes('SECTION 1: COUNTY CONFLICT & PEACE HEATMAP INDICATORS'));
    assert.ok(csv.includes('SECTION 2: FILTERED SUSTAINABILITY & PEACE DIVIDEND METRICS'));
    assert.ok(csv.includes('SECTION 3: FILTERED COUNTY INCIDENT & EARLY-WARNING QUEUE'));
    assert.ok(csv.includes('rep_baringo_water_01'));
    assert.ok(!csv.includes('rep_kisumu_youth_05'));

    const pdfBytes = buildPeaceSummaryPdfBytes({
      region: 'Rift Valley',
      selectedCounty: 'Baringo',
      indicatorLayer: 'all',
      indicators: baringoIndicators,
      metrics: SEED_METRICS,
      reports: SEED_FIELD_REPORTS,
    });
    const header = Buffer.from(pdfBytes.slice(0, 8)).toString('ascii');
    assert.ok(header.startsWith('%PDF-1.4'));
  });

  it('exports SMS dispatch history and masked delivery confirmation receipts as CSV', () => {
    assert.equal(buildSmsDispatchFilename('Baringo'), 'peacenet-sms-dispatch-receipts-baringo.csv');
    const csv = buildSmsDispatchCsv(SEED_SMS_DISPATCH_HISTORY, 'Baringo');
    assert.ok(csv.includes('PeaceNet Kenya'));
    assert.ok(csv.includes('sms_hist_baringo_01'));
    assert.ok(csv.includes('ATXid_ke_88401_1'));
    assert.ok(!csv.includes('sms_hist_nakuru_02'));
  });
});
