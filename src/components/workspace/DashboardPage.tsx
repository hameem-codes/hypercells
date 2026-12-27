import React from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import {
  DocumentProcessingChart,
  DocumentStatusChart,
  KpiSparkline,
} from './DashboardCharts';
import { DASHBOARD_PREVIEW_DATA } from './dashboardData';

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

      {/* Four enhanced KPI cards with subtle icons and data-backed sparklines */}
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
              <span className="hc-dash-kpi__value">{DASHBOARD_PREVIEW_DATA.kpis.totalDocuments.value}</span>
              <span className="hc-dash-kpi__sub">{DASHBOARD_PREVIEW_DATA.kpis.totalDocuments.subtitle}</span>
            </div>
          </div>
          <KpiSparkline
            values={DASHBOARD_PREVIEW_DATA.kpis.totalDocuments.sparkline}
            tone="green"
            label="Total documents"
          />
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
                {DASHBOARD_PREVIEW_DATA.kpis.needsReview.value}
              </span>
              <span className="hc-dash-kpi__sub">{DASHBOARD_PREVIEW_DATA.kpis.needsReview.subtitle}</span>
            </div>
          </div>
          <KpiSparkline
            values={DASHBOARD_PREVIEW_DATA.kpis.needsReview.sparkline}
            tone="amber"
            label="Needs review"
          />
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
              <span className="hc-dash-kpi__value">{DASHBOARD_PREVIEW_DATA.kpis.awaitingApproval.value}</span>
              <span className="hc-dash-kpi__sub">{DASHBOARD_PREVIEW_DATA.kpis.awaitingApproval.subtitle}</span>
            </div>
          </div>
          <KpiSparkline
            values={DASHBOARD_PREVIEW_DATA.kpis.awaitingApproval.sparkline}
            tone="green"
            label="Awaiting approval"
          />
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
              <span className="hc-dash-kpi__label">Posted to Tally</span>
              <span className="hc-dash-kpi__value">{DASHBOARD_PREVIEW_DATA.kpis.postedToTally.value}</span>
              <span className="hc-dash-kpi__sub">{DASHBOARD_PREVIEW_DATA.kpis.postedToTally.subtitle}</span>
            </div>
          </div>
          <KpiSparkline
            values={DASHBOARD_PREVIEW_DATA.kpis.postedToTally.sparkline}
            tone="green"
            label="Posted to Tally"
          />
        </button>
      </section>

      {/* Data visualization row: Document processing (60%) & Document status (40%) */}
      <div className="hc-dash-charts-row">
        <DocumentProcessingChart
          cohorts={DASHBOARD_PREVIEW_DATA.dailyCohorts}
          periodLabel={DASHBOARD_PREVIEW_DATA.periodLabel}
        />
        <DocumentStatusChart segments={DASHBOARD_PREVIEW_DATA.statusBreakdown} />
      </div>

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
