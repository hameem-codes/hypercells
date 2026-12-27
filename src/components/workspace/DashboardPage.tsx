import React, { useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { DocumentProcessingChart, DocumentStatusChart } from './DashboardCharts';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { DocumentListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import { createEmptyWorkspaceSummary, toStatusBreakdown } from '../../lib/auth/helpers';
import {
  formatDocumentType,
  formatLifecycleStatus,
  formatPaiseINR,
  lifecycleStatusDot,
} from '../../lib/documents/helpers';

interface DashboardPageProps {
  onNavigate: (path: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { summary, summaryError, refreshSummary, handleUnauthorized } = useAuth();
  const [recentDocs, setRecentDocs] = useState<DocumentListItem[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docsError, setDocsError] = useState<string | null>(null);

  useEffect(() => {
    void refreshSummary();
    let active = true;
    setDocsLoading(true);
    setDocsError(null);
    apiClient
      .getDocuments()
      .then((res) => {
        if (!active) return;
        setRecentDocs(res.items.slice(0, 5));
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setDocsError(
          err instanceof Error ? err.message : 'Unable to load recent documents.'
        );
      })
      .finally(() => {
        if (active) setDocsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshSummary, handleUnauthorized]);

  const data = summary ?? createEmptyWorkspaceSummary();
  const statusSegments = toStatusBreakdown(data);
  const hasAttention =
    data.needs_review_documents > 0 ||
    data.pending_approvals > 0 ||
    data.failed_documents > 0;

  return (
    <WorkspaceLayout
      activeNav="dashboard"
      breadcrumb="Dashboard"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Dashboard</h1>
        </div>

        <button
          type="button"
          className="hc-ws-primary-btn"
          onClick={() => onNavigate('/workspace/upload')}
        >
          <span aria-hidden="true">+</span>
          <span>Upload documents</span>
        </button>
      </div>

      {summaryError && (
        <div className="hc-upload-error-banner" role="alert">
          Unable to load workspace metrics: {summaryError}
        </div>
      )}

      {/* Four KPI cards backed by actual database counts */}
      <section className="hc-dash-kpi-grid" aria-label="Workspace metrics">
        <button
          type="button"
          className="hc-dash-kpi"
          onClick={() => onNavigate('/workspace/documents')}
        >
          <div className="hc-dash-kpi__left">
            <span className="hc-dash-kpi__icon hc-dash-kpi__icon--sage" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M7 3.5H14.5L18.5 7.5V19.5C18.5 20.05 18.05 20.5 17.5 20.5H7C6.45 20.5 6 20.05 6 19.5V4.5C6 3.95 6.45 3.5 7 3.5Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path d="M14 3.5V8H18.5M9.5 12H15M9.5 15.5H15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <div className="hc-dash-kpi__meta">
              <span className="hc-dash-kpi__label">Total documents</span>
              <span className="hc-dash-kpi__value">{data.total_documents}</span>
              <span className="hc-dash-kpi__sub">
                {data.total_documents === 0 ? 'No documents yet' : 'Current workspace'}
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          className="hc-dash-kpi"
          onClick={() => onNavigate('/workspace/documents')}
        >
          <div className="hc-dash-kpi__left">
            <span className="hc-dash-kpi__icon hc-dash-kpi__icon--amber" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 4L20.5 19H3.5L12 4Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path d="M12 10V13.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                <circle cx="12" cy="16.5" r="0.9" fill="currentColor" />
              </svg>
            </span>
            <div className="hc-dash-kpi__meta">
              <span className="hc-dash-kpi__label">Needs review</span>
              <span className="hc-dash-kpi__value hc-dash-kpi__value--amber">
                {data.needs_review_documents}
              </span>
              <span className="hc-dash-kpi__sub">
                {data.needs_review_documents === 0 ? 'None flagged' : 'Action required'}
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          className="hc-dash-kpi"
          onClick={() => onNavigate('/workspace/approvals')}
        >
          <div className="hc-dash-kpi__left">
            <span className="hc-dash-kpi__icon hc-dash-kpi__icon--sage" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 3.5L19 6.5V11.5C19 16 15.9 19.6 12 21C8.1 19.6 5 16 5 11.5V6.5L12 3.5Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path d="M9.2 12L11.2 14L15 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div className="hc-dash-kpi__meta">
              <span className="hc-dash-kpi__label">Awaiting approval</span>
              <span className="hc-dash-kpi__value">{data.pending_approvals}</span>
              <span className="hc-dash-kpi__sub">
                {data.pending_approvals === 0 ? 'Queue is empty' : 'Ready for approval'}
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          className="hc-dash-kpi"
          onClick={() => onNavigate('/workspace/deliveries')}
        >
          <div className="hc-dash-kpi__left">
            <span className="hc-dash-kpi__icon hc-dash-kpi__icon--sage" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12 4L20 8L12 12L4 8L12 4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M4 12.2L12 16.2L20 12.2M4 16.2L12 20.2L20 16.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div className="hc-dash-kpi__meta">
              <span className="hc-dash-kpi__label">Exported deliveries</span>
              <span className="hc-dash-kpi__value">{data.deliveries}</span>
              <span className="hc-dash-kpi__sub">
                {data.deliveries === 0 ? 'No exports yet' : 'Recorded deliveries'}
              </span>
            </div>
          </div>
        </button>
      </section>

      {/* Data visualization row */}
      <div className="hc-dash-charts-row">
        <DocumentProcessingChart
          cohorts={[]}
          periodLabel="last 14 days"
          error={summaryError}
        />
        <DocumentStatusChart segments={statusSegments} error={summaryError} />
      </div>

      {/* Needs attention */}
      <section className="hc-ws-card hc-ws-card__pad" aria-labelledby="dash-attention-title">
        <h2 id="dash-attention-title" className="hc-ws-card__title">
          Needs attention
        </h2>
        {!hasAttention ? (
          <p className="hc-dash-desc" style={{ marginTop: 8 }}>
            No documents or deliveries currently require attention.
          </p>
        ) : (
          <ul className="hc-attention-list">
            {data.needs_review_documents > 0 && (
              <li className="hc-attention-row">
                <span className="hc-attention-row__left">
                  <span className="hc-ws-dot hc-ws-dot--amber" />
                  <span>{data.needs_review_documents} documents require review</span>
                </span>
                <button
                  type="button"
                  className="hc-ws-action-link"
                  onClick={() => onNavigate('/workspace/documents')}
                >
                  Review documents →
                </button>
              </li>
            )}
            {data.pending_approvals > 0 && (
              <li className="hc-attention-row">
                <span className="hc-attention-row__left">
                  <span className="hc-ws-dot hc-ws-dot--neutral" />
                  <span>{data.pending_approvals} documents are awaiting approval</span>
                </span>
                <button
                  type="button"
                  className="hc-ws-action-link"
                  onClick={() => onNavigate('/workspace/approvals')}
                >
                  Open approvals →
                </button>
              </li>
            )}
            {data.failed_documents > 0 && (
              <li className="hc-attention-row">
                <span className="hc-attention-row__left">
                  <span className="hc-ws-dot hc-ws-dot--red" />
                  <span>{data.failed_documents} documents failed processing</span>
                </span>
                <button
                  type="button"
                  className="hc-ws-action-link"
                  onClick={() => onNavigate('/workspace/documents')}
                >
                  Inspect documents →
                </button>
              </li>
            )}
          </ul>
        )}
      </section>

      {/* Recent documents */}
      <section className="hc-ws-card" aria-labelledby="dash-recent-title">
        <div className="hc-ws-card__header">
          <h2 id="dash-recent-title" className="hc-ws-card__title">
            Recent documents
          </h2>
          <button
            type="button"
            className="hc-ws-action-link"
            onClick={() => onNavigate('/workspace/documents')}
          >
            View all →
          </button>
        </div>

        {docsLoading ? (
          <div className="hc-docs-empty">Loading documents…</div>
        ) : docsError ? (
          <div className="hc-docs-empty" role="alert">
            Unable to load documents: {docsError}
          </div>
        ) : recentDocs.length === 0 ? (
          <div className="hc-docs-empty">
            No documents in this workspace yet. Upload will be available in Phase 1.4.
          </div>
        ) : (
          <div className="hc-table-wrap">
            <table className="hc-ws-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Supplier</th>
                  <th>Type</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Status</th>
                  <th>Uploaded</th>
                </tr>
              </thead>
              <tbody>
                {recentDocs.map((doc) => (
                  <tr
                    key={doc.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() =>
                      onNavigate(`/workspace/documents/${encodeURIComponent(doc.id)}`)
                    }
                  >
                    <td className="hc-docs-id">{doc.document_ref}</td>
                    <td className="hc-ws-table__vendor">
                      {doc.supplier_name ?? doc.original_filename}
                    </td>
                    <td className="hc-ws-table__vendor">
                      {formatDocumentType(doc.document_type)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {formatPaiseINR(doc.grand_total_paise)}
                    </td>
                    <td>
                      <span className="hc-ws-status">
                        <span
                          className={`hc-ws-dot hc-ws-dot--${lifecycleStatusDot(
                            doc.lifecycle_status
                          )}`}
                        />
                        <span>{formatLifecycleStatus(doc.lifecycle_status)}</span>
                      </span>
                    </td>
                    <td className="hc-ws-table__time">
                      {new Date(doc.created_at).toLocaleDateString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="hc-dash-meta">
        <span>Live workspace counts · Empty database baseline</span>
      </div>
    </WorkspaceLayout>
  );
};
