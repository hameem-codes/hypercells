import React, { useCallback, useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { DeliveryListItem, ExportArtifactResponse } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import { formatPaiseINR } from '../../lib/documents/helpers';
import {
  deliveryStatusDot,
  formatBytes,
  formatDeliveryStatus,
} from '../../lib/deliveries/helpers';

interface DeliveriesPageProps {
  onNavigate: (path: string) => void;
}

type TabId = 'all' | 'pending' | 'exported' | 'failed';

export const DeliveriesPage: React.FC<DeliveriesPageProps> = ({
  onNavigate,
}) => {
  const { company, handleUnauthorized, refreshSummary } = useAuth();
  const [items, setItems] = useState<DeliveryListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({ all: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<DeliveryListItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDeliveries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getDeliveries({
        search: query,
        delivery_status: tab === 'all' ? undefined : tab,
        page: 1,
        page_size: 50,
      });
      setItems(res.items);
      setTotal(res.total);
      setStatusCounts(res.status_counts);
      setSelected((prev) =>
        prev ? res.items.find((d) => d.id === prev.id) ?? res.items[0] ?? null : null
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load deliveries.');
    } finally {
      setLoading(false);
    }
  }, [tab, query, handleUnauthorized]);

  useEffect(() => {
    void loadDeliveries();
  }, [loadDeliveries]);

  const handleRetry = async (deliveryId: string) => {
    setBusyId(deliveryId);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.retryDelivery(deliveryId);
      setNotice(`Export regenerated (${res.document_count} document(s)).`);
      await Promise.all([loadDeliveries(), refreshSummary()]);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setBusyId(null);
    }
  };

  const renderDownloadLink = (art: ExportArtifactResponse) => (
    <a
      key={art.id}
      href={apiClient.getArtifactDownloadUrl(art.export_batch_id, art.id)}
      className="hc-ws-action-link"
      download={art.filename}
      title={`${art.filename} (${formatBytes(art.size_bytes)})`}
    >
      {art.artifact_type === 'bundle_zip' ? 'Download ZIP' : art.filename}
    </a>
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
        </div>
      </div>

      {/* Connection Container */}
      <section className="hc-del-conn" aria-label="Accounting connections">
        <div className="hc-del-conn__item">
          <div className="hc-ws-status">
            <span className="hc-ws-dot hc-ws-dot--neutral" />
            <span className="hc-del-conn__title">Tally not connected</span>
          </div>
          <div className="hc-del-conn__sub">{company?.name ?? 'Workspace'}</div>
        </div>
        <div className="hc-del-conn__item">
          <div className="hc-ws-status">
            <span className="hc-ws-dot hc-ws-dot--positive" />
            <span className="hc-del-conn__title">CSV export ready</span>
          </div>
          <div className="hc-del-conn__sub">Generated files only (not posted to Tally)</div>
        </div>
        <button
          type="button"
          className="hc-ws-action-link"
          onClick={() => onNavigate('/workspace/integrations')}
        >
          Manage integrations ↗
        </button>
      </section>

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="hc-rev-warning" role="status">
          <div>
            <div className="hc-rev-warning__title">{notice}</div>
          </div>
        </div>
      )}

      <div className="hc-docs-tabs" role="tablist" aria-label="Delivery status">
        {(
          [
            { id: 'all', label: 'All deliveries', count: statusCounts.all ?? 0 },
            {
              id: 'pending',
              label: 'Pending',
              count: (statusCounts.pending ?? 0) + (statusCounts.processing ?? 0),
            },
            { id: 'exported', label: 'Exported', count: statusCounts.exported ?? 0 },
            { id: 'failed', label: 'Failed', count: statusCounts.failed ?? 0 },
          ] as const
        ).map((t) => (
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

      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <input
            type="search"
            className="hc-docs-search__input"
            style={{ paddingLeft: 12 }}
            placeholder="Search deliveries, documents, suppliers..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search deliveries"
          />
        </div>
      </div>

      <div className="hc-ws-card">
        <div className="hc-table-wrap">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th>Document</th>
                <th>Supplier</th>
                <th>Rev</th>
                <th>Destination</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th>Status</th>
                <th>Exported</th>
                <th>Files</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hc-docs-empty">
                    Loading deliveries…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hc-docs-empty">
                    No delivery records in this workspace.
                  </td>
                </tr>
              ) : (
                items.map((d) => {
                  const zipArt = d.artifacts.find((a) => a.artifact_type === 'bundle_zip');
                  return (
                    <tr
                      key={d.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelected(d)}
                    >
                      <td>
                        <div className="hc-docs-id">{d.document_ref}</div>
                        <div className="hc-docs-filename">{d.original_filename}</div>
                      </td>
                      <td className="hc-ws-table__vendor">{d.supplier_name ?? '—'}</td>
                      <td className="hc-ws-table__vendor">
                        v{d.revision_number}
                        {!d.is_current_revision ? ' (historical)' : ''}
                      </td>
                      <td className="hc-ws-table__vendor">{d.destination.toUpperCase()}</td>
                      <td style={{ textAlign: 'right' }}>
                        {formatPaiseINR(d.exported_amount_paise)}
                      </td>
                      <td>
                        <span className="hc-ws-status">
                          <span
                            className={`hc-ws-dot hc-ws-dot--${deliveryStatusDot(
                              d.delivery_status
                            )}`}
                          />
                          <span>{formatDeliveryStatus(d.delivery_status)}</span>
                        </span>
                      </td>
                      <td className="hc-ws-table__time">
                        {new Date(d.completed_at ?? d.created_at).toLocaleString('en-IN')}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {d.delivery_status === 'failed' ? (
                          <button
                            type="button"
                            className="hc-rev-outline-btn"
                            disabled={busyId === d.id}
                            onClick={() => void handleRetry(d.id)}
                          >
                            {busyId === d.id ? 'Retrying…' : 'Retry'}
                          </button>
                        ) : zipArt ? (
                          renderDownloadLink(zipArt)
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <section className="hc-ws-card" style={{ padding: 16, marginTop: 12 }} aria-label="Delivery details">
          <div className="hc-appr-detail__head">
            <div>
              <h2 className="hc-appr-doc-id">
                {selected.document_ref} · Rev {selected.revision_number}
              </h2>
              <div className="hc-appr-meta">
                {selected.supplier_name ?? 'Unknown supplier'} · {selected.destination.toUpperCase()} ·{' '}
                {formatPaiseINR(selected.exported_amount_paise)}
              </div>
            </div>
            <button
              type="button"
              className="hc-rev-outline-btn"
              onClick={() =>
                onNavigate(`/workspace/documents/${encodeURIComponent(selected.document_id)}`)
              }
            >
              Open review studio ↗
            </button>
          </div>
          {selected.export_sha256 && (
            <div className="hc-appr-meta" style={{ marginTop: 8 }}>
              Bundle SHA-256: <code>{selected.export_sha256}</code> ({formatBytes(selected.export_size_bytes)})
            </div>
          )}
          {selected.error_details && (
            <div className="hc-upload-error-banner" style={{ marginTop: 8 }}>
              {selected.error_details}
            </div>
          )}
          {selected.artifacts.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
              {selected.artifacts.map((art) => (
                <a
                  key={art.id}
                  href={apiClient.getArtifactDownloadUrl(art.export_batch_id, art.id)}
                  className="hc-rev-outline-btn"
                  download={art.filename}
                >
                  Download {art.filename} ({formatBytes(art.size_bytes)})
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="hc-docs-pagination">
        <span className="hc-docs-pagination__info">
          Showing {items.length === 0 ? 0 : 1}–{items.length} of {total} deliveries
        </span>
      </div>
    </WorkspaceLayout>
  );
};
