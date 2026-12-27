/**
 * Dashboard data contracts and pure aggregation utilities.
 *
 * NOTE: No live backend is connected in this frontend preview build.
 * Preview cohorts and sparklines are illustrative demonstration data only
 * and are explicitly flagged with `isIllustrativePreview: true`.
 */

export interface DailyProcessingCohort {
  /** Short x-axis display label, e.g. "Dec 14" */
  dateLabel: string;
  /** ISO calendar date (YYYY-MM-DD) for tooltip & accessibility */
  isoDate: string;
  /** Documents from this day's cohort currently posted to Tally */
  posted: number;
  /** Documents from this day's cohort currently approved (not yet posted) */
  approved: number;
  /** Documents from this day's cohort currently needing review */
  needsReview: number;
}

export interface DocumentStatusInput {
  key: 'posted' | 'needsReview' | 'awaitingApproval' | 'other';
  label: string;
  count: number;
  color: string;
}

export interface DocumentStatusSegment extends DocumentStatusInput {
  /** Exact rounded percentage (sum equals 100 when total > 0, else 0) */
  percentage: number;
  /** Exact ratio in [0, 1] */
  ratio: number;
}

export interface StatusAggregationResult {
  total: number;
  segments: DocumentStatusSegment[];
  isEmpty: boolean;
}

export interface ProcessingScaleResult {
  maxValue: number;
  ticks: number[];
  cohortTotals: number[];
  totalAcrossWindow: number;
  isEmpty: boolean;
}

export interface SparklineGeometry {
  linePath: string;
  areaPath: string;
  points: Array<{ x: number; y: number; value: number }>;
  isFlat: boolean;
}

/**
 * Aggregates mutually exclusive document status counts.
 * Uses largest-remainder rounding so displayed integer percentages
 * always sum to exactly 100% whenever total > 0.
 */
export function aggregateDocumentStatus(
  inputs: DocumentStatusInput[]
): StatusAggregationResult {
  const sanitized = inputs.map((item) => ({
    ...item,
    count: Number.isFinite(item.count) && item.count > 0 ? Math.floor(item.count) : 0,
  }));

  const total = sanitized.reduce((sum, item) => sum + item.count, 0);

  if (total === 0) {
    return {
      total: 0,
      isEmpty: true,
      segments: sanitized.map((item) => ({
        ...item,
        ratio: 0,
        percentage: 0,
      })),
    };
  }

  const raw = sanitized.map((item, idx) => {
    const exactPct = (item.count / total) * 100;
    return {
      idx,
      floorPct: Math.floor(exactPct),
      remainder: exactPct - Math.floor(exactPct),
    };
  });

  const floorSum = raw.reduce((sum, r) => sum + r.floorPct, 0);
  let remaining = 100 - floorSum;

  const sortedByRemainder = [...raw].sort((a, b) => b.remainder - a.remainder);
  const roundedMap = new Map<number, number>();
  for (const r of raw) {
    roundedMap.set(r.idx, r.floorPct);
  }
  for (let i = 0; i < sortedByRemainder.length && remaining > 0; i += 1) {
    const target = sortedByRemainder[i];
    roundedMap.set(target.idx, (roundedMap.get(target.idx) ?? 0) + 1);
    remaining -= 1;
  }

  return {
    total,
    isEmpty: false,
    segments: sanitized.map((item, idx) => ({
      ...item,
      ratio: item.count / total,
      percentage: roundedMap.get(idx) ?? 0,
    })),
  };
}

/**
 * Computes Y-axis scale ticks and non-overlapping daily cohort totals
 * for the stacked bar chart.
 */
export function computeProcessingScale(
  cohorts: DailyProcessingCohort[]
): ProcessingScaleResult {
  const cohortTotals = cohorts.map((c) => {
    const p = Math.max(0, Math.floor(c.posted || 0));
    const a = Math.max(0, Math.floor(c.approved || 0));
    const n = Math.max(0, Math.floor(c.needsReview || 0));
    return p + a + n;
  });

  const totalAcrossWindow = cohortTotals.reduce((sum, v) => sum + v, 0);
  const peak = cohortTotals.length > 0 ? Math.max(...cohortTotals) : 0;

  if (peak === 0) {
    return {
      maxValue: 0,
      ticks: [0],
      cohortTotals,
      totalAcrossWindow: 0,
      isEmpty: true,
    };
  }

  // Round up peak to a clean multiple of 20 (minimum 40 or 80 depending on peak)
  const step = peak <= 40 ? 10 : peak <= 100 ? 20 : peak <= 250 ? 50 : 100;
  const maxValue = Math.ceil(peak / step) * step;

  const ticks: number[] = [];
  for (let t = 0; t <= maxValue; t += step) {
    ticks.push(t);
  }

  return {
    maxValue,
    ticks,
    cohortTotals,
    totalAcrossWindow,
    isEmpty: false,
  };
}

/**
 * Normalizes a numeric historical series into smooth SVG line and area paths.
 * Returns null if there are fewer than 2 valid data points (missing history).
 */
