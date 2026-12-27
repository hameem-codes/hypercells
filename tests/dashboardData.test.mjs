import assert from 'node:assert/strict';
import {
  DASHBOARD_PREVIEW_DATA,
  aggregateDocumentStatus,
  buildSparklineGeometry,
  computeProcessingScale,
} from '../src/components/workspace/dashboardData.ts';

// 1. Mutually exclusive status aggregation sums to 128 and 100%
const status = aggregateDocumentStatus(DASHBOARD_PREVIEW_DATA.statusBreakdown);
assert.equal(status.total, 128);
assert.equal(status.isEmpty, false);
assert.equal(
  status.segments.reduce((s, x) => s + x.percentage, 0),
  100,
  'Rounded percentages must sum to exactly 100%'
);
assert.equal(status.segments[0].percentage, 75);
assert.equal(status.segments[1].percentage, 10); // 12/128 = 9.375% (largest-remainder tie goes to first)
assert.equal(status.segments[2].percentage, 6);
assert.equal(status.segments[3].percentage, 9); // 12/128 = 9.375%

// 2. Rounding edge case (3 equal buckets: 33.33% each -> 34 + 33 + 33 = 100%)
const thirds = aggregateDocumentStatus([
  { key: 'posted', label: 'A', count: 1, color: '#000' },
  { key: 'needsReview', label: 'B', count: 1, color: '#111' },
  { key: 'awaitingApproval', label: 'C', count: 1, color: '#222' },
]);
assert.equal(thirds.total, 3);
assert.equal(thirds.segments.reduce((s, x) => s + x.percentage, 0), 100);

// 3. Zero-document state (no NaN, no division by zero)
const emptyStatus = aggregateDocumentStatus([
  { key: 'posted', label: 'Posted', count: 0, color: '#38634E' },
  { key: 'needsReview', label: 'Needs review', count: 0, color: '#E8C992' },
]);
assert.equal(emptyStatus.total, 0);
assert.equal(emptyStatus.isEmpty, true);
assert.ok(emptyStatus.segments.every((s) => s.percentage === 0 && s.ratio === 0));

// 4. Negative/invalid counts are safely clamped to 0
const invalidStatus = aggregateDocumentStatus([
  { key: 'posted', label: 'Posted', count: -5, color: '#38634E' },
  { key: 'other', label: 'Other', count: Number.NaN, color: '#D5DDD5' },
]);
assert.equal(invalidStatus.total, 0);
assert.equal(invalidStatus.isEmpty, true);

// 5. Processing chart scale & mutually exclusive totals
const scale = computeProcessingScale(DASHBOARD_PREVIEW_DATA.dailyCohorts);
assert.equal(scale.isEmpty, false);
assert.equal(scale.maxValue, 80);
assert.deepEqual(scale.ticks, [0, 20, 40, 60, 80]);
assert.equal(scale.cohortTotals[0], 41); // 22 + 11 + 8

const emptyScale = computeProcessingScale([]);
assert.equal(emptyScale.isEmpty, true);
assert.equal(emptyScale.maxValue, 0);
assert.deepEqual(emptyScale.ticks, [0]);

// 6. Sparkline geometry edge cases
assert.equal(buildSparklineGeometry(null), null);
assert.equal(buildSparklineGeometry([]), null);
assert.equal(buildSparklineGeometry([42]), null);

const flat = buildSparklineGeometry([10, 10, 10, 10], 100, 40, 4);
assert.ok(flat !== null);
assert.equal(flat.isFlat, true);
assert.equal(flat.points.length, 4);
assert.ok(flat.linePath.startsWith('M '));

const trend = buildSparklineGeometry(
  DASHBOARD_PREVIEW_DATA.kpis.totalDocuments.sparkline,
  108,
  40,
  4
);
assert.ok(trend !== null);
assert.equal(trend.isFlat, false);
assert.equal(trend.points.length, 8);
assert.ok(trend.areaPath.endsWith('Z'));

console.log('All 6 dashboard data aggregation & sparkline assertions passed.');
