import React, { useEffect, useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { DeliveryListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';

interface DeliveriesPageProps {
  onNavigate: (path: string) => void;
}

type TabId = 'all' | 'pending' | 'exported' | 'failed';

export const DeliveriesPage: React.FC<DeliveriesPageProps> = ({
  onNavigate,
}) => {
  const { company, handleUnauthorized } = useAuth();
  const [items, setItems] = useState<DeliveryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .getDeliveries()
      .then((res) => {
        if (!active) return;
        setItems(res.items);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load deliveries.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handleUnauthorized]);

  const counts = useMemo(
    () => ({
      all: items.length,
      pending: items.filter((d) =>
        ['pending', 'processing'].includes(d.delivery_status)
      ).length,
      exported: items.filter((d) => d.delivery_status === 'exported').length,
      failed: items.filter((d) => d.delivery_status === 'failed').length,
    }),
    [items]
  );

  const filtered = useMemo(() => {
    return items.filter((d) => {
      if (tab === 'pending' && !['pending', 'processing'].includes(d.delivery_status)) return false;
      if (tab === 'exported' && d.delivery_status !== 'exported') return false;
      if (tab === 'failed' && d.delivery_status !== 'failed') return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return d.id.toLowerCase().includes(q) || d.document_id.toLowerCase().includes(q);
      }
      return true;
    });
  }, [items, tab, query]);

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
            <span className="hc-ws-dot hc-ws-dot--neutral" />
            <span className="hc-del-conn__title">CSV export not yet available</span>
          </div>
          <div className="hc-del-conn__sub">Scheduled for Phase 1.7</div>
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
          Unable to load deliveries: {error}
        </div>
      )}

      <div className="hc-docs-tabs" role="tablist" aria-label="Delivery status">
        {(
          [
            { id: 'all', label: 'All deliveries', count: counts.all },
            { id: 'pending', label: 'Pending', count: counts.pending },
            { id: 'exported', label: 'Exported', count: counts.exported },
            { id: 'failed', label: 'Failed', count: counts.failed },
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
            placeholder="Search deliveries..."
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
                <th>Delivery ID</th>
                <th>Document</th>
                <th>Destination</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="hc-docs-empty">
                    Loading deliveries…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="hc-docs-empty">
                    No delivery records in this workspace.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id}>
                    <td className="hc-docs-id">{d.id}</td>
                    <td className="hc-ws-table__vendor">{d.document_id}</td>
                    <td className="hc-ws-table__vendor">{d.destination}</td>
                    <td>{d.delivery_status}</td>
                    <td className="hc-ws-table__time">{d.created_at}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hc-docs-pagination">
        <span className="hc-docs-pagination__info">
          Showing {filtered.length === 0 ? 0 : 1}–{filtered.length} of{' '}
          {filtered.length} deliveries
        </span>
      </div>
    </WorkspaceLayout>
  );
};