export function buildSparklineGeometry(
  values: number[] | null | undefined,
  width = 112,
  height = 42,
  paddingY = 5
): SparklineGeometry | null {
  if (!values || values.length < 2) {
    return null;
  }

  const clean = values.map((v) => (Number.isFinite(v) ? v : 0));
  const minVal = Math.min(...clean);
  const maxVal = Math.max(...clean);
  const range = maxVal - minVal;
  const isFlat = range === 0;

  const usableHeight = Math.max(1, height - paddingY * 2);
  const stepX = width / (clean.length - 1);

  const points = clean.map((value, i) => {
    const x = Number((i * stepX).toFixed(2));
    const norm = isFlat ? 0.5 : (value - minVal) / range;
    const y = Number((height - paddingY - norm * usableHeight).toFixed(2));
    return { x, y, value };
  });

  // Smooth cubic bezier curve through points using horizontal midpoint tension
  let linePath = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = Number(((prev.x + curr.x) / 2).toFixed(2));
    linePath += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }

  const last = points[points.length - 1];
  const areaPath = `${linePath} L ${last.x} ${height} L ${points[0].x} ${height} Z`;

  return { linePath, areaPath, points, isFlat };
}

export interface DashboardPreviewDataset {
  isIllustrativePreview: true;
  periodLabel: string;
  kpis: {
    totalDocuments: { value: number; subtitle: string; sparkline: number[] };
    needsReview: { value: number; subtitle: string; sparkline: number[] };
    awaitingApproval: { value: number; subtitle: string; sparkline: number[] };
    postedToTally: { value: number; subtitle: string; sparkline: number[] };
  };
  /** 13-day / 14-day mutually exclusive daily ingestion cohorts (illustrative preview) */
  dailyCohorts: DailyProcessingCohort[];
  /** Mutually exclusive status breakdown summing to 128 documents */
  statusBreakdown: DocumentStatusInput[];
}

export const DASHBOARD_PREVIEW_DATA: DashboardPreviewDataset = {
  isIllustrativePreview: true,
  periodLabel: 'Last 14 days',
  kpis: {
    totalDocuments: {
      value: 128,
      subtitle: 'This month',
      sparkline: [32, 39, 44, 58, 52, 69, 64, 81],
    },
    needsReview: {
      value: 12,
      subtitle: 'Action required',
      sparkline: [14, 21, 18, 25, 19, 27, 16, 20],
    },
    awaitingApproval: {
      value: 8,
      subtitle: 'Ready for approval',
      sparkline: [18, 22, 20, 29, 26, 36, 32, 41],
    },
    postedToTally: {
      value: 96,
      subtitle: 'Verified deliveries',
      sparkline: [24, 30, 35, 48, 43, 59, 55, 71],
    },
  },
  // Illustrative preview daily cohorts (mutually exclusive states per day)
  dailyCohorts: [
    { dateLabel: 'Dec 14', isoDate: '2026-12-14', posted: 22, approved: 11, needsReview: 8 },
    { dateLabel: 'Dec 15', isoDate: '2026-12-15', posted: 22, approved: 9, needsReview: 7 },
    { dateLabel: 'Dec 16', isoDate: '2026-12-16', posted: 24, approved: 11, needsReview: 8 },
    { dateLabel: 'Dec 17', isoDate: '2026-12-17', posted: 26, approved: 13, needsReview: 10 },
    { dateLabel: 'Dec 18', isoDate: '2026-12-18', posted: 25, approved: 11, needsReview: 9 },
    { dateLabel: 'Dec 19', isoDate: '2026-12-19', posted: 29, approved: 14, needsReview: 11 },
    { dateLabel: 'Dec 20', isoDate: '2026-12-20', posted: 32, approved: 16, needsReview: 12 },
    { dateLabel: 'Dec 21', isoDate: '2026-12-21', posted: 30, approved: 13, needsReview: 11 },
    { dateLabel: 'Dec 22', isoDate: '2026-12-22', posted: 33, approved: 14, needsReview: 13 },
    { dateLabel: 'Dec 23', isoDate: '2026-12-23', posted: 32, approved: 14, needsReview: 11 },
    { dateLabel: 'Dec 24', isoDate: '2026-12-24', posted: 34, approved: 16, needsReview: 13 },
    { dateLabel: 'Dec 25', isoDate: '2026-12-25', posted: 33, approved: 15, needsReview: 12 },
    { dateLabel: 'Dec 26', isoDate: '2026-12-26', posted: 36, approved: 17, needsReview: 14 },
  ],
  statusBreakdown: [
    { key: 'posted', label: 'Posted to Tally', count: 96, color: '#38634E' },
    { key: 'needsReview', label: 'Needs review', count: 12, color: '#E8C992' },
    { key: 'awaitingApproval', label: 'Awaiting approval', count: 8, color: '#9DBB9D' },
    { key: 'other', label: 'Other', count: 12, color: '#D5DDD5' },
  ],
};
