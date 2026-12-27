import React, { useEffect, useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { FilterSheet } from './FilterSheet';
import { FilterChip, SegmentedBar } from '../shared/InteractiveUI';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { DocumentListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';

interface DocumentsPageProps {
  onNavigate: (path: string) => void;
}

type TabId = 'all' | 'processing' | 'review' | 'approval' | 'completed' | 'exceptions';

export const DocumentsPage: React.FC<DocumentsPageProps> = ({ onNavigate }) => {
  const { handleUnauthorized } = useAuth();
  const [docs, setDocs] = useState<DocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .getDocuments()
      .then((res) => {
        if (!active) return;
        setDocs(res.items);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load documents.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handleUnauthorized]);

  const counts = useMemo(() => {
    const processing = docs.filter((d) =>
      ['uploaded', 'processing'].includes(d.lifecycle_status)
    ).length;
    const review = docs.filter((d) => d.lifecycle_status === 'needs_review').length;
    const approval = docs.filter((d) =>
      ['validated', 'awaiting_approval'].includes(d.lifecycle_status)
    ).length;
    const completed = docs.filter((d) =>
      ['approved', 'exported'].includes(d.lifecycle_status)
    ).length;
    const exceptions = docs.filter((d) => d.lifecycle_status === 'failed').length;
    return { all: docs.length, processing, review, approval, completed, exceptions };
  }, [docs]);

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0);

  const filteredDocs = useMemo(() => {
    return docs.filter((doc) => {
      if (typeFilter !== 'all' && doc.document_type !== typeFilter.toLowerCase()) return false;
      if (statusFilter !== 'all' && doc.lifecycle_status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          doc.document_ref.toLowerCase().includes(q) ||
          doc.original_filename.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [docs, query, typeFilter, statusFilter]);

  const lifecycleTabs: Array<{ id: TabId; label: string; count: number }> = [
    { id: 'all', label: 'All documents', count: counts.all },
    { id: 'processing', label: 'Processing', count: counts.processing },
    { id: 'review', label: 'Needs review', count: counts.review },
    { id: 'approval', label: 'Awaiting approval', count: counts.approval },
    { id: 'completed', label: 'Completed', count: counts.completed },
    { id: 'exceptions', label: 'Exceptions', count: counts.exceptions },
  ];

  const renderFilterSelects = () => (
    <>
      <select
        className="hc-docs-select"
        value={typeFilter}
        onChange={(e) => setTypeFilter(e.target.value)}
        aria-label="Document type"
      >
        <option value="all">Document type</option>
        <option value="invoice">Invoice</option>
        <option value="receipt">Receipt</option>
      </select>

      <select
        className="hc-docs-select"
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        aria-label="Status"
      >
        <option value="all">Status</option>
        <option value="uploaded">Uploaded</option>
        <option value="processing">Processing</option>
        <option value="needs_review">Needs review</option>
        <option value="validated">Validated</option>
        <option value="awaiting_approval">Awaiting approval</option>
        <option value="approved">Approved</option>
        <option value="exported">Exported</option>
        <option value="failed">Failed</option>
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

      {/* Status Distribution Strip */}
      <div className="hc-ws-card" style={{ padding: '10px 14px' }}>
        <SegmentedBar
          showLegend
          showPercentages
          height={7}
          ariaLabel={`Document lifecycle distribution across ${counts.all} documents`}
          items={[
            { key: 'completed', label: 'Completed', value: counts.completed, color: '#38634E' },
            { key: 'review', label: 'Needs review', value: counts.review, color: '#C7A15B' },
            { key: 'approval', label: 'Awaiting approval', value: counts.approval, color: '#A5C7A4' },
            { key: 'processing', label: 'Processing', value: counts.processing, color: '#668BA5' },
            { key: 'exceptions', label: 'Exceptions', value: counts.exceptions, color: '#B45D5D' },
          ]}
        />
      </div>

      {/* Lifecycle Tabs */}
      <div className="hc-docs-tabs" role="tablist" aria-label="Document lifecycle">
        {lifecycleTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`hc-docs-tab ${
              activeTab === tab.id ? 'hc-docs-tab--active' : ''
            }`}
            onClick={() => setActiveTab(tab.id)}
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
            placeholder="Search documents, filenames..."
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
      </div>

      <FilterSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter documents"
      >
        {renderFilterSelects()}
      </FilterSheet>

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

      {/* Documents Table */}
      <div className="hc-ws-card">
        <div className="hc-table-wrap hc-desktop-table">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th>Document</th>
                <th>Filename</th>
                <th>Type</th>
                <th>Status</th>
                <th>Revision</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="hc-docs-empty">
                    Loading documents…
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6} className="hc-docs-empty" role="alert">
                    Unable to load documents: {error}
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="hc-docs-empty">
                    No documents found in this workspace.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id}>
                    <td className="hc-docs-id">{doc.document_ref}</td>
                    <td className="hc-ws-table__vendor">{doc.original_filename}</td>
                    <td className="hc-ws-table__vendor">{doc.document_type}</td>
                    <td>{doc.lifecycle_status}</td>
                    <td>{doc.current_revision}</td>
                    <td className="hc-ws-table__time">{doc.updated_at}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <ul className="hc-mobile-records" aria-label="Documents list">
          {loading ? (
            <li className="hc-docs-empty">Loading documents…</li>
          ) : error ? (
            <li className="hc-docs-empty" role="alert">
              Unable to load documents: {error}
            </li>
          ) : filteredDocs.length === 0 ? (
            <li className="hc-docs-empty">No documents found in this workspace.</li>
          ) : (
            filteredDocs.map((doc) => (
              <li key={doc.id} className="hc-mrec">
                <div className="hc-mrec__row">
                  <span className="hc-mrec__id">{doc.document_ref}</span>
                  <span className="hc-mrec__file">{doc.document_type}</span>
                </div>
                <div className="hc-mrec__row hc-mrec__row--sub">
                  <span className="hc-mrec__muted">{doc.original_filename}</span>
                  <span className="hc-mrec__status">{doc.lifecycle_status}</span>
                </div>
              </li>
            ))
          )}
        </ul>
      </div>

      {/* Pagination summary */}
      <div className="hc-docs-pagination">
        <span className="hc-docs-pagination__info">
          Showing {filteredDocs.length === 0 ? 0 : 1}–{filteredDocs.length} of{' '}
          {filteredDocs.length} documents
        </span>
      </div>
    </WorkspaceLayout>
  );
};
