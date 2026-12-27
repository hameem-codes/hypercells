import React, { useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { FilterSheet } from './FilterSheet';
import {
  ActivityTimeline,
  DetailDrawer,
  MiniBarChart,
  SegmentedBar,
} from '../shared/InteractiveUI';

interface DeliveriesPageProps {
  onNavigate: (path: string) => void;
}

interface DeliveryRow {
  id: string;
  vendor: string;
  destination: 'Tally' | 'CSV';
  amount: string;
  status: 'Reconciliation required' | 'Pending' | 'Posted' | 'Exported' | 'Failed';
  dot: 'amber' | 'neutral' | 'green' | 'blue' | 'red';
  reference: string;
  lastAttempt: string;
  action: string;
  group: 'pending' | 'delivered' | 'failed' | 'reconciliation';
}

const DELIVERIES: DeliveryRow[] = [
  {
    id: 'INV-2026-005',
    vendor: 'Global Distributors',
    destination: 'Tally',
    amount: '₹36,000.00',
    status: 'Reconciliation required',
    dot: 'amber',
    reference: 'Unconfirmed',
    lastAttempt: '2 min ago',
    action: 'Reconcile',
    group: 'reconciliation',
  },
  {
    id: 'INV-2026-003',
    vendor: 'Metro Supplies',
    destination: 'Tally',
    amount: '₹8,200.00',
    status: 'Pending',
    dot: 'neutral',
    reference: '—',
    lastAttempt: '—',
    action: 'View details',
    group: 'pending',
  },
  {
    id: 'INV-2026-002',
    vendor: 'Sharma Traders',
    destination: 'Tally',
    amount: '₹24,500.00',
    status: 'Posted',
    dot: 'green',
    reference: 'PUR-2026-084',
    lastAttempt: '15 min ago',
    action: 'View details',
    group: 'delivered',
  },
  {
    id: 'REC-2026-004',
    vendor: 'Office Mart',
    destination: 'CSV',
    amount: '₹1,450.00',
    status: 'Exported',
    dot: 'blue',
    reference: 'EXP-2026-021',
    lastAttempt: '42 min ago',
    action: 'Download',
    group: 'delivered',
  },
  {
    id: 'INV-2026-019',
    vendor: 'City Electronics',
    destination: 'Tally',
    amount: '₹15,600.00',
    status: 'Failed',
    dot: 'red',
    reference: '—',
    lastAttempt: '1 hr ago',
    action: 'View error',
    group: 'failed',
  },
  {
    id: 'INV-2026-008',
    vendor: 'Kumar Industries',
    destination: 'Tally',
    amount: '₹12,600.00',
    status: 'Posted',
    dot: 'green',
    reference: 'PUR-2026-081',
    lastAttempt: '3 hrs ago',
    action: 'View details',
    group: 'delivered',
  },
  {
    id: 'INV-2026-020',
    vendor: 'National Supplies',
    destination: 'Tally',
    amount: '₹9,400.00',
    status: 'Reconciliation required',
    dot: 'amber',
    reference: 'Unconfirmed',
    lastAttempt: '3 hrs ago',
    action: 'Reconcile',
    group: 'reconciliation',
  },
];

const TABS = [
  { id: 'all', label: 'All deliveries', count: 102 },
  { id: 'pending', label: 'Pending', count: 3 },
  { id: 'delivered', label: 'Delivered', count: 96 },
  { id: 'failed', label: 'Failed', count: 1 },
  { id: 'reconciliation', label: 'Reconciliation required', count: 2 },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const DeliveriesPage: React.FC<DeliveriesPageProps> = ({
  onNavigate,
}) => {
  const [tab, setTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');
  const [destFilter, setDestFilter] = useState('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryRow | null>(null);

  const filtered = useMemo(() => {
    return DELIVERIES.filter((d) => {
      if (tab !== 'all' && d.group !== tab) return false;
      if (destFilter !== 'all' && d.destination !== destFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          d.id.toLowerCase().includes(q) ||
          d.vendor.toLowerCase().includes(q) ||
          d.reference.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tab, query, destFilter]);

  const filterControls = (
    <>
      <select
        className="hc-docs-select"
        value={destFilter}
        onChange={(e) => setDestFilter(e.target.value)}
        aria-label="Destination"
      >
        <option value="all">Destination</option>
        <option value="Tally">Tally</option>
        <option value="CSV">CSV</option>
      </select>
      <select className="hc-docs-select" aria-label="Date range" defaultValue="all">
        <option value="all">Date range</option>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
      </select>
    </>
  );

  return (
    <WorkspaceLayout
      activeNav="deliveries"
      breadcrumb="Deliveries"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Deliveries</h1>
          <p className="hc-dash-desc">
            Track accounting deliveries, resolve exceptions and verify posting
            outcomes.
          </p>
        </div>
        <button
          type="button"
          className="hc-rev-outline-btn"
          onClick={() =>
            setNotice('Export report API is not connected in this preview.')
          }
        >
          ↓ Export report
        </button>
      </div>

      {/* Connection Container */}
      <section className="hc-del-conn" aria-label="Accounting connections">
        <div className="hc-del-conn__item">
          <div className="hc-ws-status">
            <span className="hc-ws-dot hc-ws-dot--neutral" />
            <span className="hc-del-conn__title">
              Tally status unavailable (preview)
            </span>
          </div>
          <div className="hc-del-conn__sub">ABC Enterprises</div>
        </div>
        <div className="hc-del-conn__item">
          <div className="hc-ws-status">
            <span className="hc-ws-dot hc-ws-dot--green" />
            <span className="hc-del-conn__title">CSV export available</span>
          </div>
          <div className="hc-del-conn__sub">Invoices and expense receipts</div>
        </div>
        <button
          type="button"
          className="hc-ws-action-link"
          onClick={() => onNavigate('/workspace/integrations')}
        >
          Manage integrations ↗
        </button>
      </section>

      {/* Reconciliation Warning */}
      <div className="hc-rev-warning" role="status">
        <div>
          <div className="hc-rev-warning__title">
            2 deliveries require reconciliation
          </div>
          <div className="hc-rev-warning__sub">
            Verify their destination records before attempting another delivery.
          </div>
        </div>
        <button
          type="button"
          className="hc-ws-action-link"
          onClick={() => setTab('reconciliation')}
        >
          Review exceptions →
        </button>
      </div>

      {notice && (
        <div className="hc-upload-info-banner" role="status">
          {notice}
        </div>
      )}

      {/* Delivery Activity & Status Distribution (Illustrative Preview) */}
      <div className="hc-mini-charts-row">
        <section className="hc-chart-card" aria-label="Delivery activity chart">
          <div className="hc-chart-card__head">
            <h2 className="hc-chart-card__title">
              Delivery activity <span className="hc-chart-card__sub">(preview, last 7 days)</span>
            </h2>
          </div>
          <MiniBarChart
            ariaLabel="Stacked bar chart of illustrative daily delivery attempts"
            series={[
              { key: 'delivered', label: 'Delivered', color: '#38634E' },
              { key: 'reconcile', label: 'Reconcile', color: '#C7A15B' },
              { key: 'failed', label: 'Failed', color: '#B45D5D' },
            ]}
            data={[
              { label: 'Dec 20', values: { delivered: 12, reconcile: 0, failed: 0 } },
              { label: 'Dec 21', values: { delivered: 15, reconcile: 1, failed: 0 } },
              { label: 'Dec 22', values: { delivered: 11, reconcile: 0, failed: 1 } },
              { label: 'Dec 23', values: { delivered: 14, reconcile: 0, failed: 0 } },
              { label: 'Dec 24', values: { delivered: 16, reconcile: 0, failed: 0 } },
              { label: 'Dec 25', values: { delivered: 13, reconcile: 0, failed: 0 } },
              { label: 'Dec 26', values: { delivered: 15, reconcile: 1, failed: 0 } },
            ]}
          />
        </section>

        <section className="hc-chart-card" aria-label="Delivery status distribution">
          <div className="hc-chart-card__head">
            <h2 className="hc-chart-card__title">
              Status distribution <span className="hc-chart-card__sub">(102 deliveries)</span>
            </h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, justifyContent: 'center', flex: 1 }}>
            <SegmentedBar
              height={12}
              ariaLabel="Delivery status distribution: 96 delivered, 3 pending, 2 reconciliation required, 1 failed"
              items={[
                { key: 'delivered', label: 'Delivered', value: 96, color: '#38634E' },
                { key: 'pending', label: 'Pending', value: 3, color: '#A3ADA5' },
                { key: 'reconciliation', label: 'Reconciliation required', value: 2, color: '#C7A15B' },
                { key: 'failed', label: 'Failed', value: 1, color: '#B45D5D' },
              ]}
            />
            <p style={{ margin: 0, fontSize: 12, color: '#626b65', lineHeight: 1.5 }}>
              Uncertain Tally outcomes must be reconciled before retrying to prevent duplicate vouchers.
            </p>
          </div>
        </section>
      </div>

      {/* Tabs */}
      <div className="hc-docs-tabs" role="tablist" aria-label="Delivery status">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`hc-docs-tab ${tab === t.id ? 'hc-docs-tab--active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span>{t.label}</span>
            <span className="hc-docs-tab__count">{t.count}</span>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <input
            type="search"
            className="hc-docs-search__input"
            style={{ paddingLeft: 12 }}
            placeholder="Search document ID, vendor or voucher reference..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search deliveries"
          />
        </div>
        <button
          type="button"
          className="hc-mobile-filter-btn"
          onClick={() => setFilterOpen(true)}
        >
          <span>Filters</span>
          {destFilter !== 'all' && (
            <span className="hc-mobile-filter-badge">1</span>
          )}
        </button>
        <div className="hc-desktop-filters">{filterControls}</div>
        <button
          type="button"
          className="hc-docs-col-btn hc-desktop-only-ctrl"
          aria-label="Refresh deliveries"
          onClick={() =>
            setNotice('Live refresh requires a connected deliveries API.')
          }
        >
          ↻
        </button>
      </div>

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter deliveries"
      >
        {filterControls}
      </FilterSheet>

      {/* Desktop Table + Mobile Delivery Cards */}
      <div className="hc-ws-card">
        <div className="hc-table-wrap hc-desktop-table">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th>Document</th>
                <th>Destination</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th>Status</th>
                <th>Reference</th>
                <th>Last attempt</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hc-docs-empty">
                    No deliveries match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="hc-docs-id">{d.id}</div>
                      <div className="hc-docs-filename">{d.vendor}</div>
                    </td>
                    <td className="hc-ws-table__vendor">{d.destination}</td>
                    <td style={{ textAlign: 'right' }}>{d.amount}</td>
                    <td>
                      <span className="hc-ws-status">
                        <span className={`hc-ws-dot hc-ws-dot--${d.dot}`} />
                        <span>{d.status}</span>
                      </span>
                    </td>
                    <td className="hc-ws-table__vendor">{d.reference}</td>
                    <td className="hc-ws-table__time">{d.lastAttempt}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="hc-ws-action-link"
                        onClick={() => setSelectedDelivery(d)}
                      >
                        {d.action}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <ul className="hc-mobile-records" aria-label="Deliveries list">
          {filtered.length === 0 ? (
            <li className="hc-docs-empty">No deliveries match your current filters.</li>
          ) : (
            filtered.map((d) => (
              <li key={d.id} className="hc-mrec">
                <div className="hc-mrec__row">
                  <span className="hc-mrec__id">{d.id}</span>
                  <span className="hc-mrec__amt">{d.amount}</span>
                </div>
                <div className="hc-mrec__row hc-mrec__row--sub">
                  <span className="hc-mrec__muted">
                    {d.vendor} · {d.destination}
                  </span>
                  <span className="hc-mrec__file">{d.reference}</span>
                </div>
                <div className="hc-mrec__row hc-mrec__row--foot">
                  <span className="hc-ws-status hc-mrec__status">
                    <span className={`hc-ws-dot hc-ws-dot--${d.dot}`} />
                    <span>{d.status}</span>
                  </span>
                  <button
                    type="button"
                    className="hc-ws-action-link"
                    onClick={() =>
                      setNotice(
                        `${d.action} for ${d.id} requires a connected deliveries backend.`
                      )
                    }
                  >
                    {d.action} →
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      </div>

      {/* Pagination */}
      <div className="hc-docs-pagination">
        <span className="hc-docs-pagination__info">
          Showing {filtered.length === 0 ? 0 : 1}–{filtered.length} of{' '}
          {tab === 'all' && !query && destFilter === 'all' ? 102 : filtered.length}{' '}
          deliveries
        </span>
        <div className="hc-docs-pagination__controls">
          <span className="hc-docs-rows-label">Rows per page: 7</span>
          <div className="hc-docs-pages">
            <button type="button" className="hc-docs-page-btn" disabled aria-label="Previous page">
              ‹
            </button>
            <button type="button" className="hc-docs-page-btn hc-docs-page-btn--active" aria-current="page">
              1
            </button>
            <button type="button" className="hc-docs-page-btn">2</button>
            <button type="button" className="hc-docs-page-btn">3</button>
            <button type="button" className="hc-docs-page-btn" aria-label="Next page">
              ›
            </button>
          </div>
        </div>
      </div>
      <DetailDrawer
        open={selectedDelivery !== null}
        onClose={() => setSelectedDelivery(null)}
        title={selectedDelivery?.id ?? ''}
        subtitle={
          selectedDelivery
            ? `${selectedDelivery.vendor} · ${selectedDelivery.destination}`
            : undefined
        }
        footer={
          <button
            type="button"
            className="hc-rev-outline-btn"
            onClick={() => setSelectedDelivery(null)}
          >
            Close
          </button>
        }
      >
        {selectedDelivery && (
          <>
            <div className="hc-dkv-grid">
              <div className="hc-dkv">
                <div className="hc-dkv__k">Amount</div>
                <div className="hc-dkv__v">{selectedDelivery.amount}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Status</div>
                <div className="hc-dkv__v">{selectedDelivery.status}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Reference</div>
                <div className="hc-dkv__v">{selectedDelivery.reference}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Last attempt</div>
                <div className="hc-dkv__v">{selectedDelivery.lastAttempt}</div>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: '#252a27', marginBottom: 10 }}>
                Delivery timeline
              </div>
              <ActivityTimeline
                ariaLabel="Delivery event timeline"
                events={[
                  {
                    id: 'auth',
                    title: 'Delivery authorized',
                    meta: `Destination: ${selectedDelivery.destination}`,
                    timestamp: 'Recorded',
                    tone: 'green',
                  },
                  {
                    id: 'outcome',
                    title: selectedDelivery.status,
                    meta:
                      selectedDelivery.status === 'Reconciliation required'
                        ? 'Destination outcome unconfirmed — reconcile before retry'
                        : `Reference: ${selectedDelivery.reference}`,
                    timestamp: selectedDelivery.lastAttempt,
                    tone: selectedDelivery.dot,
                  },
                ]}
              />
            </div>
          </>
        )}
      </DetailDrawer>
    </WorkspaceLayout>
  );
};
