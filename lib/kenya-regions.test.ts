import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareRegionsSideBySide,
  computeCountyIndicators,
  filterCountyIndicators,
} from './kenya-regions';
import {
  SEED_COLLISION_LINKS,
  SEED_FIELD_REPORTS,
  SEED_ORGANIZATIONS,
  SEED_PEACE_EVENTS,
  SEED_COALITION_PROJECTS,
} from './seed-data';

describe('Kenya County Map Quick-Search & Regional Comparison', () => {
  const indicators = computeCountyIndicators(
    SEED_FIELD_REPORTS,
    SEED_PEACE_EVENTS,
    SEED_ORGANIZATIONS,
    SEED_COALITION_PROJECTS,
    SEED_COLLISION_LINKS
  );

  it('filters counties instantly by official county code, region code, or county/sub-county name', () => {
    const byCountyCode = filterCountyIndicators(indicators, 'all', 'all', '001');
    assert.equal(byCountyCode.length, 1);
    assert.equal(byCountyCode[0].county, 'Mombasa');

    const byRegionCode = filterCountyIndicators(indicators, 'all', 'all', 'RV');
    assert.ok(byRegionCode.length >= 5);
    assert.ok(byRegionCode.every((c) => c.region === 'Rift Valley'));

    const bySubCounty = filterCountyIndicators(indicators, 'all', 'all', 'Loima');
    assert.equal(bySubCounty.length, 1);
    assert.equal(bySubCounty[0].county, 'Turkana');
  });

  it('computes accurate side-by-side differentials across two Kenyan regions', () => {
    const comparison = compareRegionsSideBySide(indicators, 'Rift Valley', 'North Eastern');
    assert.equal(comparison.leftRegion, 'Rift Valley');
    assert.equal(comparison.rightRegion, 'North Eastern');
    assert.equal(comparison.differentials.length, 6);
    const cohesionRow = comparison.differentials.find((d) => d.id === 'cohesion');
    assert.ok(cohesionRow);
    assert.equal(
      cohesionRow.delta,
      comparison.leftSummary.avgCohesionScore - comparison.rightSummary.avgCohesionScore
    );
    assert.ok(comparison.insightSummary.includes('Rift Valley'));
    assert.ok(comparison.insightSummary.includes('North Eastern'));
  });
});
