import React, { useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { DocumentDetailResponse } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import {
  formatDocumentType,
  formatLifecycleStatus,
  formatPaiseINR,
  formatScaledQty,
  formatTaxRateBps,
  lifecycleStatusDot,
} from '../../lib/documents/helpers';

interface ReviewStudioPageProps {
  onNavigate: (path: string) => void;
  documentId?: string;
}

/**
 * Phase 1.4 read-only document detail view preparing the Review Studio route
 * (/workspace/documents/{document_id}). Editing, validation, and approval
 * actions are intentionally deferred to Phases 1.5–1.6.
 */
export const ReviewStudioPage: React.FC<ReviewStudioPageProps> = ({
  onNavigate,
  documentId,
}) => {
  const { handleUnauthorized } = useAuth();
  const [doc, setDoc] = useState<DocumentDetailResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(documentId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!documentId) {
      setDoc(null);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .getDocumentDetail(documentId)
      .then((res) => {
        if (!active) return;
        setDoc(res);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load document.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [documentId, handleUnauthorized]);

  return (
    <WorkspaceLayout
      activeNav="documents"
      breadcrumb={doc ? doc.document_ref : 'Document details'}
      breadcrumbGroup="Documents"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">{doc ? doc.document_ref : 'Review studio'}</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {doc && (
            <a
              href={apiClient.getDocumentContentUrl(doc.id)}
              target="_blank"
              rel="noreferrer"
              className="hc-rev-outline-btn"
              style={{ display: 'inline-flex', alignItems: 'center' }}
            >
              Open original file ↗
            </a>
          )}
          <button
            type="button"
            className="hc-rev-outline-btn"
            onClick={() => onNavigate('/workspace/documents')}
          >
            ← Back to documents
          </button>
        </div>
      </div>

      {!documentId ? (
        <section className="hc-ws-card hc-ws-card__pad" role="status">
          <h2 className="hc-ws-card__title">No document selected</h2>
          <p className="hc-dash-desc" style={{ marginTop: 8 }}>
            Select a document from the Documents list to inspect its extracted data. Full Review Studio editing will be enabled in Phase 1.5.
          </p>
        </section>
      ) : loading ? (
        <section className="hc-ws-card hc-ws-card__pad" role="status">
          <span className="hc-dash-desc">Loading document details…</span>
        </section>
      ) : error || !doc ? (
        <section className="hc-ws-card hc-ws-card__pad" role="alert">
          <h2 className="hc-ws-card__title">Document unavailable</h2>
          <p className="hc-dash-desc" style={{ marginTop: 8 }}>
            {error ?? 'The requested document could not be found.'}
          </p>
        </section>
      ) : (
        <>
          <div className="hc-upload-info-banner" role="status">
            Read-only preview (Phase 1.4). Editing, financial validation, and approval actions will be enabled in Phases 1.5–1.6.
            {doc.extraction_outcome === 'manual_entry_required' &&
              ' Automatic extraction was unavailable for this file — manual entry is required.'}
            {doc.failure_message && doc.lifecycle_status === 'failed' && ` ${doc.failure_message}`}
          </div>

          <section className="hc-ws-card hc-set-card">
            <div className="hc-set-card__head">
              <h2 className="hc-ws-card__title">Document metadata</h2>
            </div>
            <div className="hc-set-row">
              <div className="hc-set-row__label">Original filename</div>
              <div className="hc-set-locked">{doc.original_filename}</div>
            </div>
            <div className="hc-set-row">
              <div className="hc-set-row__label">Type</div>
              <div className="hc-set-locked">{formatDocumentType(doc.document_type)}</div>
            </div>
            <div className="hc-set-row">
              <div className="hc-set-row__label">Status</div>
              <div className="hc-ws-status">
                <span className={`hc-ws-dot hc-ws-dot--${lifecycleStatusDot(doc.lifecycle_status)}`} />
                <span>{formatLifecycleStatus(doc.lifecycle_status)}</span>
              </div>
            </div>
            <div className="hc-set-row">
              <div className="hc-set-row__label">Extraction source</div>
              <div className="hc-set-locked">
                {doc.extraction_source ?? 'none'} ({doc.extraction_outcome ?? 'pending'})
              </div>
            </div>
            <div className="hc-set-row">
              <div className="hc-set-row__label">Revision</div>
              <div className="hc-set-locked">{doc.current_revision}</div>
            </div>
          </section>

          {doc.revision && (
            <>
              <section className="hc-ws-card hc-set-card">
                <div className="hc-set-card__head">
                  <h2 className="hc-ws-card__title">Extracted header (Revision {doc.revision.revision_number})</h2>
                </div>
                <div className="hc-set-row">
                  <div className="hc-set-row__label">Supplier</div>
                  <div className="hc-set-locked">{doc.revision.supplier_name ?? '—'}</div>
                </div>
                <div className="hc-set-row">
                  <div className="hc-set-row__label">Supplier GSTIN</div>
                  <div className="hc-set-locked">{doc.revision.supplier_gstin ?? '—'}</div>
                </div>
                <div className="hc-set-row">
                  <div className="hc-set-row__label">Reference number</div>
                  <div className="hc-set-locked">{doc.revision.reference_number ?? '—'}</div>
                </div>
                <div className="hc-set-row">
                  <div className="hc-set-row__label">Document date</div>
                  <div className="hc-set-locked">{doc.revision.document_date ?? '—'}</div>
                </div>
                <div className="hc-set-row">
                  <div className="hc-set-row__label">Taxable amount</div>
                  <div className="hc-set-locked">{formatPaiseINR(doc.revision.taxable_amount_paise)}</div>
                </div>
                <div className="hc-set-row">
                  <div className="hc-set-row__label">CGST / SGST / IGST</div>
                  <div className="hc-set-locked">
                    {formatPaiseINR(doc.revision.cgst_paise)} /{' '}
                    {formatPaiseINR(doc.revision.sgst_paise)} /{' '}
                    {formatPaiseINR(doc.revision.igst_paise)}
                  </div>
                </div>
                <div className="hc-set-row">
                  <div className="hc-set-row__label">Grand total</div>
                  <div className="hc-set-locked" style={{ fontWeight: 500 }}>
                    {formatPaiseINR(doc.revision.grand_total_paise)}
                  </div>
                </div>
              </section>

              <section className="hc-ws-card">
                <div className="hc-ws-card__header">
                  <h2 className="hc-ws-card__title">
                    Extracted line items ({doc.revision.line_items.length})
                  </h2>
                </div>
                <div className="hc-table-wrap">
                  <table className="hc-ws-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Description</th>
                        <th style={{ textAlign: 'right' }}>Qty</th>
                        <th style={{ textAlign: 'right' }}>Unit price</th>
                        <th style={{ textAlign: 'right' }}>Tax rate</th>
                        <th style={{ textAlign: 'right' }}>Line total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {doc.revision.line_items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="hc-docs-empty">
                            No extracted line items.
                          </td>
                        </tr>
                      ) : (
                        doc.revision.line_items.map((item) => (
                          <tr key={item.id}>
                            <td>{item.line_position}</td>
                            <td>{item.description}</td>
                            <td style={{ textAlign: 'right' }}>{formatScaledQty(item.quantity_scaled)}</td>
                            <td style={{ textAlign: 'right' }}>{formatPaiseINR(item.unit_price_paise)}</td>
                            <td style={{ textAlign: 'right' }}>{formatTaxRateBps(item.tax_rate_bps)}</td>
                            <td style={{ textAlign: 'right' }}>{formatPaiseINR(item.line_total_paise)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </WorkspaceLayout>
  );
};
