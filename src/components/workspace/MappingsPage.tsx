import React, { useEffect, useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { MappingListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';

interface MappingsPageProps {
  onNavigate: (path: string) => void;
}

export const MappingsPage: React.FC<MappingsPageProps> = ({ onNavigate }) => {
  const { company, handleUnauthorized } = useAuth();
  const [items, setItems] = useState<MappingListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'vendor' | 'stock_item'>('vendor');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .getMappings()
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
        setError(err instanceof Error ? err.message : 'Unable to load mappings.');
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
      vendor: items.filter((m) => m.mapping_type === 'vendor').length,
      stock_item: items.filter((m) => m.mapping_type === 'stock_item').length,
    }),
    [items]
  );

  const filtered = useMemo(() => {
    return items.filter((m) => {
      if (m.mapping_type !== tab) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          m.extracted_source_name.toLowerCase().includes(q) ||
          m.target_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, tab, query]);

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
        </div>
      </div>

      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Accounting company</div>
          <div className="hc-upload-company__name">{company?.name ?? 'Workspace'}</div>
        </div>
        <span className="hc-appr-count hc-hide-mobile">
          Mappings are specific to this company
        </span>
      </section>

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          Unable to load learned mappings: {error}
        </div>
      )}

      <div className="hc-docs-tabs" role="tablist" aria-label="Mapping types">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'vendor'}
          className={`hc-docs-tab ${tab === 'vendor' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('vendor')}
        >
          <span>Vendor mappings</span>
          <span className="hc-docs-tab__count">{counts.vendor}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'stock_item'}
          className={`hc-docs-tab ${tab === 'stock_item' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('stock_item')}
        >
          <span>Stock item mappings</span>
          <span className="hc-docs-tab__count">{counts.stock_item}</span>
        </button>
      </div>

      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <input
            type="search"
            className="hc-docs-search__input"
            style={{ paddingLeft: 12 }}
            placeholder="Search mappings..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search mappings"
          />
        </div>
      </div>

      <div className="hc-ws-card">
        <div className="hc-table-wrap">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th>Extracted source</th>
                <th>Target name</th>
                <th>Source</th>
                <th style={{ textAlign: 'right' }}>Times used</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="hc-docs-empty">
                    Loading mappings…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="hc-docs-empty">
                    No {tab === 'vendor' ? 'vendor' : 'stock item'} mappings in this workspace.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m.id}>
                    <td className="hc-docs-id">{m.extracted_source_name}</td>
                    <td className="hc-ws-table__vendor">{m.target_name}</td>
                    <td className="hc-ws-table__vendor">{m.confirmation_source}</td>
                    <td style={{ textAlign: 'right' }}>{m.usage_count}</td>
                    <td>{m.is_active ? 'Active' : 'Disabled'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hc-dash-meta">
        <span>
          Confirmed mappings assist future document reviews. Mapping creation is deferred to Phase 1.8.
        </span>
      </div>
    </WorkspaceLayout>
  );
};
