import React, { useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { FilterSheet } from './FilterSheet';
import { SegmentedBar } from '../shared/InteractiveUI';

interface MappingsPageProps {
  onNavigate: (path: string) => void;
}

interface VendorMapping {
  supplier: string;
  gstin: string;
  ledger: string;
  source: 'Human confirmed' | 'Manual';
  uses: number;
  status: 'Active' | 'Needs review' | 'Disabled';
  dot: 'green' | 'amber' | 'neutral';
  lastUsed: string;
}

const VENDOR_MAPPINGS: VendorMapping[] = [
  {
    supplier: 'Sharma Traders',
    gstin: 'GSTIN ending · 1Z5',
    ledger: 'Sharma Traders',
    source: 'Human confirmed',
    uses: 24,
    status: 'Active',
    dot: 'green',
    lastUsed: '15 min ago',
  },
  {
    supplier: 'Metro Supplies Pvt. Ltd.',
    gstin: 'GSTIN ending · 1Z2',
    ledger: 'Metro Supplies',
    source: 'Human confirmed',
    uses: 18,
    status: 'Active',
    dot: 'green',
    lastUsed: '24 min ago',
  },
  {
    supplier: 'Global Distributors',
    gstin: 'GSTIN ending · 1Z8',
    ledger: 'Global Distributors',
    source: 'Human confirmed',
    uses: 12,
    status: 'Active',
    dot: 'green',
    lastUsed: '2 hrs ago',
  },
  {
    supplier: 'Kumar Industries',
    gstin: 'GSTIN ending · 1Z3',
    ledger: 'Kumar Industries',
    source: 'Manual',
    uses: 9,
    status: 'Active',
    dot: 'green',
    lastUsed: '3 hrs ago',
  },
  {
    supplier: 'City Electronics',
    gstin: 'GSTIN ending · 1Z7',
    ledger: 'City Electronics A/c',
    source: 'Human confirmed',
    uses: 7,
    status: 'Needs review',
    dot: 'amber',
    lastUsed: 'Yesterday',
  },
  {
    supplier: 'National Supplies',
    gstin: 'GSTIN ending · 1Z1',
    ledger: 'National Suppliers',
    source: 'Human confirmed',
    uses: 6,
    status: 'Active',
    dot: 'green',
    lastUsed: 'Yesterday',
  },
  {
    supplier: 'Tech Solutions',
    gstin: 'GSTIN ending · 1Z4',
    ledger: 'Tech Solutions Pvt Ltd',
    source: 'Manual',
    uses: 4,
    status: 'Active',
    dot: 'green',
    lastUsed: '18 Dec 2026',
  },
  {
    supplier: 'Prime Office Products',
    gstin: 'GSTIN ending · 1Z9',
    ledger: 'Prime Office Products',
    source: 'Human confirmed',
    uses: 3,
    status: 'Disabled',
    dot: 'neutral',
    lastUsed: '16 Dec 2026',
  },
];

export const MappingsPage: React.FC<MappingsPageProps> = ({ onNavigate }) => {
  const [tab, setTab] = useState<'vendor' | 'stock'>('vendor');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFilters =
    (statusFilter !== 'all' ? 1 : 0) + (sourceFilter !== 'all' ? 1 : 0);

  const filtered = useMemo(() => {
    if (tab !== 'vendor') return [];
    return VENDOR_MAPPINGS.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && m.source !== sourceFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          m.supplier.toLowerCase().includes(q) ||
          m.ledger.toLowerCase().includes(q) ||
          m.gstin.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tab, query, statusFilter, sourceFilter]);

  const filterControls = (
    <>
      <select
        className="hc-docs-select"
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        aria-label="Status"
      >
        <option value="all">All statuses</option>
        <option value="Active">Active</option>
        <option value="Needs review">Needs review</option>
        <option value="Disabled">Disabled</option>
      </select>
      <select
        className="hc-docs-select"
        value={sourceFilter}
        onChange={(e) => setSourceFilter(e.target.value)}
        aria-label="Mapping source"
      >
        <option value="all">Mapping source</option>
        <option value="Human confirmed">Human confirmed</option>
        <option value="Manual">Manual</option>
      </select>
    </>
  );

  return (
    <WorkspaceLayout
      activeNav="mappings"
      breadcrumb="Learned mappings"
      breadcrumbGroup="Management"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Learned mappings</h1>
          <p className="hc-dash-desc">
            Manage reusable supplier and stock item mappings for your accounting
            company.
          </p>
        </div>
        <button
          type="button"
          className="hc-ws-primary-btn"
          onClick={() =>
            setNotice('Add mapping API is not connected in this preview.')
          }
        >
          <span aria-hidden="true">+</span>
          <span>Add mapping</span>
        </button>
      </div>

      {/* Company Selector */}
      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Accounting company</div>
          <div className="hc-upload-company__name">ABC Enterprises</div>
        </div>
        <span className="hc-appr-count hc-hide-mobile">
          Mappings are specific to this company
        </span>
      </section>

      {notice && (
        <div className="hc-upload-info-banner" role="status">
          {notice}
        </div>
      )}

      {/* Mapping Coverage Summary */}
      <div className="hc-ws-card" style={{ padding: '12px 16px' }}>
        <SegmentedBar
          height={8}
          ariaLabel="Mapping coverage across 110 preview records"
          items={[
            { key: 'vendor', label: 'Vendor mappings', value: 42, color: '#38634E' },
            { key: 'stock', label: 'Stock item mappings', value: 68, color: '#A5C7A4' },
          ]}
        />
      </div>

      {/* Tabs */}
      <div className="hc-docs-tabs" role="tablist" aria-label="Mapping types">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'vendor'}
          className={`hc-docs-tab ${tab === 'vendor' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('vendor')}
        >
          <span>Vendor mappings</span>
          <span className="hc-docs-tab__count">42</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'stock'}
          className={`hc-docs-tab ${tab === 'stock' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('stock')}
        >
          <span>Stock item mappings</span>
          <span className="hc-docs-tab__count">68</span>
        </button>
      </div>

      {/* Toolbar */}
      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <input
            type="search"
            className="hc-docs-search__input"
            style={{ paddingLeft: 12 }}
            placeholder="Search suppliers, GSTIN or ledger names..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search mappings"
          />
        </div>
        <button
          type="button"
          className="hc-mobile-filter-btn"
          onClick={() => setFilterOpen(true)}
        >
          <span>Filters</span>
          {activeFilters > 0 && (
            <span className="hc-mobile-filter-badge">{activeFilters}</span>
          )}
        </button>
        <div className="hc-desktop-filters">{filterControls}</div>
        <span className="hc-appr-count hc-hide-mobile">
          {tab === 'vendor' ? '42 vendor mappings' : '68 stock item mappings'}
        </span>
      </div>

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter mappings"
      >
        {filterControls}
      </FilterSheet>

      {/* Table + Mobile Record Cards */}
      <div className="hc-ws-card">
        <div className="hc-table-wrap hc-desktop-table">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th>Extracted supplier</th>
                <th>Mapped Tally ledger</th>
                <th>Source</th>
                <th style={{ textAlign: 'right' }}>Times used</th>
                <th>Status</th>
                <th>Last used</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hc-docs-empty">
                    {tab === 'stock'
                      ? 'Stock item mappings require a connected accounting masters API.'
                      : 'No mappings match your current filters.'}
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m.supplier}>
                    <td>
                      <div className="hc-docs-id">{m.supplier}</div>
                      <div className="hc-docs-filename">{m.gstin}</div>
                    </td>
                    <td className="hc-ws-table__vendor">{m.ledger}</td>
                    <td className="hc-ws-table__vendor">{m.source}</td>
                    <td style={{ textAlign: 'right' }}>{m.uses}</td>
                    <td>
                      <span className="hc-ws-status">
                        <span className={`hc-ws-dot hc-ws-dot--${m.dot}`} />
                        <span>{m.status}</span>
                      </span>
                    </td>
                    <td className="hc-ws-table__time">{m.lastUsed}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="hc-ws-action-link"
                        onClick={() =>
                          setNotice(
                            `Editing "${m.supplier}" requires a connected mappings API.`
                          )
                        }
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <ul className="hc-mobile-records" aria-label="Mappings list">
          {filtered.length === 0 ? (
            <li className="hc-docs-empty">
              {tab === 'stock'
                ? 'Stock item mappings require a connected accounting masters API.'
                : 'No mappings match your current filters.'}
            </li>
          ) : (
            filtered.map((m) => (
              <li key={m.supplier} className="hc-mrec">
                <div className="hc-mrec__row">
                  <span className="hc-mrec__id">{m.supplier}</span>
                  <span className="hc-mrec__file">{m.uses} uses</span>
                </div>
                <div className="hc-mrec__row hc-mrec__row--sub">
                  <span className="hc-mrec__muted">→ {m.ledger}</span>
                  <span className="hc-mrec__file">{m.lastUsed}</span>
                </div>
                <div className="hc-mrec__row hc-mrec__row--foot">
                  <span className="hc-ws-status hc-mrec__status">
                    <span className={`hc-ws-dot hc-ws-dot--${m.dot}`} />
                    <span>{m.status} · {m.source}</span>
                  </span>
                  <button
                    type="button"
                    className="hc-ws-action-link"
                    onClick={() =>
                      setNotice(
                        `Editing "${m.supplier}" requires a connected mappings API.`
                      )
                    }
                  >
                    Edit →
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
          {tab === 'vendor' ? 42 : 68}{' '}
          {tab === 'vendor' ? 'vendor mappings' : 'stock item mappings'}
        </span>
        <div className="hc-docs-pagination__controls">
          <span className="hc-docs-rows-label">Rows per page: 8</span>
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

      <div className="hc-dash-meta">
        <span>
          Confirmed mappings assist future document reviews. They do not bypass
          validation or approval.
        </span>
      </div>
    </WorkspaceLayout>
  );
};
