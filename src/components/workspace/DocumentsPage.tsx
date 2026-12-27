import React, { useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { FilterSheet } from './FilterSheet';
import { FilterChip, SegmentedBar } from '../shared/InteractiveUI';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { DocumentListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import { buildExportPayload, canExportDocument } from '../../lib/deliveries/helpers';
import {
  formatDocumentType,
  formatLifecycleStatus,
  formatPaiseINR,
  lifecycleStatusDot,
} from '../../lib/documents/helpers';

interface DocumentsPageProps {
  onNavigate: (path: string) => void;
}

type TabId = 'all' | 'processing' | 'needs_review' | 'validated' | 'approved' | 'failed';

export const DocumentsPage: React.FC<DocumentsPageProps> = ({ onNavigate }) => {
  const { handleUnauthorized, refreshSummary } = useAuth();
  const [docs, setDocs] = useState<DocumentListItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({ all: 0 });
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .getDocuments({
        search: query,
        lifecycle_status: activeTab === 'all' ? undefined : activeTab,
        document_type: typeFilter === 'all' ? undefined : typeFilter,
        page,
        page_size: pageSize,
      })
      .then((res) => {
        if (!active) return;
        setDocs(res.items);
        setTotal(res.total);
        setStatusCounts(res.status_counts);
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
  }, [activeTab, query, typeFilter, page, handleUnauthorized]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const activeFilterCount = typeFilter !== 'all' ? 1 : 0;

  const lifecycleTabs: Array<{ id: TabId; label: string; count: number }> = [
    { id: 'all', label: 'All documents', count: statusCounts.all ?? 0 },
    {
      id: 'processing',
      label: 'Processing',
      count: (statusCounts.uploaded ?? 0) + (statusCounts.processing ?? 0),
    },
    { id: 'needs_review', label: 'Needs review', count: statusCounts.needs_review ?? 0 },
    { id: 'validated', label: 'Validated', count: statusCounts.validated ?? 0 },
    {
      id: 'approved',
      label: 'Completed',
      count: (statusCounts.approved ?? 0) + (statusCounts.exported ?? 0),
    },
    { id: 'failed', label: 'Exceptions', count: statusCounts.failed ?? 0 },
  ];

  const renderFilterSelects = () => (
    <select
      className="hc-docs-select"
      value={typeFilter}
      onChange={(e) => {
        setTypeFilter(e.target.value);
        setPage(1);
      }}
      aria-label="Document type"
    >
      <option value="all">Document type</option>
      <option value="invoice">Invoice</option>
      <option value="receipt">Receipt</option>
      <option value="unknown">Unknown</option>
    </select>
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
          ariaLabel={`Document lifecycle distribution across ${statusCounts.all ?? 0} documents`}
          items={[
            {
              key: 'completed',
              label: 'Completed',
              value: (statusCounts.approved ?? 0) + (statusCounts.exported ?? 0),
              color: '#38634E',
            },
            {
              key: 'review',
              label: 'Needs review',
              value: statusCounts.needs_review ?? 0,
              color: '#C7A15B',
            },
            {
              key: 'validated',
              label: 'Validated',
              value: statusCounts.validated ?? 0,
              color: '#A5C7A4',
            },
            {
              key: 'processing',
              label: 'Processing',
              value: (statusCounts.uploaded ?? 0) + (statusCounts.processing ?? 0),
              color: '#668BA5',
            },
            {
              key: 'exceptions',
              label: 'Exceptions',
              value: statusCounts.failed ?? 0,
              color: '#B45D5D',
            },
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
            onClick={() => {
              setActiveTab(tab.id);
              setPage(1);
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
            placeholder="Search documents, suppliers, filenames..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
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

      {(typeFilter !== 'all' || query.trim() !== '') && (
        <div className="hc-chips-row">
          {query.trim() && (
            <FilterChip
              label={`Search: "${query.trim()}"`}
              onRemove={() => {
                setQuery('');
                setPage(1);
              }}
            />
          )}
          {typeFilter !== 'all' && (
            <FilterChip
              label={`Type: ${formatDocumentType(typeFilter)}`}
              onRemove={() => {
                setTypeFilter('all');
                setPage(1);
              }}
            />
          )}
          <button
            type="button"
            className="hc-ws-action-link"
            onClick={() => {
              setQuery('');
              setTypeFilter('all');
              setPage(1);
            }}
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Documents Table */}
      {(exportNotice || exportError) && (
        <div
          className={exportError ? 'hc-upload-error-banner' : 'hc-rev-warning'}
          role={exportError ? 'alert' : 'status'}
        >
          <div>
            <div className="hc-rev-warning__title">{exportError ?? exportNotice}</div>
          </div>
        </div>
      )}

      {selectedIds.length > 0 && (() => {
        const selectedDocs = docs.filter((d) => selectedIds.includes(d.id));
        const combinedPaise = selectedDocs.reduce(
          (sum, d) => sum + (d.grand_total_paise ?? 0),
          0
        );
        return (
          <div
            className="hc-upload-info-banner"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <span>
              <strong>{selectedDocs.length}</strong> eligible document(s) selected · Combined value:{' '}
              <strong>{formatPaiseINR(combinedPaise)}</strong>
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="hc-rev-outline-btn"
                onClick={() => setSelectedIds([])}
              >
                Clear
              </button>
              <button
                type="button"
                className="hc-ws-primary-btn"
                disabled={exportBusy}
                onClick={async () => {
                  setExportBusy(true);
                  setExportError(null);
                  setExportNotice(null);
                  try {
                    const res = await apiClient.createExport(
                      buildExportPayload(
                        selectedDocs.map((d) => ({
                          document_id: d.id,
                          revision_number: d.current_revision,
                        }))
                      )
                    );
                    setSelectedIds([]);
                    setExportNotice(
                      res.reused_count > 0
                        ? `CSV export reused (${res.reused_count} existing delivery record(s)).`
                        : `CSV export generated for ${res.document_count} document(s).`
                    );
                    void refreshSummary();
                    onNavigate('/workspace/deliveries');
                  } catch (err) {
                    if (err instanceof ApiClientError && err.status === 401) {
                      handleUnauthorized();
                      return;
                    }
                    setExportError(
                      err instanceof Error ? err.message : 'Unable to export selected documents.'
                    );
                  } finally {
                    setExportBusy(false);
                  }
                }}
              >
                {exportBusy ? 'Exporting…' : 'Export CSV →'}
              </button>
            </div>
          </div>
        );
      })()}

      <div className="hc-ws-card">
        <div className="hc-table-wrap hc-desktop-table">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th style={{ width: 32 }} aria-label="Select" />
                <th>Document</th>
                <th>Supplier</th>
                <th>Type</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th>Status</th>
                <th>Uploaded</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="hc-docs-empty">
                    Loading documents…
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={7} className="hc-docs-empty" role="alert">
                    Unable to load documents: {error}
                  </td>
                </tr>
              ) : docs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="hc-docs-empty">
                    No documents found in this workspace.
                  </td>
                </tr>
              ) : (
                docs.map((doc) => {
                  const exportable = canExportDocument(doc.lifecycle_status);
                  const checked = selectedIds.includes(doc.id);
                  return (
                    <tr
                      key={doc.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        onNavigate(`/workspace/documents/${encodeURIComponent(doc.id)}`)
                      }
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          disabled={!exportable}
                          checked={checked}
                          aria-label={`Select ${doc.document_ref} for CSV export`}
                          onChange={(e) => {
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, doc.id]
                                : prev.filter((id) => id !== doc.id)
                            );
                          }}
                        />
                      </td>
                      <td>
                        <div className="hc-docs-id">{doc.document_ref}</div>
                        <div className="hc-docs-filename">{doc.original_filename}</div>
                      </td>
                      <td className="hc-ws-table__vendor">
                        {doc.supplier_name ?? '—'}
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
                          <span>
                            {formatLifecycleStatus(doc.lifecycle_status)}
                          </span>
                        </span>
                      </td>
                      <td className="hc-ws-table__time">
                        {new Date(doc.created_at).toLocaleDateString('en-IN')}
                      </td>
                    </tr>
                  );
                })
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
          ) : docs.length === 0 ? (
            <li className="hc-docs-empty">No documents found in this workspace.</li>
          ) : (
            docs.map((doc) => (
              <li key={doc.id} className="hc-mrec-wrap">
                <button
                  type="button"
                  className="hc-mrec"
                  onClick={() =>
                    onNavigate(`/workspace/documents/${encodeURIComponent(doc.id)}`)
                  }
                >
                  <div className="hc-mrec__row">
                    <span className="hc-mrec__id">{doc.document_ref}</span>
                    <span className="hc-mrec__amt">
                      {formatPaiseINR(doc.grand_total_paise)}
                    </span>
                  </div>
                  <div className="hc-mrec__row hc-mrec__row--sub">
                    <span className="hc-mrec__muted">
                      {doc.supplier_name ?? doc.original_filename} ·{' '}
                      {formatDocumentType(doc.document_type)}
                    </span>
                    <span className="hc-mrec__file">
                      {new Date(doc.created_at).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                  <div className="hc-mrec__row hc-mrec__row--foot">
                    <span className="hc-ws-status hc-mrec__status">
                      <span
                        className={`hc-ws-dot hc-ws-dot--${lifecycleStatusDot(
                          doc.lifecycle_status
                        )}`}
                      />
                      <span>{formatLifecycleStatus(doc.lifecycle_status)}</span>
                    </span>
                    <span className="hc-mrec__cta">View →</span>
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
          Showing {docs.length === 0 ? 0 : (page - 1) * pageSize + 1}–
          {(page - 1) * pageSize + docs.length} of {total} documents
        </span>
        <div className="hc-docs-pagination__controls">
          <span className="hc-docs-rows-label">Rows per page: {pageSize}</span>
          <div className="hc-docs-pages">
            <button
              type="button"
              className="hc-docs-page-btn"
              disabled={page <= 1}
              aria-label="Previous page"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ‹
            </button>
            <span className="hc-docs-page-btn hc-docs-page-btn--active" aria-current="page">
              {page}
            </span>
            <button
              type="button"
              className="hc-docs-page-btn"
              disabled={page >= totalPages}
              aria-label="Next page"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
};
