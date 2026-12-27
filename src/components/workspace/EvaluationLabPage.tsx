import React, { useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { MiniLineChart } from '../shared/InteractiveUI';

interface EvaluationLabPageProps {
  onNavigate: (path: string) => void;
}

const BARS = [
  { label: 'Invoice number', pct: 99, warn: false },
  { label: 'Invoice date', pct: 98, warn: false },
  { label: 'Supplier GSTIN', pct: 94, warn: true },
  { label: 'Taxable amount', pct: 97, warn: false },
  { label: 'GST amounts', pct: 96, warn: false },
  { label: 'Grand total', pct: 99, warn: false },
];

const FAILURES = [
  { label: 'OCR / text recognition', count: 4 },
  { label: 'Line item extraction', count: 3 },
  { label: 'GSTIN extraction', count: 2 },
  { label: 'Date normalization', count: 1 },
  { label: 'Document classification', count: 1 },
];

const RUNS = [
  {
    id: 'RUN-2026-014',
    dataset: 'Evaluation v1.2',
    docs: 100,
    accuracy: '96.4%',
    status: 'Completed',
    executed: '21 Dec 2026',
  },
  {
    id: 'RUN-2026-013',
    dataset: 'Evaluation v1.2',
    docs: 100,
    accuracy: '94.8%',
    status: 'Completed',
    executed: '20 Dec 2026',
  },
  {
    id: 'RUN-2026-012',
    dataset: 'Evaluation v1.1',
    docs: 80,
    accuracy: '92.1%',
    status: 'Completed',
    executed: '19 Dec 2026',
  },
];

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'runs', label: 'Benchmark runs' },
  { id: 'datasets', label: 'Datasets' },
  { id: 'failures', label: 'Failure analysis' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const EvaluationLabPage: React.FC<EvaluationLabPageProps> = ({
  onNavigate,
}) => {
  const [tab, setTab] = useState<TabId>('overview');
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <WorkspaceLayout
      activeNav="evaluation"
      breadcrumb="Evaluation lab"
      breadcrumbGroup="Development"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Evaluation lab</h1>
          <p className="hc-dash-desc">
            Measure extraction accuracy, validation reliability and processing
            performance.
          </p>
        </div>
        <button
          type="button"
          className="hc-ws-primary-btn"
          onClick={() =>
            setNotice(
              'Benchmark runner API is not connected in this standalone frontend build.'
            )
          }
        >
          <span aria-hidden="true">▷</span>
          <span>New benchmark</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="hc-docs-tabs" role="tablist" aria-label="Evaluation lab">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`hc-docs-tab ${tab === t.id ? 'hc-docs-tab--active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="hc-upload-info-banner" role="status">
          {notice}
        </div>
      )}

      {/* Selected Benchmark */}
      <section className="hc-del-conn" aria-label="Selected benchmark">
        <div className="hc-del-conn__item">
          <div className="hc-upload-company__label">Selected benchmark</div>
          <div className="hc-del-conn__title">
            RUN-2026-014 · Invoice &amp; receipt evaluation
          </div>
        </div>
        <span className="hc-appr-count">Dataset v1.2 · 100 documents</span>
        <span className="hc-ws-status">
          <span className="hc-ws-dot hc-ws-dot--green" />
          <span className="hc-del-conn__title">Completed</span>
        </span>
      </section>

      {tab === 'overview' && (
        <>
          {/* Unified 4-metric container (2x2 on mobile) */}
          <section className="hc-dash-metrics" aria-label="Benchmark metrics (illustrative)">
            <div className="hc-dash-metric">
              <span className="hc-dash-metric__label">Field accuracy</span>
              <span className="hc-dash-metric__value">96.4%</span>
              <span className="hc-dash-metric__sub">1,928 / 2,000 fields</span>
            </div>
            <div className="hc-dash-metric">
              <span className="hc-dash-metric__label">Document accuracy</span>
              <span className="hc-dash-metric__value">89.0%</span>
              <span className="hc-dash-metric__sub">89 / 100 exact matches</span>
            </div>
            <div className="hc-dash-metric">
              <span className="hc-dash-metric__label">Validation recall</span>
              <span className="hc-dash-metric__value">98.0%</span>
              <span className="hc-dash-metric__sub">49 / 50 known issues detected</span>
            </div>
            <div className="hc-dash-metric">
              <span className="hc-dash-metric__label">Median processing time</span>
              <span className="hc-dash-metric__value">4.2 s</span>
              <span className="hc-dash-metric__sub">P95: 8.6 s</span>
            </div>
          </section>

          {/* Historical Accuracy Trend (comparable runs noted explicitly) */}
          <section className="hc-chart-card" aria-label="Historical benchmark accuracy">
            <div className="hc-chart-card__head">
              <h2 className="hc-chart-card__title">
                Field accuracy trend <span className="hc-chart-card__sub">(illustrative runs · note dataset version)</span>
              </h2>
            </div>
            <MiniLineChart
              ariaLabel="Line chart of illustrative field accuracy across recent benchmark runs"
              min={90}
              max={100}
              points={[
                { label: 'RUN-012 (v1.1)', value: 92.1, sublabel: 'Dataset v1.1 · 80 docs (not directly comparable to v1.2)' },
                { label: 'RUN-013 (v1.2)', value: 94.8, sublabel: 'Dataset v1.2 · 100 docs' },
                { label: 'RUN-014 (v1.2)', value: 96.4, sublabel: 'Dataset v1.2 · 100 docs (+1.6 pts vs RUN-013)' },
              ]}
            />
          </section>

          {/* Bars + Failure Breakdown */}
          <div className="hc-evlab-panels">
            <section className="hc-ws-card hc-ws-card__pad">
              <h2 className="hc-ws-card__title">Extraction accuracy by field</h2>
              <p className="hc-set-card__sub">
                Exact match after defined normalization
              </p>
              <div className="hc-evlab-bars">
                {BARS.map((b) => (
                  <div key={b.label} className="hc-evlab-bar-row">
                    <span className="hc-evlab-bar-label">{b.label}</span>
                    <span className="hc-evlab-bar-track" aria-hidden="true">
                      <span
                        className={`hc-evlab-bar-fill ${
                          b.warn ? 'hc-evlab-bar-fill--warn' : ''
                        }`}
                        style={{ width: `${b.pct}%` }}
                      />
                    </span>
                    <span className="hc-evlab-bar-pct">{b.pct}%</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="hc-ws-card hc-ws-card__pad">
              <h2 className="hc-ws-card__title">Failure breakdown</h2>
              <p className="hc-set-card__sub">
                11 documents with mismatched fields
              </p>
              <ul className="hc-evlab-failures">
                {FAILURES.map((f) => (
                  <li key={f.label} className="hc-evlab-failure-row">
                    <span>{f.label}</span>
                    <span className="hc-evlab-failure-count">{f.count}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="hc-ws-action-link"
                style={{ marginTop: 12 }}
                onClick={() => setTab('failures')}
              >
                Inspect failed documents →
              </button>
            </section>
          </div>
        </>
      )}

      {/* Recent Benchmark Runs (Desktop Table + Mobile Run Cards) */}
      <section className="hc-ws-card" aria-labelledby="evlab-runs-title">
        <div className="hc-ws-card__header">
          <h2 id="evlab-runs-title" className="hc-ws-card__title">
            Recent benchmark runs
          </h2>
          <button
            type="button"
            className="hc-ws-action-link"
            onClick={() => setTab('runs')}
          >
            View all runs →
          </button>
        </div>

        <div className="hc-table-wrap hc-desktop-table">
          <table className="hc-ws-table">
            <thead>
              <tr>
                <th>Run ID</th>
                <th>Dataset</th>
                <th>Documents</th>
                <th>Field accuracy</th>
                <th>Status</th>
                <th>Executed</th>
              </tr>
            </thead>
            <tbody>
              {RUNS.map((r) => (
                <tr key={r.id}>
                  <td className="hc-docs-id">{r.id}</td>
                  <td className="hc-ws-table__vendor">{r.dataset}</td>
                  <td>{r.docs}</td>
                  <td>{r.accuracy}</td>
                  <td>
                    <span className="hc-ws-status">
                      <span className="hc-ws-dot hc-ws-dot--green" />
                      <span>{r.status}</span>
                    </span>
                  </td>
                  <td className="hc-ws-table__time">{r.executed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="hc-mobile-records" aria-label="Benchmark runs list">
          {RUNS.map((r) => (
            <li key={r.id} className="hc-mrec">
              <div className="hc-mrec__row">
                <span className="hc-mrec__id">{r.id}</span>
                <span className="hc-mrec__amt">{r.accuracy}</span>
              </div>
              <div className="hc-mrec__row hc-mrec__row--sub">
                <span className="hc-mrec__muted">{r.dataset} · {r.docs} docs</span>
                <span className="hc-ws-status hc-mrec__status">
                  <span className="hc-ws-dot hc-ws-dot--green" />
                  <span>{r.status}</span>
                </span>
              </div>
              <div className="hc-mrec__foot">{r.executed}</div>
            </li>
          ))}
        </ul>
      </section>

      <div className="hc-dash-meta">
        <span>
          Evaluation runs are isolated from live accounting delivery.
          (Illustrative preview data)
        </span>
      </div>
    </WorkspaceLayout>
  );
};
