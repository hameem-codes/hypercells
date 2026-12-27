import React, { useEffect, useId, useState } from 'react';

/* ==========================================================================
   1. Accessible Detail Drawer (slide-over on desktop, full sheet on mobile)
   ========================================================================== */
interface DetailDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}) => {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="hc-drawer-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="hc-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="hc-drawer__head">
          <div className="hc-drawer__titles">
            <h2 id={titleId} className="hc-drawer__title">
              {title}
            </h2>
            {subtitle && <p className="hc-drawer__sub">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="hc-drawer__close"
            onClick={onClose}
            aria-label="Close panel"
          >
            ×
          </button>
        </div>
        <div className="hc-drawer__body">{children}</div>
        {footer && <div className="hc-drawer__foot">{footer}</div>}
      </aside>
    </div>
  );
};

/* ==========================================================================
   2. Confirmation Dialog for consequential financial/config actions
   ========================================================================== */
interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  onConfirm,
  onCancel,
  children,
}) => {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="hc-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="hc-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId} className="hc-modal__title">
          {title}
        </h2>
        <p className="hc-modal__desc">{description}</p>
        {children && <div className="hc-modal__body">{children}</div>}
        <div className="hc-modal__actions">
          <button type="button" className="hc-rev-outline-btn" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={
              tone === 'danger' ? 'hc-modal__danger-btn' : 'hc-ws-primary-btn'
            }
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   3. Thin Segmented Distribution Bar
   ========================================================================== */
export interface SegmentedBarItem {
  key: string;
  label: string;
  value: number;
  color: string;
}

interface SegmentedBarProps {
  items: SegmentedBarItem[];
  height?: number;
  ariaLabel: string;
  showLegend?: boolean;
  showPercentages?: boolean;
}

