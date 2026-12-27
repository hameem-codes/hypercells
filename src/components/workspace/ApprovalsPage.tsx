import React, { useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ActivityTimeline, ConfirmDialog, PipelineStepper } from '../shared/InteractiveUI';

interface ApprovalsPageProps {
  onNavigate: (path: string) => void;
}

interface ApprovalRequest {
  id: string;
  vendor: string;
  destination: string;
  destFull: string;
  type: string;
  revision: string;
  total: string;
  taxable: string;
  gst: string;
  time: string;
  reviewedBy: string;
  status: 'Pending' | 'Approved' | 'Returned';
}

const REQUESTS: ApprovalRequest[] = [
  {
    id: 'INV-2026-003',
    vendor: 'Metro Supplies',
    destination: 'Tally',
    destFull: 'Tally · Purchase voucher',
    type: 'Purchase invoice',
    revision: 'Revision 2',
    total: '₹8,200.00',
    taxable: '₹7,000.00',
    gst: '₹1,200.00',
    time: '24 min ago',
    reviewedBy: 'Pragya Pandey',
    status: 'Pending',
  },
  {
    id: 'INV-2026-012',
    vendor: 'Sharma Traders',
    destination: 'Tally',
    destFull: 'Tally · Purchase voucher',
    type: 'Purchase invoice',
    revision: 'Revision 1',
    total: '₹24,500.00',
    taxable: '₹20,762.71',
    gst: '₹3,737.29',
    time: '18 min ago',
    reviewedBy: 'Pragya Pandey',
    status: 'Pending',
  },
  {
    id: 'REC-2026-014',
    vendor: 'Office Mart',
    destination: 'CSV',
    destFull: 'CSV · Structured export',
    type: 'Expense receipt',
    revision: 'Revision 1',
    total: '₹1,450.00',
    taxable: '₹1,228.81',
    gst: '₹221.19',
    time: '15 min ago',
    reviewedBy: 'Aarav Nair',
    status: 'Pending',
  },
  {
    id: 'INV-2026-015',
    vendor: 'Tech Solutions',
    destination: 'Tally',
    destFull: 'Tally · Purchase voucher',
    type: 'Purchase invoice',
    revision: 'Revision 1',
    total: '₹18,900.00',
    taxable: '₹16,016.95',
    gst: '₹2,883.05',
    time: '12 min ago',
    reviewedBy: 'Pragya Pandey',
    status: 'Pending',
  },
  {
    id: 'INV-2026-017',
    vendor: 'Kumar Industries',
    destination: 'Tally',
    destFull: 'Tally · Purchase voucher',
    type: 'Purchase invoice',
    revision: 'Revision 1',
    total: '₹12,600.00',
    taxable: '₹10,677.97',
    gst: '₹1,922.03',
    time: '8 min ago',
    reviewedBy: 'Aarav Nair',
    status: 'Pending',
  },
  {
    id: 'REC-2026-018',
    vendor: 'City Stationery',
    destination: 'CSV',
    destFull: 'CSV · Structured export',
    type: 'Expense receipt',
    revision: 'Revision 1',
    total: '₹780.00',
    taxable: '₹661.02',
    gst: '₹118.98',
    time: '6 min ago',
    reviewedBy: 'Pragya Pandey',
    status: 'Pending',
  },
];

const VALIDATIONS = [
  'Invoice arithmetic',
  'GST consistency',
  'Duplicate invoice check',
  'Accounting mappings',
];

