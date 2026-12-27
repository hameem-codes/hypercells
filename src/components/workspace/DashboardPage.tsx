import React from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';

interface DashboardPageProps {
  onNavigate: (path: string) => void;
}

const RECENT_DOCS = [
  {
    id: 'INV-2026-001',
    vendor: 'ABC Enterprises',
    amount: '₹11,800',
    status: 'Needs review',
    dot: 'amber',
    updated: '2 min ago',
  },
  {
    id: 'INV-2026-002',
    vendor: 'Sharma Traders',
    amount: '₹24,500',
    status: 'Posted (Tally)',
    dot: 'green',
    updated: '15 min ago',
  },
  {
    id: 'INV-2026-003',
    vendor: 'Metro Supplies',
    amount: '₹8,200',
    status: 'Awaiting approval',
    dot: 'neutral',
    updated: '24 min ago',
  },
  {
    id: 'REC-2026-004',
    vendor: 'Office Mart',
    amount: '₹1,450',
    status: 'Exported (CSV)',
    dot: 'blue',
    updated: '42 min ago',
  },
  {
    id: 'INV-2026-005',
    vendor: 'Global Distributors',
    amount: '₹36,000',
    status: 'Reconciliation',
    dot: 'red',
    updated: '1 hr ago',
  },
];

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  return (
    <WorkspaceLayout
      activeNav="dashboard"
      breadcrumb="Dashboard"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Dashboard</h1>
          <p className="hc-dash-desc">
            Monitor document processing and accounting deliveries.
          </p>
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

      {/* Single unified 4-column metrics container (2x2 on mobile) */}
      <section className="hc-dash-metrics" aria-label="Workspace metrics">
        <button
          type="button"
          className="hc-dash-metric hc-dash-metric--btn"
          onClick={() => onNavigate('/workspace/documents')}
        >
          <span className="hc-dash-metric__label">Total documents</span>
          <span className="hc-dash-metric__value">128</span>
          <span className="hc-dash-metric__sub">This month</span>
        </button>
        <button
          type="button"
          className="hc-dash-metric hc-dash-metric--btn"
          onClick={() => onNavigate('/workspace/documents')}
        >
          <span className="hc-dash-metric__label">Needs review</span>
          <span className="hc-dash-metric__value hc-dash-metric__value--amber">
            12
          </span>
          <span className="hc-dash-metric__sub">Action required</span>
        </button>
        <button
          type="button"
          className="hc-dash-metric hc-dash-metric--btn"
          onClick={() => onNavigate('/workspace/approvals')}
        >
          <span className="hc-dash-metric__label">Awaiting approval</span>
          <span className="hc-dash-metric__value">8</span>
          <span className="hc-dash-metric__sub">Ready for approval</span>
        </button>
        <button
          type="button"
          className="hc-dash-metric hc-dash-metric--btn"
          onClick={() => onNavigate('/workspace/deliveries')}
        >
          <span className="hc-dash-metric__label">Posted to Tally</span>
          <span className="hc-dash-metric__value">96</span>
          <span className="hc-dash-metric__sub">Verified deliveries</span>
        </button>
      </section>

      {/* Needs attention */}
      <section className="hc-ws-card hc-ws-card__pad" aria-labelledby="dash-attention-title">
        <h2 id="dash-attention-title" className="hc-ws-card__title">
          Needs attention
        </h2>
        <ul className="hc-attention-list">
          <li className="hc-attention-row">
            <span className="hc-attention-row__left">
              <span className="hc-ws-dot hc-ws-dot--amber" />
              <span>12 documents have unresolved validation flags</span>
            </span>
            <button
              type="button"
              className="hc-ws-action-link"
              onClick={() => onNavigate('/workspace/documents')}
            >
              Review documents →
            </button>
          </li>
          <li className="hc-attention-row">
            <span className="hc-attention-row__left">
              <span className="hc-ws-dot hc-ws-dot--neutral" />
              <span>8 documents are awaiting human approval</span>
            </span>
            <button
              type="button"
              className="hc-ws-action-link"
              onClick={() => onNavigate('/workspace/approvals')}
            >
              Open approvals →
            </button>
          </li>
          <li className="hc-attention-row">
            <span className="hc-attention-row__left">
              <span className="hc-ws-dot hc-ws-dot--red" />
              <span>2 deliveries require reconciliation</span>
            </span>
            <button
              type="button"
              className="hc-ws-action-link"
              onClick={() => onNavigate('/workspace/deliveries')}
            >
              Resolve deliveries →
            </button>
          </li>
        </ul>
      </section>

      {/* Recent documents: Desktop Table + Purpose-Built Mobile Record List */}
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

        <div className="hc-table-wrap hc-desktop-table">
          <table className="hc-ws-table">
            <thead>
              <tr>
                <th>Document</th>
                <th>Vendor</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {RECENT_DOCS.map((doc) => (
                <tr
                  key={doc.id}
                  onClick={() => onNavigate('/workspace/documents/review')}
                  style={{ cursor: 'pointer' }}
                >
                  <td>{doc.id}</td>
                  <td className="hc-ws-table__vendor">{doc.vendor}</td>
                  <td>{doc.amount}</td>
                  <td>
                    <span className="hc-ws-status">
                      <span className={`hc-ws-dot hc-ws-dot--${doc.dot}`} />
                      <span>{doc.status}</span>
                    </span>
                  </td>
                  <td className="hc-ws-table__time">{doc.updated}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="hc-mobile-records" aria-label="Recent documents list">
          {RECENT_DOCS.map((doc) => (
            <li key={doc.id}>
              <button
                type="button"
                className="hc-mrec"
                onClick={() => onNavigate('/workspace/documents/review')}
              >
                <div className="hc-mrec__row">
                  <span className="hc-mrec__id">{doc.id}</span>
                  <span className="hc-mrec__amt">{doc.amount}</span>
                </div>
                <div className="hc-mrec__row hc-mrec__row--sub">
                  <span className="hc-mrec__muted">{doc.vendor}</span>
                  <span className="hc-ws-status hc-mrec__status">
                    <span className={`hc-ws-dot hc-ws-dot--${doc.dot}`} />
                    <span>{doc.status}</span>
                  </span>
                </div>
                <div className="hc-mrec__foot">{doc.updated}</div>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="hc-dash-meta">
        <span>Hypercells v3.0 (Illustrative preview)</span>
        <span>Last refreshed just now</span>
      </div>
    </WorkspaceLayout>
  );
};
