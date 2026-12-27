import React, { useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type {
  EvaluationDatasetResponse,
  EvaluationVerifyResponse,
} from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import { formatMetricOrDash } from '../../lib/workspace/helpers';

interface EvaluationLabPageProps {
  onNavigate: (path: string) => void;
}

export const EvaluationLabPage: React.FC<EvaluationLabPageProps> = ({
  onNavigate,
}) => {
  const { handleUnauthorized } = useAuth();
  const [dataset, setDataset] = useState<EvaluationDatasetResponse | null>(null);
  const [result, setResult] = useState<EvaluationVerifyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    apiClient
      .getEvaluationDataset(controller.signal)
      .then((res) => setDataset(res))
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load evaluation dataset.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [handleUnauthorized]);

  const handleRunVerify = async () => {
    if (running) return;
    setRunning(true);
    setError(null);
    try {
      const res = await apiClient.runEvaluationVerify();
      setResult(res);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Verification run failed.');
    } finally {
      setRunning(false);
    }
  };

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
        </div>
        <button
          type="button"
          className="hc-ws-primary-btn"
          disabled={loading || running || !dataset}
          onClick={() => void handleRunVerify()}
        >
          {running ? 'Verifying…' : 'Run prototype verification'}
        </button>
      </div>

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          {error}
        </div>
      )}

      <section className="hc-dash-kpi-grid" aria-label="Dataset summary">
        <div className="hc-dash-kpi">
          <div className="hc-dash-kpi__meta">
            <span className="hc-dash-kpi__label">Sample documents</span>
            <span className="hc-dash-kpi__value">
              {loading ? '—' : dataset?.total_samples ?? 0}
            </span>
            <span className="hc-dash-kpi__sub">
              {dataset
                ? `${dataset.invoice_count} invoices · ${dataset.receipt_count} receipt`
                : 'Loading manifest'}
            </span>
          </div>
        </div>
        <div className="hc-dash-kpi">
          <div className="hc-dash-kpi__meta">
            <span className="hc-dash-kpi__label">File formats</span>
            <span className="hc-dash-kpi__value">
              {loading ? '—' : `${dataset?.pdf_count ?? 0}/${dataset?.jpeg_count ?? 0}`}
            </span>
            <span className="hc-dash-kpi__sub">PDF / JPEG samples</span>
          </div>
        </div>
        <div className="hc-dash-kpi">
          <div className="hc-dash-kpi__meta">
            <span className="hc-dash-kpi__label">OCR accuracy</span>
            <span className="hc-dash-kpi__value">
              {formatMetricOrDash(dataset?.ai_metrics?.ocr_accuracy, '%')}
            </span>
            <span className="hc-dash-kpi__sub">Unavailable (simulated)</span>
          </div>
        </div>
        <div className="hc-dash-kpi">
          <div className="hc-dash-kpi__meta">
            <span className="hc-dash-kpi__label">AI precision / recall</span>
            <span className="hc-dash-kpi__value">
              {formatMetricOrDash(dataset?.ai_metrics?.field_precision)}
            </span>
            <span className="hc-dash-kpi__sub">Unavailable (Phase 2)</span>
          </div>
        </div>
      </section>

      <section className="hc-ws-card hc-ws-card__pad" role="status">
        <h2 className="hc-ws-card__title">Prototype verification vs AI benchmarking</h2>
        <p className="hc-dash-desc" style={{ marginTop: 8 }}>
          {dataset?.note ??
            'Deterministic fixture checks verify prototype integrity only — not real OCR or AI accuracy.'}
          {' '}Verification runs are read-only and create zero operational documents, approvals, deliveries, or mappings.
        </p>
      </section>

      <section className="hc-ws-card" aria-labelledby="evlab-runs-title">
        <div className="hc-ws-card__header">
          <h2 id="evlab-runs-title" className="hc-ws-card__title">
            {result
              ? `Verification result: ${result.overall_result.toUpperCase()} (${result.passed_count}/${
                  result.passed_count + result.failed_count
                } checks, ${result.duration_ms} ms)`
              : 'Prototype verification checks'}
          </h2>
        </div>

        {!result ? (
          <div className="hc-docs-empty">
            No verification executed in this session. Click &ldquo;Run prototype verification&rdquo; to verify manifest SHA-256 hashes, fixtures, and unknown-document handling.
          </div>
        ) : (
          <div className="hc-table-wrap">
            <table className="hc-ws-table hc-docs-table">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Result</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {result.checks.map((chk) => (
                  <tr key={chk.check}>
                    <td className="hc-docs-id">{chk.check}</td>
                    <td>
                      <span className="hc-ws-status">
                        <span
                          className={`hc-ws-dot hc-ws-dot--${chk.passed ? 'green' : 'red'}`}
                        />
                        <span>{chk.passed ? 'PASS' : 'FAIL'}</span>
                      </span>
                    </td>
                    <td className="hc-ws-table__vendor">{chk.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </WorkspaceLayout>
  );
};