export const ApprovalsPage: React.FC<ApprovalsPageProps> = ({ onNavigate }) => {
  const [tab, setTab] = useState<'Pending' | 'Approved' | 'Returned'>('Pending');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('INV-2026-003');
  const [confirmAction, setConfirmAction] = useState<'approve' | 'return' | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');
  const [notice, setNotice] = useState<string | null>(null);

  const visible = useMemo(() => {
    return REQUESTS.filter((r) => {
      if (tab !== 'Pending') return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          r.id.toLowerCase().includes(q) ||
          r.vendor.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tab, query]);

  const current =
    REQUESTS.find((r) => r.id === selectedId) ?? REQUESTS[0];

  return (
    <WorkspaceLayout
      activeNav="approvals"
      breadcrumb="Approvals"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Approvals</h1>
          <p className="hc-dash-desc">
            Review and authorize financial documents before delivery.
          </p>
        </div>
        <button
          type="button"
          className="hc-rev-outline-btn"
          onClick={() =>
            setNotice('Approval history API is not connected in this preview.')
          }
        >
          Approval history ↗
        </button>
      </div>

      {/* Tabs */}
      <div className="hc-docs-tabs" role="tablist" aria-label="Approval status">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'Pending'}
          className={`hc-docs-tab ${tab === 'Pending' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => {
            setTab('Pending');
            setMobileView('list');
          }}
        >
          <span>Pending</span>
          <span className="hc-docs-tab__count">8</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'Approved'}
          className={`hc-docs-tab ${tab === 'Approved' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => {
            setTab('Approved');
            setMobileView('list');
          }}
        >
          <span>Approved</span>
          <span className="hc-docs-tab__count">96</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'Returned'}
          className={`hc-docs-tab ${tab === 'Returned' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => {
            setTab('Returned');
            setMobileView('list');
          }}
        >
          <span>Returned</span>
          <span className="hc-docs-tab__count">4</span>
        </button>
      </div>

      {notice && (
        <div className="hc-upload-info-banner" role="status">
          {notice}
        </div>
      )}

      {/* Two-Column Approval Interface (Desktop) / List-to-Detail Flow (Mobile & Tablet) */}
      <div
        className={`hc-appr-grid ${
          mobileView === 'detail' ? 'hc-appr-grid--detail' : 'hc-appr-grid--list'
        }`}
      >
        {/* Left List */}
        <section className="hc-ws-card hc-appr-list-panel" aria-label="Pending approval requests">
          <div className="hc-appr-list-head">
            <span className="hc-ws-card__title">Pending approvals</span>
            <span className="hc-appr-count">8 requests</span>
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

          <div className="hc-appr-filters">
            <span>Oldest first ⌄</span>
            <span>All destinations ⌄</span>
          </div>

          <ul className="hc-appr-list">
            {visible.length === 0 ? (
              <li className="hc-appr-empty">
                No {tab.toLowerCase()} approval requests in preview.
              </li>
            ) : (
              visible.map((req) => (
                <li key={req.id}>
                  <button
                    type="button"
                    className={`hc-appr-item ${
                      current.id === req.id ? 'hc-appr-item--active' : ''
                    }`}
                    onClick={() => {
                      setSelectedId(req.id);
                      setMobileView('detail');
                      setNotice(null);
                    }}
                  >
                    <div className="hc-appr-item__top">
                      <span className="hc-appr-item__id">{req.id}</span>
                      <span className="hc-appr-item__amt">{req.total}</span>
                    </div>
                    <div className="hc-appr-item__vendor">{req.vendor}</div>
                    <div className="hc-appr-item__meta">
                      {req.destination} · {req.time}
                      <span className="hc-appr-item__chev" aria-hidden="true">›</span>
                    </div>
                  </button>
                </li>
              ))
            )}
          </ul>

          <div className="hc-appr-list-foot">
            Showing {visible.length} of 8 requests
          </div>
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

          <div className="hc-appr-detail__head">
            <div>
              <div className="hc-appr-eyebrow">APPROVAL REQUEST</div>
              <div className="hc-appr-title-row">
                <h2 className="hc-appr-doc-id">{current.id}</h2>
                <span className="hc-ws-status">
                  <span className="hc-ws-dot hc-ws-dot--amber" />
                  <span>Awaiting approval</span>
                </span>
              </div>
              <div className="hc-appr-meta">
                {current.vendor} · {current.type} · {current.revision}
              </div>
            </div>

            <button
              type="button"
              className="hc-rev-outline-btn"
              onClick={() => onNavigate('/workspace/documents/review')}
            >
              View document ↗
            </button>
          </div>

          <div className="hc-appr-totals">
            <div>
              <div className="hc-appr-label">Grand total</div>
              <div className="hc-appr-grand">{current.total}</div>
            </div>
            <div>
              <div className="hc-appr-label">Taxable amount</div>
              <div className="hc-appr-val">{current.taxable}</div>
            </div>
            <div>
              <div className="hc-appr-label">Total GST</div>
              <div className="hc-appr-val">{current.gst}</div>
            </div>
          </div>

          <div className="hc-appr-section">
            <h3 className="hc-appr-section__title" style={{ marginBottom: 10 }}>
              Workflow stage
            </h3>
            <PipelineStepper
              ariaLabel="Document approval pipeline"
              steps={[
                { label: 'Extracted', state: 'done' },
                { label: 'Validated', state: 'done' },
                { label: 'Reviewed', state: 'done' },
                { label: 'Awaiting approval', state: 'current' },
                { label: 'Authorized', state: 'pending' },
                { label: 'Delivered', state: 'pending' },
              ]}
            />
          </div>

          <div className="hc-appr-section">
            <h3 className="hc-appr-section__title">Authorization details</h3>
            <div className="hc-appr-auth-grid">
              <div>
                <div className="hc-appr-label">Accounting company</div>
                <div className="hc-appr-auth-val">ABC Enterprises</div>
              </div>
              <div>
                <div className="hc-appr-label">Delivery destination</div>
                <div className="hc-appr-auth-val">{current.destFull}</div>
              </div>
              <div>
                <div className="hc-appr-label">Reviewed by</div>
                <div className="hc-appr-auth-val">{current.reviewedBy}</div>
              </div>
              <div>
                <div className="hc-appr-label">Document revision</div>
                <div className="hc-appr-auth-val">
                  {current.revision} · Locked for approval
                </div>
              </div>
            </div>
          </div>

          <div className="hc-appr-section">
            <div className="hc-appr-val-head">
              <h3 className="hc-appr-section__title">Validation summary</h3>
              <span className="hc-appr-all-passed">
                All required checks passed
              </span>
            </div>
            <ul className="hc-appr-val-list">
              {VALIDATIONS.map((label) => (
                <li key={label} className="hc-appr-val-row">
                  <span className="hc-ws-status">
                    <span className="hc-ws-dot hc-ws-dot--green" />
                    <span>{label}</span>
                  </span>
                  <span className="hc-appr-passed">Passed</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="hc-appr-notice">
            <div className="hc-appr-notice__title">
              Approval applies only to this revision and destination.
            </div>
            <div className="hc-appr-notice__sub">
              Delivery will be tracked separately after authorization.
            </div>
          </div>

          <div className="hc-appr-section">
            <h3 className="hc-appr-section__title" style={{ marginBottom: 10 }}>
              Approval activity
            </h3>
            <ActivityTimeline
              ariaLabel="Approval request history"
              events={[
                {
                  id: 'req',
                  title: 'Approval requested',
                  meta: `Submitted by ${current.reviewedBy} · ${current.revision}`,
                  timestamp: current.time,
                  tone: 'amber',
                },
                {
                  id: 'val',
                  title: 'Required validation checks passed',
                  meta: 'Arithmetic, GST, duplicate check, and mappings',
                  timestamp: 'Prior to submission',
                  tone: 'green',
                },
              ]}
            />
          </div>

          <div className="hc-appr-footer">
            <div className="hc-appr-req-time">Requested {current.time}</div>
            <div className="hc-appr-actions">
              <button
                type="button"
                className="hc-rev-outline-btn"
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
                onClick={() => setConfirmAction('approve')}
              >
                Approve document →
              </button>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmAction === 'approve'}
        title={`Authorize ${current.id}?`}
        description={`This approves ${current.revision} for delivery to ${current.destFull}. Delivery is tracked separately after authorization.`}
        confirmLabel="Confirm approval"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null);
          setNotice(
            'Approval backend is not connected in this preview. No financial authorization was recorded.'
          );
        }}
      />

      <ConfirmDialog
        open={confirmAction === 'return'}
        title={`Return ${current.id} for review`}
        description="Provide a reason so the reviewer knows what must be corrected before resubmission."
        confirmLabel="Return document"
        tone="danger"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null);
          setNotice(
            returnReason.trim()
              ? 'Return-for-review backend is not connected in this preview.'
              : 'Please enter a reason before returning a document in production.'
          );
        }}
      >
        <label className="hc-rev-field">
          <span>Reason for return</span>
          <textarea
            className="hc-rev-input"
            rows={3}
            style={{ height: 'auto', padding: '8px 10px', resize: 'vertical' }}
            placeholder="Describe the discrepancy or missing mapping..."
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
          />
        </label>
      </ConfirmDialog>
    </WorkspaceLayout>
  );
};
