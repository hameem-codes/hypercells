import React, { useId, useState } from 'react';
import {
  DailyProcessingCohort,
  DocumentStatusInput,
  aggregateDocumentStatus,
  buildSparklineGeometry,
  computeProcessingScale,
} from './dashboardData';

/* ==========================================================================
   Compact KPI Sparkline (no axes, soft line + subtle linear area fill)
   ========================================================================== */
interface KpiSparklineProps {
  values?: number[] | null;
  tone?: 'green' | 'amber';
  label: string;
}

export const KpiSparkline: React.FC<KpiSparklineProps> = ({
  values,
  tone = 'green',
  label,
}) => {
  const gradId = useId();
  const width = 108;
  const height = 40;
  const geometry = buildSparklineGeometry(values, width, height, 4);

  if (!geometry) {
    return null;
  }

  const stroke = tone === 'amber' ? '#C79B51' : '#5E9B76';
  const fillTop = tone === 'amber' ? 'rgba(232, 201, 146, 0.38)' : 'rgba(133, 184, 148, 0.32)';
  const fillBottom = tone === 'amber' ? 'rgba(232, 201, 146, 0.02)' : 'rgba(133, 184, 148, 0.02)';

  return (
    <svg
      className="hc-kpi-spark"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${label} recent trend`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillTop} />
          <stop offset="100%" stopColor={fillBottom} />
        </linearGradient>
      </defs>
      <path d={geometry.areaPath} fill={`url(#${gradId})`} />
      <path
        d={geometry.linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/* ==========================================================================
   Chart A — Document Processing Stacked Bar Chart (last 14 days cohorts)
   ========================================================================== */
interface DocumentProcessingChartProps {
  cohorts: DailyProcessingCohort[];
  periodLabel?: string;
  loading?: boolean;
  error?: string | null;
}

const PROCESSING_SERIES = [
  { key: 'needsReview' as const, label: 'Needs review', color: '#E8C992' },
  { key: 'approved' as const, label: 'Approved', color: '#A5C7A4' },
  { key: 'posted' as const, label: 'Posted', color: '#38634E' },
];

export const DocumentProcessingChart: React.FC<DocumentProcessingChartProps> = ({
  cohorts,
  periodLabel = 'last 14 days',
  loading = false,
  error = null,
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const scale = computeProcessingScale(cohorts);

  const svgW = 540;
  const svgH = 178;
  const padLeft = 32;
  const padRight = 10;
  const padTop = 10;
  const padBottom = 26;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;

  const activeCohort = activeIndex !== null ? cohorts[activeIndex] : null;
  const activeTotal =
    activeCohort
      ? activeCohort.posted + activeCohort.approved + activeCohort.needsReview
      : 0;

  return (
    <section
      className="hc-chart-card"
      aria-labelledby="dash-processing-title"
    >
      <div className="hc-chart-card__head">
        <h2 id="dash-processing-title" className="hc-chart-card__title">
          Document processing{' '}
          <span className="hc-chart-card__sub">({periodLabel.toLowerCase()})</span>
        </h2>
      </div>

      {loading ? (
        <div className="hc-chart-state">Loading processing history…</div>
      ) : error ? (
        <div className="hc-chart-state hc-chart-state--error">{error}</div>
      ) : scale.isEmpty ? (
        <div className="hc-chart-state">
          No document processing activity recorded for this period.
        </div>
      ) : (
        <div className="hc-proc-layout">
          <div
            className="hc-proc-svg-wrap"
            onMouseLeave={() => setActiveIndex(null)}
          >
            <svg
              className="hc-proc-svg"
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label={`Stacked bar chart showing mutually exclusive daily document cohorts across ${periodLabel.toLowerCase()}: Posted, Approved, and Needs review.`}
            >
              {/* Horizontal gridlines + Y-axis labels */}
              {scale.ticks.map((tick) => {
                const y = padTop + plotH - (tick / scale.maxValue) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgW - padRight}
                      y2={y}
                      stroke={tick === 0 ? '#DDE1DD' : '#EEF1ED'}
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="hc-chart-axis-text"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Stacked cohort bars */}
              {cohorts.map((cohort, i) => {
                const count = cohorts.length;
                const slotW = plotW / count;
                const barW = Math.min(26, slotW * 0.62);
                const x = padLeft + i * slotW + (slotW - barW) / 2;

                const postedH = (cohort.posted / scale.maxValue) * plotH;
                const approvedH = (cohort.approved / scale.maxValue) * plotH;
                const reviewH = (cohort.needsReview / scale.maxValue) * plotH;

                const postedY = padTop + plotH - postedH;
                const approvedY = postedY - approvedH;
                const reviewY = approvedY - reviewH;

                const isHovered = activeIndex === i;
                const showLabel = i % 2 === 0;

                const total = cohort.posted + cohort.approved + cohort.needsReview;

                return (
                  <g
                    key={cohort.isoDate}
                    className={`hc-proc-bar-group ${
                      activeIndex !== null && !isHovered
                        ? 'hc-proc-bar-group--dim'
                        : ''
                    }`}
                    tabIndex={0}
                    role="button"
                    aria-label={`${cohort.dateLabel}: ${total} documents (${cohort.posted} posted, ${cohort.approved} approved, ${cohort.needsReview} needs review)`}
                    onMouseEnter={() => setActiveIndex(i)}
                    onFocus={() => setActiveIndex(i)}
                    onBlur={() => setActiveIndex(null)}
                    onClick={() => setActiveIndex(isHovered ? null : i)}
                  >
                    {/* Invisible full-height hit area for easy hover & touch */}
                    <rect
                      x={padLeft + i * slotW}
                      y={padTop}
                      width={slotW}
                      height={plotH}
                      fill="transparent"
                    />
                    {postedH > 0 && (
                      <rect
                        x={x}
                        y={postedY}
                        width={barW}
                        height={postedH}
                        fill="#38634E"
                      />
                    )}
                    {approvedH > 0 && (
                      <rect
                        x={x}
                        y={approvedY}
                        width={barW}
                        height={approvedH}
                        fill="#A5C7A4"
                      />
                    )}
                    {reviewH > 0 && (
                      <rect
                        x={x}
                        y={reviewY}
                        width={barW}
                        height={reviewH}
                        rx="2"
                        ry="2"
                        fill="#E8C992"
                      />
                    )}
                    {showLabel && (
                      <text
                        x={x + barW / 2}
                        y={svgH - 6}
                        textAnchor="middle"
                        className="hc-chart-axis-text"
                      >
                        {cohort.dateLabel}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {activeCohort && activeIndex !== null && (
              <div
                className="hc-chart-tooltip"
                style={{
                  left: `${Math.min(
                    78,
                    Math.max(16, ((activeIndex + 0.5) / cohorts.length) * 100)
                  )}%`,
                }}
                role="status"
                aria-live="polite"
              >
                <div className="hc-chart-tooltip__date">
                  {activeCohort.dateLabel} · {activeTotal} docs
                </div>
                <div className="hc-chart-tooltip__row">
                  <span className="hc-chart-swatch" style={{ background: '#38634E' }} />
                  <span>Posted</span>
                  <strong>{activeCohort.posted}</strong>
                </div>
                <div className="hc-chart-tooltip__row">
                  <span className="hc-chart-swatch" style={{ background: '#A5C7A4' }} />
                  <span>Approved</span>
                  <strong>{activeCohort.approved}</strong>
                </div>
                <div className="hc-chart-tooltip__row">
                  <span className="hc-chart-swatch" style={{ background: '#E8C992' }} />
                  <span>Needs review</span>
                  <strong>{activeCohort.needsReview}</strong>
                </div>
              </div>
            )}
          </div>

          <ul className="hc-proc-legend" aria-label="Document processing legend">
            {PROCESSING_SERIES.map((s) => (
              <li key={s.key} className="hc-proc-legend__item">
                <span
                  className="hc-chart-swatch"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

/* ==========================================================================
   Chart B — Document Status Donut Chart + Aligned Legend
   ========================================================================== */
interface DocumentStatusChartProps {
  segments: DocumentStatusInput[];
  loading?: boolean;
  error?: string | null;
}

export const DocumentStatusChart: React.FC<DocumentStatusChartProps> = ({
  segments,
  loading = false,
  error = null,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const agg = aggregateDocumentStatus(segments);

  const size = 148;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Build non-overlapping SVG stroke-dasharray arcs starting at 12 o'clock (-90deg)
  let cumulativeRatio = 0;
  const arcs = agg.segments.map((seg) => {
    const dashLen = seg.ratio * circumference;
    const dashOffset = -cumulativeRatio * circumference;
    cumulativeRatio += seg.ratio;
    return {
      ...seg,
      dashArray: `${dashLen} ${circumference}`,
      dashOffset,
    };
  });

  const activeSeg = hoveredKey
    ? agg.segments.find((s) => s.key === hoveredKey) ?? null
    : null;

  return (
    <section className="hc-chart-card" aria-labelledby="dash-status-title">
      <div className="hc-chart-card__head">
        <h2 id="dash-status-title" className="hc-chart-card__title">
          Document status
        </h2>
      </div>

      {loading ? (
        <div className="hc-chart-state">Loading status breakdown…</div>
      ) : error ? (
        <div className="hc-chart-state hc-chart-state--error">{error}</div>
      ) : (
        <div className="hc-donut-layout">
          <div className="hc-donut-wrap">
            <svg
              className="hc-donut-svg"
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              role="img"
              aria-label={`Document status donut chart: ${agg.total} total documents. ${agg.segments
                .map((s) => `${s.label} ${s.count} (${s.percentage}%)`)
                .join(', ')}.`}
            >
              {/* Neutral background ring (visible when total === 0) */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#E8ECE7"
                strokeWidth={strokeWidth}
              />

              {!agg.isEmpty && (
                <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
                  {arcs.map((arc) => {
                    if (arc.count === 0) return null;
                    const isDimmed = hoveredKey !== null && hoveredKey !== arc.key;
                    return (
                      <circle
                        key={arc.key}
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        stroke={arc.color}
                        strokeWidth={strokeWidth}
                        strokeDasharray={arc.dashArray}
                        strokeDashoffset={arc.dashOffset}
                        className={`hc-donut-arc ${isDimmed ? 'hc-donut-arc--dim' : ''}`}
                        onMouseEnter={() => setHoveredKey(arc.key)}
                        onMouseLeave={() => setHoveredKey(null)}
                      />
                    );
                  })}
                </g>
              )}
            </svg>

            <div className="hc-donut-center" aria-hidden="true">
              <span className="hc-donut-center__val">
                {activeSeg ? activeSeg.count : agg.total}
              </span>
              <span className="hc-donut-center__label">
                {activeSeg ? activeSeg.label : 'Documents'}
              </span>
            </div>
          </div>

          <ul className="hc-donut-legend" aria-label="Document status breakdown">
            {agg.segments.map((seg) => (
              <li
                key={seg.key}
                className={`hc-donut-legend__row ${
                  hoveredKey === seg.key ? 'hc-donut-legend__row--active' : ''
                }`}
                tabIndex={0}
                onMouseEnter={() => setHoveredKey(seg.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onFocus={() => setHoveredKey(seg.key)}
                onBlur={() => setHoveredKey(null)}
              >
                <span className="hc-donut-legend__left">
                  <span
                    className="hc-chart-swatch"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span>{seg.label}</span>
                </span>
                <span className="hc-donut-legend__right">
                  {seg.count} ({seg.percentage}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