export const SegmentedBar: React.FC<SegmentedBarProps> = ({
  items,
  height = 8,
  ariaLabel,
  showLegend = true,
  showPercentages = false,
}) => {
  const total = items.reduce((s, item) => s + Math.max(0, item.value), 0);

  return (
    <div className="hc-segbar-wrap">
      <div
        className="hc-segbar"
        style={{ height }}
        role="img"
        aria-label={ariaLabel}
      >
        {total === 0 ? (
          <div className="hc-segbar__empty" />
        ) : (
          items.map((item) => {
            if (item.value <= 0) return null;
            const pct = (item.value / total) * 100;
            return (
              <div
                key={item.key}
                className="hc-segbar__seg"
                style={{ width: `${pct}%`, backgroundColor: item.color }}
                title={`${item.label}: ${item.value} (${Math.round(pct)}%)`}
              />
            );
          })
        )}
      </div>
      {showLegend && total > 0 && (
        <div className="hc-segbar__legend">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
            return (
              <span key={item.key} className="hc-segbar__legend-item">
                <span
                  className="hc-segbar__swatch"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.label}</span>
                <strong>
                  {item.value}
                  {showPercentages ? ` (${pct}%)` : ''}
                </strong>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   4. Horizontal Pipeline / Processing Stepper
   ========================================================================== */
export interface PipelineStep {
  label: string;
  state: 'done' | 'current' | 'pending' | 'blocked';
  timestamp?: string;
}

export const PipelineStepper: React.FC<{ steps: PipelineStep[]; ariaLabel: string }> = ({
  steps,
  ariaLabel,
}) => (
  <ol className="hc-pipeline" aria-label={ariaLabel}>
    {steps.map((step, i) => (
      <li key={step.label} className={`hc-pipeline__step hc-pipeline__step--${step.state}`}>
        <span className="hc-pipeline__node" aria-hidden="true">
          {step.state === 'done' ? '✓' : step.state === 'blocked' ? '!' : i + 1}
        </span>
        <span className="hc-pipeline__label">{step.label}</span>
        {step.timestamp && <span className="hc-pipeline__time">{step.timestamp}</span>}
      </li>
    ))}
  </ol>
);

/* ==========================================================================
   5. Chronological Activity Timeline
   ========================================================================== */
export interface TimelineEvent {
  id: string;
  title: string;
  meta: string;
  timestamp: string;
  tone?: 'green' | 'amber' | 'red' | 'blue' | 'neutral';
}

export const ActivityTimeline: React.FC<{ events: TimelineEvent[]; ariaLabel: string }> = ({
  events,
  ariaLabel,
}) => (
  <ol className="hc-timeline" aria-label={ariaLabel}>
    {events.map((ev) => (
      <li key={ev.id} className="hc-timeline__item">
        <span className={`hc-timeline__dot hc-ws-dot--${ev.tone ?? 'neutral'}`} aria-hidden="true" />
        <div className="hc-timeline__content">
          <div className="hc-timeline__head">
            <span className="hc-timeline__title">{ev.title}</span>
            <span className="hc-timeline__time">{ev.timestamp}</span>
          </div>
          <div className="hc-timeline__meta">{ev.meta}</div>
        </div>
      </li>
    ))}
  </ol>
);

/* ==========================================================================
   6. Reusable Stacked Bar Chart (Deliveries & Audit Logs)
   ========================================================================== */
export interface StackedBarSeries {
  key: string;
  label: string;
  color: string;
}

export interface StackedBarDatum {
  label: string;
  values: Record<string, number>;
}

interface MiniBarChartProps {
  data: StackedBarDatum[];
  series: StackedBarSeries[];
  height?: number;
  ariaLabel: string;
  emptyLabel?: string;
}

export const MiniBarChart: React.FC<MiniBarChartProps> = ({
  data,
  series,
  height = 148,
  ariaLabel,
  emptyLabel = 'No activity recorded for this period.',
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const totals = data.map((d) =>
    series.reduce((sum, s) => sum + Math.max(0, d.values[s.key] ?? 0), 0)
  );
  const peak = totals.length > 0 ? Math.max(...totals) : 0;

  if (peak === 0) {
    return <div className="hc-chart-state">{emptyLabel}</div>;
  }

  const step = peak <= 12 ? 4 : peak <= 30 ? 10 : peak <= 80 ? 20 : 50;
  const maxVal = Math.ceil(peak / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= maxVal; t += step) ticks.push(t);

  const svgW = 540;
  const padL = 28;
  const padR = 8;
  const padT = 8;
  const padB = 22;
  const plotW = svgW - padL - padR;
  const plotH = height - padT - padB;

  const active = activeIdx !== null ? data[activeIdx] : null;
  const activeTotal = activeIdx !== null ? totals[activeIdx] : 0;

  return (
    <div className="hc-minibar-wrap" onMouseLeave={() => setActiveIdx(null)}>
      <svg
        className="hc-proc-svg"
        viewBox={`0 0 ${svgW} ${height}`}
        role="img"
        aria-label={ariaLabel}
      >
        {ticks.map((t) => {
          const y = padT + plotH - (t / maxVal) * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={svgW - padR}
                y2={y}
                stroke={t === 0 ? '#D9DFD8' : '#EEF1ED'}
              />
              <text x={padL - 7} y={y + 3.5} textAnchor="end" className="hc-chart-axis-text">
                {t}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const slotW = plotW / data.length;
          const barW = Math.min(28, slotW * 0.56);
          const x = padL + i * slotW + (slotW - barW) / 2;
          let yCursor = padT + plotH;
          const isDim = activeIdx !== null && activeIdx !== i;
          return (
            <g
              key={d.label}
              tabIndex={0}
              role="button"
              className={`hc-proc-bar-group ${isDim ? 'hc-proc-bar-group--dim' : ''}`}
              aria-label={`${d.label}: ${totals[i]} total`}
              onMouseEnter={() => setActiveIdx(i)}
              onFocus={() => setActiveIdx(i)}
              onBlur={() => setActiveIdx(null)}
              onClick={() => setActiveIdx(activeIdx === i ? null : i)}
            >
              <rect x={padL + i * slotW} y={padT} width={slotW} height={plotH} fill="transparent" />
              {series.map((s) => {
                const v = Math.max(0, d.values[s.key] ?? 0);
                if (v === 0) return null;
                const h = (v / maxVal) * plotH;
                yCursor -= h;
                return (
                  <rect
                    key={s.key}
                    x={x}
                    y={yCursor}
                    width={barW}
                    height={h}
                    fill={s.color}
                  />
                );
              })}
              <text
                x={x + barW / 2}
                y={height - 5}
                textAnchor="middle"
                className="hc-chart-axis-text"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {active && activeIdx !== null && (
        <div
          className="hc-chart-tooltip"
          style={{
            left: `${Math.min(78, Math.max(18, ((activeIdx + 0.5) / data.length) * 100))}%`,
          }}
        >
          <div className="hc-chart-tooltip__date">
            {active.label} · {activeTotal}
          </div>
          {series.map((s) => (
            <div key={s.key} className="hc-chart-tooltip__row">
              <span className="hc-chart-swatch" style={{ backgroundColor: s.color }} />
              <span>{s.label}</span>
              <strong>{active.values[s.key] ?? 0}</strong>
            </div>
          ))}
        </div>
      )}

      <div className="hc-minibar-legend">
        {series.map((s) => (
          <span key={s.key} className="hc-proc-legend__item">
            <span className="hc-chart-swatch" style={{ backgroundColor: s.color }} />
            <span>{s.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
};

/* ==========================================================================
   7. Compact Historical Line Chart (Evaluation Lab)
   ========================================================================== */
export interface LinePoint {
  label: string;
  value: number;
  sublabel?: string;
}

interface MiniLineChartProps {
  points: LinePoint[];
  unit?: string;
  min?: number;
  max?: number;
  ariaLabel: string;
}

export const MiniLineChart: React.FC<MiniLineChartProps> = ({
  points,
  unit = '%',
  min = 85,
  max = 100,
  ariaLabel,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  if (points.length < 2) {
    return (
      <div className="hc-chart-state">
        At least two comparable benchmark runs are required to display a trend.
      </div>
    );
  }

  const svgW = 720;
  const svgH = 148;
  const padL = 48;
  const padR = 52;
  const padT = 16;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const range = Math.max(1, max - min);

  const coords = points.map((p, i) => ({
    ...p,
    x: padL + (i / (points.length - 1)) * plotW,
    y: padT + plotH - ((p.value - min) / range) * plotH,
  }));

  const path = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const ticks = [min, Math.round((min + max) / 2), max];

  return (
    <div className="hc-minibar-wrap">
      <svg className="hc-proc-svg" viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label={ariaLabel}>
        {ticks.map((t) => {
          const y = padT + plotH - ((t - min) / range) * plotH;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#EEF1ED" />
              <text x={padL - 7} y={y + 3.5} textAnchor="end" className="hc-chart-axis-text">
                {t}{unit}
              </text>
            </g>
          );
        })}
        <path d={path} fill="none" stroke="#38634E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c, i) => (
          <g
            key={c.label}
            tabIndex={0}
            className="hc-proc-bar-group"
            aria-label={`${c.label}: ${c.value}${unit}`}
            onMouseEnter={() => setActiveIdx(i)}
            onMouseLeave={() => setActiveIdx(null)}
            onFocus={() => setActiveIdx(i)}
            onBlur={() => setActiveIdx(null)}
          >
            <circle cx={c.x} cy={c.y} r={activeIdx === i ? 5.5 : 4} fill="#38634E" stroke="#FFFFFF" strokeWidth="1.5" />
            <text x={c.x} y={svgH - 6} textAnchor="middle" className="hc-chart-axis-text">
              {c.label}
            </text>
          </g>
        ))}
      </svg>
      {activeIdx !== null && (
        <div
          className="hc-chart-tooltip"
          style={{ left: `${Math.min(76, Math.max(20, (coords[activeIdx].x / svgW) * 100))}%` }}
        >
          <div className="hc-chart-tooltip__date">{coords[activeIdx].label}</div>
          <div className="hc-chart-tooltip__row">
            <span>Field accuracy</span>
            <strong>{coords[activeIdx].value}{unit}</strong>
          </div>
          {coords[activeIdx].sublabel && (
            <div style={{ fontSize: 10.5, color: '#69736F', marginTop: 2 }}>
              {coords[activeIdx].sublabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   8. Filter Chip & Inline Toast
   ========================================================================== */
export const FilterChip: React.FC<{ label: string; onRemove: () => void }> = ({
  label,
  onRemove,
}) => (
  <span className="hc-chip">
    <span>{label}</span>
    <button
      type="button"
      className="hc-chip__x"
      onClick={onRemove}
      aria-label={`Remove filter ${label}`}
    >
      ×
    </button>
  </span>
);

export const Toast: React.FC<{ message: string | null; onClose: () => void }> = ({
  message,
  onClose,
}) => {
  if (!message) return null;
  return (
    <div className="hc-toast" role="status" aria-live="polite">
      <span>{message}</span>
      <button type="button" className="hc-toast__x" onClick={onClose} aria-label="Dismiss notice">
        ×
      </button>
    </div>
  );
};
