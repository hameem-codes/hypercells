import React, { useCallback, useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ConfirmDialog } from '../shared/InteractiveUI';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type {
  ApprovalDetailResponse,
  ApprovalListItemResponse,
} from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import {
  approvalStatusDot,
  formatApprovalStatus,
  requiresWarningAck,
  validateReturnReason,
} from '../../lib/approvals/helpers';
import { formatDocumentType, formatPaiseINR } from '../../lib/documents/helpers';

interface ApprovalsPageProps {
  onNavigate: (path: string) => void;
}

type TabId = 'pending' | 'approved' | 'returned' | 'invalidated';

export const ApprovalsPage: React.FC<ApprovalsPageProps> = ({ onNavigate }) => {
  const { refreshSummary, handleUnauthorized } = useAuth();
  const [items, setItems] = useState<ApprovalListItemResponse[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('pending');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApprovalDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [ackChecked, setAckChecked] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'approve' | 'return' | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getApprovals({
        approval_status: tab,
        search: query,
      });
      setItems(res.items);
      setStatusCounts(res.status_counts);
      setSelectedId((prev) =>
        prev && res.items.some((i) => i.id === prev) ? prev : res.items[0]?.id ?? null
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load approvals.');
    } finally {
      setLoading(false);
    }
  }, [tab, query, handleUnauthorized]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setAckChecked(false);
    apiClient
      .getApprovalDetail(selectedId)
      .then((res) => {
        if (!active) return;
        setDetail(res);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : 'Unable to load approval details.',
        });
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, handleUnauthorized]);

  const handleApprove = async () => {
    if (!detail || actionBusy) return;
    const needsAck = requiresWarningAck(detail.warning_count);
    if (needsAck && !ackChecked) {
      setConfirmAction(null);
      setNotice({
        tone: 'error',
        text: 'Please acknowledge the active validation warnings before approving.',
      });
      return;
    }
    setActionBusy(true);
    setNotice(null);
    try {
      const updated = await apiClient.approveRequest(detail.id, {
        expected_revision_number: detail.revision_number,
        expected_validation_run_id: detail.validation_run_id,
        acknowledge_warnings: needsAck ? ackChecked : false,
        acknowledged_warning_codes: needsAck ? detail.warnings.map((w) => w.code) : [],
      });
      setConfirmAction(null);
      setDetail(updated);
      setNotice({
        tone: 'info',
        text: `${updated.document_ref} (Rev ${updated.revision_number}) approved for CSV export.`,
      });
      void refreshSummary();
      void loadList();
    } catch (err) {
      setConfirmAction(null);
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to approve request.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleReturn = async () => {
    if (!detail || actionBusy) return;
    const check = validateReturnReason(returnReason);
    if (!check.valid) {
      setNotice({ tone: 'error', text: check.error ?? 'Return reason required.' });
      return;
    }
    setActionBusy(true);
    setNotice(null);
    try {
      const updated = await apiClient.returnRequest(detail.id, {
        expected_revision_number: detail.revision_number,
        reason: returnReason.trim(),
      });
      setConfirmAction(null);
      setReturnReason('');
      setDetail(updated);
      setNotice({
        tone: 'info',
        text: `${updated.document_ref} returned for correction.`,
      });
      void refreshSummary();
      void loadList();
    } catch (err) {
      setConfirmAction(null);
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to return request.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const tabs: Array<{ id: TabId; label: string; count: number }> = [
    { id: 'pending', label: 'Pending', count: statusCounts.pending ?? 0 },
    { id: 'approved', label: 'Approved', count: statusCounts.approved ?? 0 },
    { id: 'returned', label: 'Returned', count: statusCounts.returned ?? 0 },
    { id: 'invalidated', label: 'Superseded', count: statusCounts.invalidated ?? 0 },
  ];

  return (
    <WorkspaceLayout
      activeNav="approvals"
      breadcrumb="Approvals"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Approvals</h1>
        </div>
      </div>

      <div className="hc-docs-tabs" role="tablist" aria-label="Approval status">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`hc-docs-tab ${tab === t.id ? 'hc-docs-tab--active' : ''}`}
            onClick={() => {
              setTab(t.id);
              setMobileView('list');
              setNotice(null);
            }}
          >
            <span>{t.label}</span>
            <span className="hc-docs-tab__count">{t.count}</span>
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={
            notice.tone === 'error' ? 'hc-upload-error-banner' : 'hc-upload-info-banner'
          }
          role={notice.tone === 'error' ? 'alert' : 'status'}
        >
          {notice.text}
        </div>
      )}

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          Unable to load approvals: {error}
        </div>
      )}

      <div
        className={`hc-appr-grid ${
          mobileView === 'detail' ? 'hc-appr-grid--detail' : 'hc-appr-grid--list'
        }`}
      >
        {/* Left Queue */}
        <section className="hc-ws-card hc-appr-list-panel" aria-label="Approval requests">
          <div className="hc-appr-list-head">
            <span className="hc-ws-card__title">{formatApprovalStatus(tab)} approvals</span>
            <span className="hc-appr-count">{items.length} requests</span>
          </div>

          <div className="hc-appr-search-wrap">
            <input
              type="search"
              className="hc-docs-search__input hc-appr-search"
              placeholder="Search approval requests..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search approval requests"
            />
          </div>

          <ul className="hc-appr-list">
            {loading ? (
              <li className="hc-appr-empty">Loading approvals…</li>
            ) : items.length === 0 ? (
              <li className="hc-appr-empty">No {tab} approval requests.</li>
            ) : (
              items.map((req) => (
                <li key={req.id}>
                  <button
                    type="button"
                    className={`hc-appr-item ${
                      selectedId === req.id ? 'hc-appr-item--active' : ''
                    }`}
                    onClick={() => {
                      setSelectedId(req.id);
                      setMobileView('detail');
                      setNotice(null);
                    }}
                  >
                    <div className="hc-appr-item__top">
                      <span className="hc-appr-item__id">{req.document_ref}</span>
                      <span className="hc-appr-item__amt">
                        {formatPaiseINR(req.grand_total_paise)}
                      </span>
                    </div>
                    <div className="hc-appr-item__vendor">
                      {req.supplier_name ?? req.original_filename}
                    </div>
                    <div className="hc-appr-item__meta">
                      Rev {req.revision_number} · {req.destination.toUpperCase()}
                      {!req.is_current_revision ? ' · Superseded' : ''}
                    </div>
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>

        {/* Right Detail Panel */}
        <section className="hc-ws-card hc-appr-detail" aria-label="Selected approval details">
          <button
            type="button"
            className="hc-appr-mobile-back"
            onClick={() => setMobileView('list')}
          >
            ← Back to approval requests
          </button>

          {detailLoading ? (
            <div className="hc-docs-empty">Loading approval details…</div>
          ) : !detail ? (
            <div className="hc-docs-empty">No approval request selected.</div>
          ) : (
            <>
              <div className="hc-appr-detail__head">
                <div>
                  <div className="hc-appr-title-row">
                    <h2 className="hc-appr-doc-id">{detail.document_ref}</h2>
                    <span className="hc-ws-status">
                      <span
                        className={`hc-ws-dot hc-ws-dot--${approvalStatusDot(
                          detail.approval_status
                        )}`}
                      />
                      <span>{formatApprovalStatus(detail.approval_status)}</span>
                    </span>
                  </div>
                  <div className="hc-appr-meta">
                    {detail.revision.supplier_name ?? 'Unknown supplier'} ·{' '}
                    {formatDocumentType(detail.document_type)} · Revision{' '}
                    {detail.revision_number}
                  </div>
                </div>

                <button
                  type="button"
                  className="hc-rev-outline-btn"
                  onClick={() =>
                    onNavigate(`/workspace/documents/${encodeURIComponent(detail.document_id)}`)
                  }
                >
                  Open review studio ↗
                </button>
              </div>

              {detail.invalidated_at && (
                <div className="hc-rev-warning">
                  <div>
                    <div className="hc-rev-warning__title">Authorization invalidated</div>
                    <div className="hc-rev-warning__sub">
                      {detail.invalidation_reason ?? 'A newer financial revision exists.'}
                    </div>
                  </div>
                </div>
              )}

              <div className="hc-appr-totals">
                <div>
                  <div className="hc-appr-label">Grand total</div>
                  <div className="hc-appr-grand">
                    {formatPaiseINR(detail.revision.grand_total_paise)}
                  </div>
                </div>
                <div>
                  <div className="hc-appr-label">Taxable amount</div>
                  <div className="hc-appr-val">
                    {formatPaiseINR(detail.revision.taxable_amount_paise)}
                  </div>
                </div>
                <div>
                  <div className="hc-appr-label">Destination</div>
                  <div className="hc-appr-val">{detail.destination.toUpperCase()} export</div>
                </div>
              </div>

              <div className="hc-appr-section">
                <h3 className="hc-appr-section__title">Authorization details</h3>
                <div className="hc-appr-auth-grid">
                  <div>
                    <div className="hc-appr-label">Requested by</div>
                    <div className="hc-appr-auth-val">
                      {detail.requested_by_name ?? '—'}
                    </div>
                  </div>
                  <div>
                    <div className="hc-appr-label">Requested at</div>
                    <div className="hc-appr-auth-val">
                      {new Date(detail.requested_at).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <div className="hc-appr-label">Ruleset version</div>
                    <div className="hc-appr-auth-val">
                      {detail.ruleset_version ?? '—'}
                    </div>
                  </div>
                  <div>
                    <div className="hc-appr-label">Export authorization</div>
                    <div className="hc-appr-auth-val">
                      {detail.is_export_authorized
                        ? 'Authorized for CSV export'
                        : 'Not authorized'}
                    </div>
                  </div>
                </div>
                {detail.is_export_authorized && (
                  <div style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      className="hc-ws-primary-btn"
                      disabled={actionBusy}
                      onClick={async () => {
                        setActionBusy(true);
                        setError(null);
                        setNotice(null);
                        try {
                          const res = await apiClient.createExport({
                            destination: 'csv',
                            documents: [
                              {
                                document_id: detail.document_id,
                                expected_revision_number: detail.revision_number,
                              },
                            ],
                          });
                          setNotice({
                            tone: 'info',
                            text:
                              res.reused_count > 0
                                ? `Existing CSV export reused (Batch ${res.export_batch_id.slice(0, 8)}).`
                                : `CSV export generated (${res.artifacts.length} artifacts).`,
                          });
                          await Promise.all([loadList(), refreshSummary()]);
                        } catch (err) {
                          if (err instanceof ApiClientError && err.status === 401) {
                            handleUnauthorized();
                            return;
                          }
                          setError(err instanceof Error ? err.message : 'Unable to generate export.');
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                    >
                      {actionBusy ? 'Exporting…' : 'Export CSV →'}
                    </button>
                  </div>
                )}
              </div>

              {detail.decision_reason && (
                <div className="hc-appr-section">
                  <h3 className="hc-appr-section__title">Return reason</h3>
                  <p className="hc-dash-desc">{detail.decision_reason}</p>
                </div>
              )}

              {detail.warnings.length > 0 && (
                <div className="hc-appr-section">
                  <div className="hc-rev-warning">
                    <div>
                      <div className="hc-rev-warning__title">
                        {detail.warnings.length} validation warning(s)
                      </div>
                      {detail.warnings.map((w) => (
                        <div key={w.code} className="hc-rev-warning__sub">
                          {w.code}: {w.message}
                        </div>
                      ))}
                      {detail.can_approve && (
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            marginTop: 8,
                            fontSize: 12.5,
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={ackChecked}
                            onChange={(e) => setAckChecked(e.target.checked)}
                          />
                          <span>I acknowledge these non-blocking warnings for CSV approval.</span>
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {detail.can_approve && (
                <div className="hc-appr-footer">
                  <span className="hc-appr-req-time">
                    Approval applies strictly to Rev {detail.revision_number} ·{' '}
                    {detail.destination.toUpperCase()}
                  </span>
                  <div className="hc-appr-actions">
                    <button
                      type="button"
                      className="hc-rev-outline-btn"
                      disabled={actionBusy}
                      onClick={() => {
                        setReturnReason('');
                        setConfirmAction('return');
                      }}
                    >
                      Return for review
                    </button>
                    <button
                      type="button"
                      className="hc-ws-primary-btn"
                      disabled={
                        actionBusy ||
                        (requiresWarningAck(detail.warning_count) && !ackChecked)
                      }
                      onClick={() => setConfirmAction('approve')}
                    >
                      Approve document →
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmAction === 'approve' && Boolean(detail)}
        title={`Approve ${detail?.document_ref ?? ''}?`}
        description={`Authorize Revision ${detail?.revision_number ?? ''} for CSV export.`}
        confirmLabel={actionBusy ? 'Approving…' : 'Confirm approval'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void handleApprove()}
      />

      <ConfirmDialog
        open={confirmAction === 'return' && Boolean(detail)}
        title={`Return ${detail?.document_ref ?? ''} for correction`}
        description="Provide a clear reason so the reviewer knows what to fix."
        confirmLabel={actionBusy ? 'Returning…' : 'Return document'}
        tone="danger"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void handleReturn()}
      >
        <label className="hc-rev-field">
          <span>Reason for return</span>
          <textarea
            className="hc-rev-input"
            rows={3}
            style={{ height: 'auto', padding: '8px 10px', resize: 'vertical' }}
            placeholder="Describe the discrepancy or missing detail..."
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
          />
        </label>
      </ConfirmDialog>
    </WorkspaceLayout>
  );
};
