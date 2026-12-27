import React, { useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { FilterSheet } from './FilterSheet';
import { DetailDrawer, FilterChip, SegmentedBar } from '../shared/InteractiveUI';

interface DocumentsPageProps {
  onNavigate: (path: string) => void;
}

type DocStatus =
  | 'Needs review'
  | 'Posted (Tally)'
  | 'Awaiting approval'
  | 'Exported (CSV)'
  | 'Reconciliation required'
  | 'Processing'
  | 'Approved';

interface DocumentRow {
  id: string;
  filename: string;
  vendor: string | null;
  type: 'Invoice' | 'Receipt' | null;
  amount: string | null;
  status: DocStatus;
  dot: 'amber' | 'green' | 'neutral' | 'blue' | 'red';
  updated: string;
  group: 'processing' | 'review' | 'approval' | 'completed' | 'exceptions';
}

const SAMPLE_DOCS: DocumentRow[] = [
  {
    id: 'INV-2026-001',
    filename: 'ABC_Invoice_001.pdf',
    vendor: 'ABC Enterprises',
    type: 'Invoice',
    amount: '₹11,800',
    status: 'Needs review',
    dot: 'amber',
    updated: '2 min ago',
    group: 'review',
  },
  {
    id: 'INV-2026-002',
    filename: 'Sharma_Invoice.pdf',
    vendor: 'Sharma Traders',
    type: 'Invoice',
    amount: '₹24,500',
    status: 'Posted (Tally)',
    dot: 'green',
    updated: '15 min ago',
    group: 'completed',
  },
  {
    id: 'INV-2026-003',
    filename: 'Metro_Invoice.pdf',
    vendor: 'Metro Supplies',
    type: 'Invoice',
    amount: '₹8,200',
    status: 'Awaiting approval',
    dot: 'neutral',
    updated: '24 min ago',
    group: 'approval',
  },
  {
    id: 'REC-2026-004',
    filename: 'Office_Receipt.jpg',
    vendor: 'Office Mart',
    type: 'Receipt',
    amount: '₹1,450',
    status: 'Exported (CSV)',
    dot: 'blue',
    updated: '42 min ago',
    group: 'completed',
  },
  {
    id: 'INV-2026-005',
    filename: 'Global_Invoice.pdf',
    vendor: 'Global Distributors',
    type: 'Invoice',
    amount: '₹36,000',
    status: 'Reconciliation required',
    dot: 'red',
    updated: '1 hr ago',
    group: 'exceptions',
  },
  {
    id: 'DOC-2026-006',
    filename: 'Purchase_006.pdf',
    vendor: null,
    type: null,
    amount: null,
    status: 'Processing',
    dot: 'blue',
    updated: '1 hr ago',
    group: 'processing',
  },
  {
    id: 'INV-2026-007',
    filename: 'Tech_Invoice.pdf',
    vendor: 'Tech Solutions',
    type: 'Invoice',
    amount: '₹18,900',
    status: 'Approved',
    dot: 'green',
    updated: '2 hrs ago',
    group: 'completed',
  },
  {
    id: 'INV-2026-008',
    filename: 'Kumar_Invoice.pdf',
    vendor: 'Kumar Industries',
    type: 'Invoice',
    amount: '₹12,600',
    status: 'Posted (Tally)',
    dot: 'green',
    updated: '3 hrs ago',
    group: 'completed',
  },
];

const LIFECYCLE_TABS = [
  { id: 'all', label: 'All documents', count: 128 },
  { id: 'processing', label: 'Processing', count: 4 },
  { id: 'review', label: 'Needs review', count: 12 },
  { id: 'approval', label: 'Awaiting approval', count: 8 },
  { id: 'completed', label: 'Completed', count: 102 },
  { id: 'exceptions', label: 'Exceptions', count: 2 },
] as const;

type TabId = (typeof LIFECYCLE_TABS)[number]['id'];

export const DocumentsPage: React.FC<DocumentsPageProps> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentRow | null>(null);

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0);

  const filteredDocs = useMemo(() => {
    return SAMPLE_DOCS.filter((doc) => {
      if (activeTab !== 'all' && doc.group !== activeTab) return false;
      if (typeFilter !== 'all' && doc.type !== typeFilter) return false;
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          doc.id.toLowerCase().includes(q) ||
          doc.filename.toLowerCase().includes(q) ||
          (doc.vendor?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [activeTab, query, typeFilter, statusFilter]);

  const allChecked =
    filteredDocs.length > 0 && selected.length === filteredDocs.length;

  const toggleAll = () => {
    setSelected(allChecked ? [] : filteredDocs.map((d) => d.id));
  };

  const toggleOne = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const renderFilterSelects = () => (
    <>
      <select
        className="hc-docs-select"
        value={typeFilter}
        onChange={(e) => setTypeFilter(e.target.value)}
        aria-label="Document type"
      >
        <option value="all">Document type</option>
        <option value="Invoice">Invoice</option>
        <option value="Receipt">Receipt</option>
      </select>

      <select className="hc-docs-select" aria-label="Date range" defaultValue="all">
        <option value="all">Date range</option>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
      </select>

      <select
        className="hc-docs-select"
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        aria-label="Status"
      >
        <option value="all">Status</option>
        <option value="Needs review">Needs review</option>
        <option value="Posted (Tally)">Posted (Tally)</option>
        <option value="Awaiting approval">Awaiting approval</option>
        <option value="Exported (CSV)">Exported (CSV)</option>
        <option value="Reconciliation required">Reconciliation required</option>
        <option value="Processing">Processing</option>
        <option value="Approved">Approved</option>
      </select>
    </>
  );

  return (
    <WorkspaceLayout
      activeNav="documents"
      breadcrumb="Documents"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Documents</h1>
          <p className="hc-dash-desc">
            Manage invoices and receipts throughout their processing lifecycle.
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

      {/* Compact Status Distribution Strip */}
      <div className="hc-ws-card" style={{ padding: '12px 16px' }}>
        <SegmentedBar
          ariaLabel="Document lifecycle distribution across 128 documents"
          items={[
            { key: 'completed', label: 'Completed', value: 102, color: '#38634E' },
            { key: 'review', label: 'Needs review', value: 12, color: '#C7A15B' },
            { key: 'approval', label: 'Awaiting approval', value: 8, color: '#A5C7A4' },
            { key: 'processing', label: 'Processing', value: 4, color: '#668BA5' },
            { key: 'exceptions', label: 'Exceptions', value: 2, color: '#B45D5D' },
          ]}
        />
      </div>

      {/* Lifecycle Tabs */}
      <div className="hc-docs-tabs" role="tablist" aria-label="Document lifecycle">
        {LIFECYCLE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`hc-docs-tab ${
              activeTab === tab.id ? 'hc-docs-tab--active' : ''
            }`}
            onClick={() => {
              setActiveTab(tab.id);
              setSelected([]);
            }}
          >
            <span>{tab.label}</span>
            <span className="hc-docs-tab__count">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <svg
            width="15"
            height="15"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="hc-docs-search__icon"
          >
            <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5" />
            <path d="M13.5 13.5L17.5 17.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            className="hc-docs-search__input"
            placeholder="Search documents, vendors, invoice numbers..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search documents"
          />
        </div>

        <button
          type="button"
          className="hc-mobile-filter-btn"
          onClick={() => setFilterSheetOpen(true)}
        >
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="hc-mobile-filter-badge">{activeFilterCount}</span>
          )}
        </button>

        <div className="hc-desktop-filters">{renderFilterSelects()}</div>

        <select className="hc-docs-select hc-desktop-only-ctrl" aria-label="Filters" defaultValue="all">
          <option value="all">Filters</option>
          <option value="flagged">With flags</option>
        </select>

        <button
          type="button"
          className="hc-docs-col-btn hc-desktop-only-ctrl"
          aria-label="Column visibility"
          title="Column visibility"
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <rect x="3" y="4" width="14" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8 4V16M12.5 4V16" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </button>
      </div>

      <FilterSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter documents"
      >
        {renderFilterSelects()}
      </FilterSheet>

      {/* Active filter chips */}
      {(typeFilter !== 'all' || statusFilter !== 'all' || query.trim() !== '') && (
        <div className="hc-chips-row">
          {query.trim() && (
            <FilterChip label={`Search: "${query.trim()}"`} onRemove={() => setQuery('')} />
          )}
          {typeFilter !== 'all' && (
            <FilterChip label={`Type: ${typeFilter}`} onRemove={() => setTypeFilter('all')} />
          )}
          {statusFilter !== 'all' && (
            <FilterChip label={`Status: ${statusFilter}`} onRemove={() => setStatusFilter('all')} />
          )}
          <button
            type="button"
            className="hc-ws-action-link"
            onClick={() => {
              setQuery('');
              setTypeFilter('all');
              setStatusFilter('all');
            }}
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Documents Table (Desktop) + Mobile Record Cards */}
      <div className="hc-ws-card">
        <div className="hc-table-wrap hc-desktop-table">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th className="hc-docs-check-col">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    onChange={toggleAll}
                    aria-label="Select all documents"
                  />
                </th>
                <th>Document</th>
                <th>Vendor</th>
                <th>Type</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th>Status</th>
                <th>Updated</th>
                <th className="hc-docs-action-col" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hc-docs-empty">
                    No documents match your current filters.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id}>
                    <td className="hc-docs-check-col">
                      <input
                        type="checkbox"
                        checked={selected.includes(doc.id)}
                        onChange={() => toggleOne(doc.id)}
                        aria-label={`Select ${doc.id}`}
                      />
                    </td>
                    <td>
                      <div className="hc-docs-id">{doc.id}</div>
                      <div className="hc-docs-filename">{doc.filename}</div>
                    </td>
                    <td className="hc-ws-table__vendor">{doc.vendor ?? '—'}</td>
                    <td className="hc-ws-table__vendor">{doc.type ?? '—'}</td>
                    <td style={{ textAlign: 'right' }}>{doc.amount ?? '—'}</td>
                    <td>
                      <span className="hc-ws-status">
                        <span className={`hc-ws-dot hc-ws-dot--${doc.dot}`} />
                        <span>{doc.status}</span>
                      </span>
                    </td>
                    <td className="hc-ws-table__time">{doc.updated}</td>
                    <td className="hc-docs-action-col">
                      <button
                        type="button"
                        className="hc-docs-menu-trigger"
                        aria-label={`Actions for ${doc.id}`}
                        onClick={() =>
                          setOpenMenu(openMenu === doc.id ? null : doc.id)
                        }
                      >
                        ⋯
                      </button>
                      {openMenu === doc.id && (
                        <div className="hc-docs-row-menu" role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenu(null);
                              setPreviewDoc(doc);
                            }}
                          >
                            Quick preview
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenu(null);
                              onNavigate('/workspace/documents/review');
                            }}
                          >
                            Open review studio
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Purpose-built mobile document records */}
        <ul className="hc-mobile-records" aria-label="Documents list">
          {filteredDocs.length === 0 ? (
            <li className="hc-docs-empty">No documents match your current filters.</li>
          ) : (
            filteredDocs.map((doc) => (
              <li key={doc.id} className="hc-mrec-wrap">
                <button
                  type="button"
                  className="hc-mrec"
                  onClick={() => onNavigate('/workspace/documents/review')}
                >
                  <div className="hc-mrec__row">
                    <span className="hc-mrec__id">{doc.id}</span>
                    <span className="hc-mrec__amt">{doc.amount ?? '—'}</span>
                  </div>
                  <div className="hc-mrec__row hc-mrec__row--sub">
                    <span className="hc-mrec__muted">
                      {doc.vendor ?? 'Processing…'}
                      {doc.type ? ` · ${doc.type}` : ''}
                    </span>
                    <span className="hc-mrec__file">{doc.updated}</span>
                  </div>
                  <div className="hc-mrec__row hc-mrec__row--foot">
                    <span className="hc-ws-status hc-mrec__status">
                      <span className={`hc-ws-dot hc-ws-dot--${doc.dot}`} />
                      <span>{doc.status}</span>
                    </span>
                    <span className="hc-mrec__cta">Review →</span>
                  </div>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>

      {/* Pagination */}
      <div className="hc-docs-pagination">
        <span className="hc-docs-pagination__info">
          Showing {filteredDocs.length === 0 ? 0 : 1}–{filteredDocs.length} of{' '}
          {activeTab === 'all' && !query && typeFilter === 'all' && statusFilter === 'all'
            ? 128
            : filteredDocs.length}{' '}
          documents
        </span>
        <div className="hc-docs-pagination__controls">
          <span className="hc-docs-rows-label">Rows per page: 25</span>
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
        open={previewDoc !== null}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.id ?? ''}
        subtitle={previewDoc?.filename}
        footer={
          <>
            <button type="button" className="hc-rev-outline-btn" onClick={() => setPreviewDoc(null)}>
              Close
            </button>
            <button
              type="button"
              className="hc-ws-primary-btn"
              onClick={() => {
                setPreviewDoc(null);
                onNavigate('/workspace/documents/review');
              }}
            >
              Open Review Studio →
            </button>
          </>
        }
      >
        {previewDoc && (
          <>
            <div className="hc-dkv-grid">
              <div className="hc-dkv">
                <div className="hc-dkv__k">Vendor</div>
                <div className="hc-dkv__v">{previewDoc.vendor ?? 'Processing…'}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Amount</div>
                <div className="hc-dkv__v">{previewDoc.amount ?? '—'}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Document type</div>
                <div className="hc-dkv__v">{previewDoc.type ?? 'Pending'}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Status</div>
                <div className="hc-dkv__v" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span className={`hc-ws-dot hc-ws-dot--${previewDoc.dot}`} />
                  {previewDoc.status}
                </div>
              </div>
            </div>
            <div style={{ fontSize: 12.5, color: '#626b65', lineHeight: 1.5 }}>
              Last updated {previewDoc.updated}. Open Review Studio to inspect extracted fields, resolve validation checks, or compare revisions.
            </div>
          </>
        )}
      </DetailDrawer>
    </WorkspaceLayout>
  );
};
