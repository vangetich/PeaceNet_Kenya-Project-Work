import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeTwelveMonthVolatility } from './peace-volatility';
import { SEED_FIELD_REPORTS, SEED_PEACE_EVENTS } from './seed-data';

describe('12-Month Peace Metric Volatility Calculator', () => {
  it('returns exactly 12 monthly points within bounded cohesion and volatility ranges', () => {
    const summary = computeTwelveMonthVolatility({
      reports: SEED_FIELD_REPORTS,
      events: SEED_PEACE_EVENTS,
    });

    assert.equal(summary.points.length, 12);
    assert.equal(summary.scopeLabel, 'All Kenyan Counties (National)');
    for (const pt of summary.points) {
      assert.ok(pt.cohesionIndex >= 48 && pt.cohesionIndex <= 96);
      assert.ok(pt.volatilityIndex >= 8 && pt.volatilityIndex <= 78);
      assert.ok(pt.earlyWarnings >= 1);
      assert.ok(pt.dialogueSessions >= 2);
    }
  });

  it('scopes properly by county and responds when urgent open reports increase', () => {
    const baseline = computeTwelveMonthVolatility({
      reports: SEED_FIELD_REPORTS,
      events: SEED_PEACE_EVENTS,
      countyFilter: 'Baringo',
    });

    const extraUrgent = [
      ...SEED_FIELD_REPORTS,
      {
        ...SEED_FIELD_REPORTS[0],
        id: 'rep_extra_1',
        priority: 'urgent' as const,
        status: 'new' as const,
      },
      {
        ...SEED_FIELD_REPORTS[0],
        id: 'rep_extra_2',
        priority: 'urgent' as const,
        status: 'new' as const,
      },
    ];

    const stressed = computeTwelveMonthVolatility({
      reports: extraUrgent,
      events: SEED_PEACE_EVENTS,
      countyFilter: 'Baringo',
    });

    assert.equal(stressed.scopeLabel, 'Baringo County');
    assert.ok(stressed.latestVolatility > baseline.latestVolatility);
    assert.ok(stressed.latestCohesion <= baseline.latestCohesion);
  });
});
